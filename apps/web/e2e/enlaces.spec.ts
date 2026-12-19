import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

test.describe('Enlaces para compartir (ADR 123)', () => {
  test('el administrador copia y manda por WhatsApp los enlaces de la app, el portal y el panel', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await ingresar(page);
    await page.goto('/admin/configuracion');
    await page.getByRole('link', { name: 'Compartir enlaces' }).first().click();
    await expect(page.getByRole('heading', { name: 'Enlaces para compartir', level: 1 })).toBeVisible();
    const app = page.getByRole('region', { name: 'App de técnicos' });
    await expect(app.locator('[data-enlace="app"]')).toHaveText(/\/app$/);
    await expect(page.getByRole('region', { name: 'Portal de los locales' }).locator('[data-enlace="portal"]')).toHaveText(/\/local$/);
    const whatsapp = app.getByRole('link', { name: /^Mandar por WhatsApp/ });
    await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/\?text=Hola%2C%20baj%C3%A1%20la%20app/);
    await app.getByRole('button', { name: 'Copiar enlace' }).click();
    await expect(app.getByRole('button', { name: 'Enlace copiado' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/app$/);
  });

  test('el técnico no la ve', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    const r = await page.goto('/admin/enlaces');
    expect(r?.status()).toBe(404);
  });
});
