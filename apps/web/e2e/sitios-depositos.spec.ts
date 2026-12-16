import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

// Sitios y Depósitos, una sola lista (ADR 107).
test('un sitio de tipo Depósito aparece en Depósitos con su lugar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ingresar(page);
  const nombre = `Depósito e2e ${Date.now()}`;
  await page.goto('/admin/sitios/nuevo');
  await page.getByLabel('Nombre', { exact: true }).fill(nombre);
  await page.getByLabel('Latitud').fill('-34.610000');
  await page.getByLabel('Longitud').fill('-58.400000');
  await page.getByLabel('Depósito', { exact: true }).check();
  await page.getByRole('button', { name: 'Crear sitio' }).click();
  await expect(page.getByText('Listo. Se guardó el sitio.')).toBeVisible();
  const fila = page.getByRole('listitem').filter({ hasText: nombre });
  await expect(fila.getByRole('link', { name: 'Depósito de stock' })).toBeVisible();

  await page.goto('/admin/stock/depositos');
  const deposito = page.getByRole('listitem').filter({ hasText: nombre });
  await expect(deposito).toContainText('0 artículos con stock');
  await expect(page.getByRole('listitem').filter({ hasText: 'Taller Barracas' })).toContainText('Taller y pañol Barracas');
});
