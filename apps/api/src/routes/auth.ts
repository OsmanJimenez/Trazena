import { Hono } from 'hono';
import type { AppContext } from '../env.js';

export const authRoutes = new Hono<AppContext>();

/**
 * La autenticación de usuarios se centraliza ahora en Identra (`https://identra-api.osmanjimenez.dev`).
 * Este endpoint devuelve únicamente el perfil provisionado en `trazena-db` para el token verificado.
 */
authRoutes.get('/me', (c) => {
  const user = c.get('user');
  return c.json({ user });
});
