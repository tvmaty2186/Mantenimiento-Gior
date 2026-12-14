import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** "+ Nuevo …" al final de las listas: se crea lo que falta sin salir y queda elegido (ADR 086). */
test.describe('Crear desde la lista', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('nuevo depósito desde "Dónde se guarda" de una herramienta', async ({ page }) => {
    const nombre = `Depósito ${Math.random().toString(36).slice(2, 6)}`;
    await ingresar(page);
    await page.goto('/admin/herramientas/nueva');
    await page.getByRole('button', { name: 'Dónde se guarda', exact: true }).click();
    await page.getByRole('button', { name: 'Nuevo depósito' }).click();
    const ventana = page.getByRole('dialog', { name: 'Nuevo depósito' });
    await ventana.getByLabel('Nombre', { exact: true }).fill(nombre);
    await ventana.getByRole('button', { name: 'Crear' }).click();
    await expect(ventana).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Dónde se guarda', exact: true })).toHaveText(nombre);
  });

  test('nuevo artículo desde un movimiento de stock', async ({ page }) => {
    const codigo = `AR${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    await ingresar(page);
    await page.goto('/admin/stock/movimiento');
    await page.getByRole('button', { name: 'Artículo', exact: true }).click();
    await page.getByRole('button', { name: 'Nuevo artículo' }).click();
    const ventana = page.getByRole('dialog', { name: 'Nuevo artículo' });
    await ventana.getByLabel('Código', { exact: true }).fill(codigo);
    await ventana.getByLabel('Nombre', { exact: true }).fill('Cinta aisladora');
    await ventana.getByRole('button', { name: 'Crear' }).click();
    await expect(ventana).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Artículo', exact: true })).toContainText('Cinta aisladora');
  });
});
