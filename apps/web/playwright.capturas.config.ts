import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** Capturas para el manual (doc 13 §4). Uso: `npx playwright test -c playwright.capturas.config.ts` tras el build demo. */
export default defineConfig({ ...base, testDir: './capturas', testMatch: /\.capturas\.ts$/, retries: 0, reporter: 'list' });
