import type { UserProfile } from '@trazena/shared';

export interface WorkerEnv {
  DB: D1Database;
  /** Emisor público de Identra (`https://identra-api.osmanjimenez.dev`). */
  IDENTRA_ISSUER: string;
  /** URL pública JWKS de Identra (`https://identra-api.osmanjimenez.dev/.well-known/jwks.json`). */
  IDENTRA_JWKS_URL: string;
  /** Audiencia requerida para esta API (`trazena-api`). */
  IDENTRA_AUDIENCE: string;
  /** Correo del propietario en trazena-db para mapear la fila existente. */
  OWNER_EMAIL?: string;
  ALLOWED_ORIGINS?: string;
  /**
   * Optional local-only dev bypass (must never be set in production).
   * When set in `.dev.vars`, allows `Authorization: Bearer dev-local-token`.
   */
  DEV_AUTH_EMAIL?: string;
}

export interface AppVariables {
  user: UserProfile;
}

export interface AppContext {
  Bindings: WorkerEnv;
  Variables: AppVariables;
}
