export interface AppEnvironment {
  production: boolean;
  /** Base URL of Cloudflare Workers API (e.g. 'https://trazena-api.<subdomain>.workers.dev'). Leave empty for offline-first Local Vault mode. */
  apiUrl: string;
  /** Base URL del servicio centralizado de identidad Identra. */
  identraUrl: string;
  /** Identificador de cliente público registrado en Identra. */
  identraClientId: string;
}

export const environment: AppEnvironment = {
  production: false,
  apiUrl: 'https://trazena-api.osmanjimenez.dev',
  identraUrl: 'https://identra-api.osmanjimenez.dev',
  identraClientId: 'trazena-web',
};
