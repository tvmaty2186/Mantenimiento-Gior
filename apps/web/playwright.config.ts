import { defineConfig } from '@playwright/test';

/**
 * Pruebas de punta a punta y controles de diseño (doc 11 §13).
 * Corren contra la app compilada en MODO DEMO (sin Supabase).
 * Antes: `GIOR_MODO_DEMO=1 pnpm build`.
 * Local: si el navegador ya está instalado en otra ruta, usar PW_CHROMIUM_PATH.
 */
const PUERTO = Number(process.env.PUERTO_E2E ?? 3210);
const rutaChromium = process.env.PW_CHROMIUM_PATH;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}`,
    locale: 'es-AR',
    trace: 'off',
    ...(rutaChromium ? { launchOptions: { executablePath: rutaChromium } } : {}),
  },
  webServer: {
    command: `next start -p ${PUERTO}`,
    url: `http://127.0.0.1:${PUERTO}/ingresar`,
    reuseExistingServer: !process.env.CI,
    env: { GIOR_MODO_DEMO: '1', NEXT_TELEMETRY_DISABLED: '1' },
    timeout: 60_000,
  },
});
