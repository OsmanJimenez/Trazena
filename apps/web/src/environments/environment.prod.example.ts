export interface AppEnvironment {
  production: boolean;
  apiUrl: string;
  identraUrl: string;
  identraClientId: string;
}

export const environment: AppEnvironment = {
  production: true,
  apiUrl: 'https://trazena-api.osmanjimenez.dev',
  identraUrl: 'https://identra-api.osmanjimenez.dev',
  identraClientId: 'trazena-web',
};
