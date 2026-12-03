import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { DiagnosticsService } from '../diagnostics/diagnostics.service';
import { IndexedDbService } from '../storage/indexeddb.service';

export interface SessionUser {
  uid: string;
  email: string;
  displayName: string;
  mode: 'remote' | 'local';
  expiresAt?: string;
}

interface IdentraTokenResponse {
  accessToken: string;
  expiresIn?: number;
  expiresAt: string;
  refreshToken?: string;
  refreshTokenExpiresAt?: string;
  sessionId: string;
  identity: {
    id: string;
    username: string;
    displayName: string;
    email: string | null;
  };
}

interface IdentraProblemResponse {
  detail?: string;
  title?: string;
  code?: string;
}

interface TabAccessSnapshot {
  accessToken: string;
  expiresAtMs: number;
  uid: string;
}

const LOCAL_SESSION_KEY = 'trazena_local_session';
const DEVICE_KEY_META = 'trazena_device_key';
const REFRESH_TOKEN_META = 'trazena_identra_refresh_token';
const SESSION_ACCESS_KEY = 'trazena_web_access';
const AUTH_BROADCAST_CHANNEL = 'trazena_identra_auth_v1';
const REFRESH_LOCK_NAME = 'trazena_identra_refresh_lock_v1';
const CLIENT_HEADER = 'X-Identra-Client';

const FATAL_REFRESH_ERROR_CODES = new Set([
  'invalid_refresh_token',
  'session_expired',
  'session_revoked',
]);

type AuthBroadcastMessage =
  | { type: 'token_refreshed'; uid: string; accessToken: string; expiresAtMs: number }
  | { type: 'logged_out' };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly router = inject(Router);
  private readonly idb = inject(IndexedDbService);
  private readonly diagnostics = inject(DiagnosticsService);

  private readonly _user = signal<SessionUser | null>(null);
  private readonly _ready = signal(false);
  private readonly _error = signal<string | null>(null);

  /** Access token JWT mantenido únicamente en memoria (nunca en localStorage ni IndexedDB). */
  private accessToken: string | null = null;
  private accessTokenExpiresAtMs = 0;
  private inflightRefresh: Promise<string | null> | null = null;
  private authChannel: BroadcastChannel | null = null;

  readonly user = this._user.asReadonly();
  readonly ready = this._ready.asReadonly();
  readonly error = this._error.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);
  readonly isRemoteApiEnabled = Boolean(environment.apiUrl?.trim());
  readonly canSyncRemote = computed(
    () => this.isRemoteApiEnabled && this._user()?.mode === 'remote',
  );
  readonly isFirebaseConfigured = false;

  private initPromise: Promise<void> | null = null;

  constructor() {
    this.setupAuthBroadcastChannel();
  }

  private setupAuthBroadcastChannel(): void {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.authChannel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
      this.authChannel.onmessage = (event: MessageEvent<AuthBroadcastMessage>) => {
        const msg = event.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'token_refreshed') {
          const currentUid = this._user()?.uid;
          if (!currentUid || currentUid === msg.uid) {
            this.accessToken = msg.accessToken;
            this.accessTokenExpiresAtMs = msg.expiresAtMs;
            this.saveTabAccessToken(msg.uid, msg.accessToken, msg.expiresAtMs);
          }
        } else if (msg.type === 'logged_out') {
          this.accessToken = null;
          this.accessTokenExpiresAtMs = 0;
          this.clearTabAccessToken();
          this._user.set(null);
        }
      };
    } catch {
      this.authChannel = null;
    }
  }

  private broadcastAuthMessage(msg: AuthBroadcastMessage): void {
    try {
      this.authChannel?.postMessage(msg);
    } catch {
      // Ignore cross-tab channel errors
    }
  }

  private async runWithCrossTabRefreshLock<T>(task: () => Promise<T>): Promise<T> {
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (locks?.request) {
      return locks.request(REFRESH_LOCK_NAME, { mode: 'exclusive' }, () => task());
    }
    return task();
  }

  initialize(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const stored = await this.idb.getByKey<{ key: string; value: SessionUser }>(
        'meta',
        LOCAL_SESSION_KEY,
      );
      if (stored?.value) {
        this._user.set(stored.value);
        if (stored.value.mode === 'remote') {
          // 1. Restaurar accessToken efímero de la pestaña si sigue vigente
          const tab = this.readTabAccessToken(stored.value.uid);
          if (tab) {
            this.accessToken = tab.accessToken;
            this.accessTokenExpiresAtMs = tab.expiresAtMs;
          }
          // 2. Solo refrescar al iniciar si NO hay un accessToken vigente (> 60s)
          //    Evita rotaciones redundantes y colisiones entre pestañas al recargar.
          const hasValidAccess =
            Boolean(this.accessToken) && this.accessTokenExpiresAtMs - Date.now() > 60_000;
          if (!hasValidAccess && navigator.onLine) {
            const storedRefresh = await this.getStoredRefreshToken();
            if (storedRefresh) {
              await this.refreshAccessToken().catch(() => null);
            }
          }
        }
      }
      this._ready.set(true);
    })();

    return this.initPromise;
  }

  private readTabAccessToken(expectedUid: string): TabAccessSnapshot | null {
    try {
      const raw = sessionStorage.getItem(SESSION_ACCESS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<TabAccessSnapshot>;
      if (
        typeof parsed.accessToken !== 'string' ||
        typeof parsed.expiresAtMs !== 'number' ||
        parsed.uid !== expectedUid
      ) {
        return null;
      }
      if (parsed.expiresAtMs <= Date.now() + 10_000) {
        sessionStorage.removeItem(SESSION_ACCESS_KEY);
        return null;
      }
      return {
        accessToken: parsed.accessToken,
        expiresAtMs: parsed.expiresAtMs,
        uid: parsed.uid,
      };
    } catch {
      return null;
    }
  }

  private saveTabAccessToken(uid: string, accessToken: string, expiresAtMs: number): void {
    try {
      const snap: TabAccessSnapshot = { uid, accessToken, expiresAtMs };
      sessionStorage.setItem(SESSION_ACCESS_KEY, JSON.stringify(snap));
    } catch {
      // Ignorar restricciones de sessionStorage
    }
  }

  private clearTabAccessToken(): void {
    try {
      sessionStorage.removeItem(SESSION_ACCESS_KEY);
    } catch {
      // Ignorar restricciones de sessionStorage
    }
  }

  private async getStoredRefreshToken(): Promise<string | null> {
    const existing = await this.idb.getByKey<{ key: string; value: string }>(
      'meta',
      REFRESH_TOKEN_META,
    );
    return existing?.value || null;
  }

  private async saveStoredRefreshToken(token: string): Promise<void> {
    await this.idb.put('meta', { key: REFRESH_TOKEN_META, value: token });
  }

  private async clearStoredRefreshToken(): Promise<void> {
    await this.idb.delete('meta', REFRESH_TOKEN_META);
  }

  private resolveExpiresAtMs(data: IdentraTokenResponse): number {
    const parsed = data.expiresAt ? Date.parse(data.expiresAt) : NaN;
    if (Number.isFinite(parsed) && parsed > Date.now()) return parsed;
    return Date.now() + (data.expiresIn ?? 900) * 1000;
  }

  private async getOrCreateDeviceKey(): Promise<string> {
    const existing = await this.idb.getByKey<{ key: string; value: string }>(
      'meta',
      DEVICE_KEY_META,
    );
    if (existing?.value) return existing.value;
    const created = `trazena-${crypto.randomUUID()}`;
    await this.idb.put('meta', { key: DEVICE_KEY_META, value: created });
    return created;
  }

  async login(identifier: string, password: string): Promise<void> {
    this._error.set(null);
    const trimmed = identifier.trim().toLowerCase();

    if (!trimmed || password.length < 4) {
      const msg = 'Ingresa tu usuario/correo y contraseña.';
      this._error.set(msg);
      throw new Error(msg);
    }

    const identraUrl = environment.identraUrl?.trim().replace(/\/+$/, '');
    const clientId = environment.identraClientId || 'trazena-web';

    if (identraUrl && navigator.onLine) {
      let res: Response;
      try {
        const deviceKey = await this.getOrCreateDeviceKey();
        res = await fetch(`${identraUrl}/api/v1/auth/login`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            [CLIENT_HEADER]: clientId,
          },
          body: JSON.stringify({
            clientId,
            identifier: trimmed,
            password,
            scope: 'profile trazena:access identra:self',
            device: { key: deviceKey, name: 'Trazena Web', platform: 'web' },
          }),
        });
      } catch {
        // Sin conectividad real a Identra: degradar a bóveda local sin borrar datos
        return this.enterLocalVaultSession(trimmed);
      }

      if (res.ok) {
        const data = (await res.json()) as IdentraTokenResponse;
        this.accessToken = data.accessToken;
        this.accessTokenExpiresAtMs = this.resolveExpiresAtMs(data);
        if (data.refreshToken) {
          await this.saveStoredRefreshToken(data.refreshToken);
        } else {
          await this.clearStoredRefreshToken();
        }

        const session: SessionUser = {
          uid: data.identity.id,
          email: data.identity.email ?? trimmed,
          displayName: data.identity.displayName || data.identity.username,
          mode: 'remote',
          expiresAt: data.expiresAt,
        };
        this.saveTabAccessToken(session.uid, data.accessToken, this.accessTokenExpiresAtMs);
        await this.idb.put('meta', { key: LOCAL_SESSION_KEY, value: session });
        this._user.set(session);
        this.broadcastAuthMessage({
          type: 'token_refreshed',
          uid: session.uid,
          accessToken: data.accessToken,
          expiresAtMs: this.accessTokenExpiresAtMs,
        });
        return;
      }

      const problem = (await res.json().catch(() => ({}))) as IdentraProblemResponse;
      const msg =
        problem.detail ||
        problem.title ||
        `No se pudo autenticar en Identra (HTTP ${res.status}). Verifica tus credenciales o acceso a Trazena.`;
      this._error.set(msg);
      throw new Error(msg);
    }

    await this.enterLocalVaultSession(trimmed);
  }

  private async enterLocalVaultSession(trimmed: string): Promise<void> {
    this.accessToken = null;
    this.accessTokenExpiresAtMs = 0;
    this.clearTabAccessToken();
    const session: SessionUser = {
      uid: `local:${trimmed}`,
      email: trimmed,
      displayName: trimmed.split('@')[0] || 'Usuario',
      mode: 'local',
    };
    await this.idb.put('meta', { key: LOCAL_SESSION_KEY, value: session });
    this._user.set(session);
  }

  private async refreshAccessToken(force = false): Promise<string | null> {
    if (this.inflightRefresh) return this.inflightRefresh;

    const identraUrl = environment.identraUrl?.trim().replace(/\/+$/, '');
    const clientId = environment.identraClientId || 'trazena-web';
    if (!identraUrl || !navigator.onLine) return this.accessToken;

    this.inflightRefresh = this.runWithCrossTabRefreshLock(async () => {
      // Re-evaluar dentro del lock exclusivo: otra pestaña pudo haber renovado y difundido el token
      if (!force && this.accessToken && this.accessTokenExpiresAtMs - Date.now() > 60_000) {
        return this.accessToken;
      }

      try {
        // Leer el refresh token SIEMPRE dentro del lock para evitar reutilizar un token ya rotado por otra pestaña
        const storedRefresh = await this.getStoredRefreshToken();
        const payload: { clientId: string; refreshToken?: string } = { clientId };
        if (storedRefresh) {
          payload.refreshToken = storedRefresh;
        }
        const res = await fetch(`${identraUrl}/api/v1/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            [CLIENT_HEADER]: clientId,
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const problem = (await res.json().catch(() => ({}))) as IdentraProblemResponse;
          const code = problem.code ?? '';

          void this.diagnostics.log({
            level: 'warn',
            category: 'sync',
            phase: 'auth-refresh',
            eventCode: 'IDENTRA_REFRESH_FAILED',
            details: { status: res.status, code: code || 'unknown' },
          });

          // Conservar accessToken vigente de la pestaña si aún no ha expirado y no fue forzado
          if (!force && this.accessToken && this.accessTokenExpiresAtMs > Date.now() + 10_000) {
            return this.accessToken;
          }
          this.accessToken = null;
          this.accessTokenExpiresAtMs = 0;
          this.clearTabAccessToken();

          // Solo limpiar el refresh token en IndexedDB ante invalidación explícita (401 fatal)
          // y únicamente si sigue siendo el mismo token que enviamos (evita borrar uno recién rotado).
          if (res.status === 401 && (!code || FATAL_REFRESH_ERROR_CODES.has(code))) {
            const latestStored = await this.getStoredRefreshToken();
            if (!storedRefresh || latestStored === storedRefresh) {
              await this.clearStoredRefreshToken();
            }
          }
          return null;
        }
        const data = (await res.json()) as IdentraTokenResponse;
        this.accessToken = data.accessToken;
        this.accessTokenExpiresAtMs = this.resolveExpiresAtMs(data);
        // Persistir la rotación atómica en IndexedDB ANTES de liberar el lock entre pestañas
        if (data.refreshToken) {
          await this.saveStoredRefreshToken(data.refreshToken);
        }
        const uid = data.identity?.id ?? this._user()?.uid;
        if (uid) {
          this.saveTabAccessToken(uid, data.accessToken, this.accessTokenExpiresAtMs);
          this.broadcastAuthMessage({
            type: 'token_refreshed',
            uid,
            accessToken: data.accessToken,
            expiresAtMs: this.accessTokenExpiresAtMs,
          });
        }
        return data.accessToken;
      } catch (err) {
        void this.diagnostics.log({
          level: 'warn',
          category: 'sync',
          phase: 'auth-refresh',
          eventCode: 'IDENTRA_REFRESH_NETWORK_ERROR',
          error: err,
        });
        // Modo offline-first: conservar datos locales y token vigente si existe.
        return this.accessToken;
      }
    });

    try {
      return await this.inflightRefresh;
    } finally {
      this.inflightRefresh = null;
    }
  }

  async sendPasswordReset(_email: string): Promise<void> {
    throw new Error(
      'Trazena utiliza identidad centralizada en Identra. Para cambiar tu contraseña, usa la CLI administrativa de Identra (`npm run cli -- users reset-password`).',
    );
  }

  async logout(): Promise<void> {
    const identraUrl = environment.identraUrl?.trim().replace(/\/+$/, '');
    const clientId = environment.identraClientId || 'trazena-web';
    const storedRefresh = await this.getStoredRefreshToken();
    if (identraUrl && this._user()?.mode === 'remote' && navigator.onLine) {
      const payload: { clientId: string; refreshToken?: string } = { clientId };
      if (storedRefresh) payload.refreshToken = storedRefresh;
      await fetch(`${identraUrl}/api/v1/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          [CLIENT_HEADER]: clientId,
        },
        body: JSON.stringify(payload),
      }).catch(() => undefined);
    }

    this.accessToken = null;
    this.accessTokenExpiresAtMs = 0;
    this.clearTabAccessToken();
    await this.clearStoredRefreshToken();
    await this.idb.delete('meta', LOCAL_SESSION_KEY);
    this._user.set(null);
    this.broadcastAuthMessage({ type: 'logged_out' });
    await this.router.navigate(['/login']);
  }

  async getIdToken(): Promise<string | null> {
    const u = this._user();
    if (!u || u.mode !== 'remote') return null;
    if (this.accessToken && this.accessTokenExpiresAtMs - Date.now() > 60_000) {
      return this.accessToken;
    }
    return this.refreshAccessToken(false);
  }

  async forceRefreshIdToken(): Promise<string | null> {
    const u = this._user();
    if (!u || u.mode !== 'remote') return null;
    return this.refreshAccessToken(true);
  }
}
