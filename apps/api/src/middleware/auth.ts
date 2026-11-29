import type { Context, Next } from 'hono';
import type { UserProfile } from '@trazena/shared';
import type { AppContext } from '../env.js';

interface IdentraAccessTokenClaims {
  iss: string;
  sub: string;
  aud: string | string[];
  iat: number;
  nbf?: number;
  exp: number;
  jti: string;
  sid: string;
  client_id: string;
  scope: string;
}

interface PublicEd25519Jwk {
  kty: string;
  crv: string;
  x: string;
  kid: string;
  alg?: string;
  use?: string;
}

const JWKS_CACHE_TTL_MS = 5 * 60 * 1000;
const JWKS_REFRESH_COOLDOWN_MS = 10 * 1000;
const REQUIRED_SCOPE = 'trazena:access';

let jwksCache: { url: string; keys: Map<string, CryptoKey>; fetchedAtMs: number } | null = null;
let lastJwksAttemptMs = 0;

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function fetchJwksKeys(jwksUrl: string): Promise<Map<string, CryptoKey>> {
  lastJwksAttemptMs = Date.now();
  const res = await fetch(jwksUrl, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`JWKS fetch failed (${res.status}).`);
  const body = (await res.json()) as { keys?: PublicEd25519Jwk[] };
  if (!body || !Array.isArray(body.keys)) throw new Error('Invalid JWKS response.');

  const map = new Map<string, CryptoKey>();
  for (const jwk of body.keys) {
    if (jwk.kty === 'OKP' && jwk.crv === 'Ed25519' && jwk.kid && (!jwk.alg || jwk.alg === 'EdDSA')) {
      const key = await crypto.subtle.importKey('jwk', jwk, { name: 'Ed25519' }, false, ['verify']);
      map.set(jwk.kid, key);
    }
  }
  jwksCache = { url: jwksUrl, keys: map, fetchedAtMs: Date.now() };
  return map;
}

async function resolvePublicKey(jwksUrl: string, kid: string): Promise<CryptoKey | null> {
  const now = Date.now();
  if (jwksCache && jwksCache.url === jwksUrl && now - jwksCache.fetchedAtMs < JWKS_CACHE_TTL_MS) {
    const hit = jwksCache.keys.get(kid);
    if (hit) return hit;
    if (now - lastJwksAttemptMs < JWKS_REFRESH_COOLDOWN_MS) return null;
  }
  const fresh = await fetchJwksKeys(jwksUrl);
  return fresh.get(kid) ?? null;
}

/**
 * Verifica un Access Token Ed25519 (`EdDSA`, `typ: at+jwt`) emitido por Identra
 * usando únicamente configuración pública (JWKS, issuer, audience). Sin secretos compartidos.
 */
export async function verifyIdentraAccessToken(
  token: string,
  config: { issuer: string; jwksUrl: string; audience: string },
): Promise<IdentraAccessTokenClaims> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed JWT.');
  const [headerPart, payloadPart, sigPart] = parts;
  if (!headerPart || !payloadPart || !sigPart) throw new Error('Malformed JWT.');

  const header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(headerPart))) as {
    alg?: string;
    typ?: string;
    kid?: string;
  };
  if (header.alg !== 'EdDSA') throw new Error('Unsupported JWT algorithm.');
  if (header.typ !== 'at+jwt') throw new Error('Invalid token type.');
  if (!header.kid) throw new Error('Missing key identifier (kid).');

  const publicKey = await resolvePublicKey(config.jwksUrl, header.kid);
  if (!publicKey) throw new Error('Unknown or retired signing key.');

  const sigBytes = base64UrlToBytes(sigPart);
  const signingInput = new TextEncoder().encode(`${headerPart}.${payloadPart}`);
  const valid = await crypto.subtle.verify('Ed25519', publicKey, sigBytes, signingInput);
  if (!valid) throw new Error('Invalid JWT signature.');

  const claims = JSON.parse(
    new TextDecoder().decode(base64UrlToBytes(payloadPart)),
  ) as IdentraAccessTokenClaims;

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = config.issuer.replace(/\/+$/, '');
  if (claims.iss !== expectedIssuer) throw new Error('Invalid token issuer.');
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.includes(config.audience)) throw new Error('Invalid token audience.');
  if (typeof claims.exp !== 'number' || claims.exp <= nowSec - 5) throw new Error('Token expired.');
  if (typeof claims.nbf === 'number' && claims.nbf > nowSec + 5) {
    throw new Error('Token not yet valid.');
  }
  const scopes = (claims.scope ?? '').trim().split(/\s+/).filter(Boolean);
  if (!scopes.includes(REQUIRED_SCOPE)) {
    throw new Error(`Missing required scope: ${REQUIRED_SCOPE}.`);
  }

  return claims;
}

export async function resolveOrProvisionUser(
  db: D1Database,
  identity: {
    subjectUid: string;
    email: string;
    displayName: string | null;
    avatarUrl: string | null;
  },
): Promise<UserProfile> {
  const existing = await db
    .prepare(
      `SELECT id, firebase_uid, email, display_name, avatar_url, created_at, updated_at
       FROM users WHERE firebase_uid = ? OR email = ? LIMIT 1`,
    )
    .bind(identity.subjectUid, identity.email)
    .first<{
      id: string;
      firebase_uid: string;
      email: string;
      display_name: string | null;
      avatar_url: string | null;
      created_at: string;
      updated_at: string;
    }>();

  if (existing) {
    return {
      id: existing.id,
      firebaseUid: existing.firebase_uid,
      email: existing.email,
      displayName: existing.display_name,
      avatarUrl: existing.avatar_url,
      createdAt: existing.created_at,
      updatedAt: existing.updated_at,
    };
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO users (id, firebase_uid, email, display_name, avatar_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      identity.subjectUid,
      identity.email,
      identity.displayName,
      identity.avatarUrl,
      now,
      now,
    )
    .run();

  await db
    .prepare(
      `INSERT OR IGNORE INTO user_preferences (user_id, theme, sidebar_width, editor_mode, updated_at)
       VALUES (?, 'system', 280, 'split', ?)`,
    )
    .bind(id, now)
    .run();

  return {
    id,
    firebaseUid: identity.subjectUid,
    email: identity.email,
    displayName: identity.displayName,
    avatarUrl: identity.avatarUrl,
    createdAt: now,
    updatedAt: now,
  };
}

export async function authMiddleware(
  c: Context<AppContext>,
  next: Next,
): Promise<Response | void> {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json(
      { error: { code: 'UNAUTHORIZED', message: 'Missing Bearer token.' } },
      401,
    );
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return c.json(
      { error: { code: 'UNAUTHORIZED', message: 'Empty Bearer token.' } },
      401,
    );
  }

  // Local-only dev bypass (only when explicitly configured in `.dev.vars`)
  if (token === 'dev-local-token' && c.env.DEV_AUTH_EMAIL) {
    const devUser = await resolveOrProvisionUser(c.env.DB, {
      subjectUid: 'dev-local-uid',
      email: c.env.DEV_AUTH_EMAIL,
      displayName: 'Local Developer',
      avatarUrl: null,
    });
    c.set('user', devUser);
    await next();
    return;
  }

  const issuer = (c.env.IDENTRA_ISSUER ?? '').trim();
  const jwksUrl = (c.env.IDENTRA_JWKS_URL ?? '').trim();
  const audience = (c.env.IDENTRA_AUDIENCE ?? '').trim();
  if (!issuer || !jwksUrl || !audience) {
    return c.json(
      {
        error: {
          code: 'SERVER_MISCONFIGURED',
          message: 'Identra public config (IDENTRA_ISSUER / IDENTRA_JWKS_URL / IDENTRA_AUDIENCE) is missing.',
        },
      },
      500,
    );
  }

  try {
    const claims = await verifyIdentraAccessToken(token, { issuer, jwksUrl, audience });
    const ownerEmail = (c.env.OWNER_EMAIL ?? `${claims.sub}@identra.local`).trim().toLowerCase();

    const user = await resolveOrProvisionUser(c.env.DB, {
      subjectUid: claims.sub,
      email: ownerEmail,
      displayName: ownerEmail.split('@')[0] || 'Propietario',
      avatarUrl: null,
    });

    c.set('user', user);
    await next();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid authentication token.';
    return c.json({ error: { code: 'UNAUTHORIZED', message } }, 401);
  }
}
