import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** Al tocar un enlace del panel se ve enseguida que está cargando (ADR 100). */
test('al tocar un botón de Inicio aparece la barra de carga y se va al llegar', async ({ page }) => {
  await ingresar(page);
  await page.goto('/admin');
  // La pantalla nueva tarda 1,5 s en llegar: la barra tiene que verse antes.
  await page.route('**/admin/tickets**', async (r) => {
    await new Promise((listo) => setTimeout(listo, 1500));
    await r.continue();
  });
  await page.locator('#contenido').getByRole('link', { name: /Tickets/ }).first().click();
  const carga = page.getByRole('status').filter({ hasText: 'Cargando…' });
  await expect(carga).toBeAttached({ timeout: 1000 });
  await expect(page).toHaveURL(/\/admin\/tickets/);
  await expect(carga).toHaveCount(0);
});
