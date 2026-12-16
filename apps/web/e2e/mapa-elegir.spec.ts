import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

// Marcar el lugar tocando el mapa en vez de escribir latitud y longitud (informe de prueba 16/12).
test('tocar el mapa llena Latitud y Longitud del sitio', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ingresar(page);
  await page.goto('/admin/sitios/nuevo');
  const mapa = page.getByRole('region', { name: 'Marcar en el mapa' });
  await expect(mapa.locator('.leaflet-pane').first()).toBeAttached();
  await mapa.click({ position: { x: 200, y: 140 } });
  await expect(page.getByLabel('Latitud')).toHaveValue(/^-3\d\.\d{6}$/);
  await expect(page.getByLabel('Longitud')).toHaveValue(/^-5\d\.\d{6}$/);
});
