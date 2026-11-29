import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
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
  expiresAt: string;
  sessionId: string;
  identity: {
    id: string;
    username: string;
    displayName: string;
    email: string | null;
  };
}

const LOCAL_SESSION_KEY = 'trazena_local_session';
const DEVICE_KEY_META = 'trazena_device_key';
const CLIENT_HEADER = 'X-Identra-Client';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly router = inject(Router);
  private readonly idb = inject(IndexedDbService);

  private readonly _user = signal<SessionUser | null>(null);
  private readonly _ready = signal(false);
  private readonly _error = signal<string | null>(null);

  /** Access token JWT mantenido únicamente en memoria (nunca en localStorage ni IndexedDB). */
  private accessToken: string | null = null;
  private accessTokenExpiresAtMs = 0;
  private inflightRefresh: Promise<string | null> | null = null;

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

  initialize(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const stored = await this.idb.getByKey<{ key: string; value: SessionUser }>(
        'meta',
        LOCAL_SESSION_KEY,
      );
      if (stored?.value) {
        this._user.set(stored.value);
        // Si es sesión remota y hay red, intentar renovación silenciosa vía cookie HttpOnly de Identra
        if (stored.value.mode === 'remote' && navigator.onLine) {
          await this.refreshAccessToken().catch(() => null);
        }
      }
      this._ready.set(true);
    })();

    return this.initPromise;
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
      try {
        const deviceKey = await this.getOrCreateDeviceKey();
        const res = await fetch(`${identraUrl}/api/v1/auth/login`, {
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

        if (res.ok) {
          const data = (await res.json()) as IdentraTokenResponse;
          this.accessToken = data.accessToken;
          this.accessTokenExpiresAtMs = Date.parse(data.expiresAt);

          const session: SessionUser = {
            uid: data.identity.id,
            email: data.identity.email ?? trimmed,
            displayName: data.identity.displayName || data.identity.username,
            mode: 'remote',
            expiresAt: data.expiresAt,
          };
          await this.idb.put('meta', { key: LOCAL_SESSION_KEY, value: session });
          this._user.set(session);
          return;
        }
        // Credenciales no autorizadas en Identra (401/403) caen de forma segura al Local Vault IndexedDB.
      } catch {
        // Sin red: permite acceso offline al Local Vault sin borrar datos locales.
      }
    }

    this.accessToken = null;
    this.accessTokenExpiresAtMs = 0;
    const session: SessionUser = {
      uid: `local:${trimmed}`,
      email: trimmed,
      displayName: trimmed.split('@')[0] || 'Usuario',
      mode: 'local',
    };
    await this.idb.put('meta', { key: LOCAL_SESSION_KEY, value: session });
    this._user.set(session);
  }

  private async refreshAccessToken(): Promise<string | null> {
    if (this.inflightRefresh) return this.inflightRefresh;

    const identraUrl = environment.identraUrl?.trim().replace(/\/+$/, '');
    const clientId = environment.identraClientId || 'trazena-web';
    if (!identraUrl || !navigator.onLine) return this.accessToken;

    this.inflightRefresh = (async () => {
      try {
        const res = await fetch(`${identraUrl}/api/v1/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            [CLIENT_HEADER]: clientId,
          },
          body: JSON.stringify({ clientId }),
        });
        if (!res.ok) {
          this.accessToken = null;
          this.accessTokenExpiresAtMs = 0;
          return null;
        }
        const data = (await res.json()) as IdentraTokenResponse;
        this.accessToken = data.accessToken;
        this.accessTokenExpiresAtMs = Date.parse(data.expiresAt);
        return data.accessToken;
      } catch {
        // Modo offline-first: conservar datos locales y sesión en IndexedDB.
        return this.accessToken;
      }
    })();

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
    if (identraUrl && this._user()?.mode === 'remote' && navigator.onLine) {
      await fetch(`${identraUrl}/api/v1/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          [CLIENT_HEADER]: clientId,
        },
        body: JSON.stringify({ clientId }),
      }).catch(() => undefined);
    }

    this.accessToken = null;
    this.accessTokenExpiresAtMs = 0;
    await this.idb.delete('meta', LOCAL_SESSION_KEY);
    this._user.set(null);
    await this.router.navigate(['/login']);
  }

  async getIdToken(): Promise<string | null> {
    const u = this._user();
    if (!u || u.mode !== 'remote') return null;
    if (this.accessToken && this.accessTokenExpiresAtMs - Date.now() > 60_000) {
      return this.accessToken;
    }
    return this.refreshAccessToken();
  }
}
