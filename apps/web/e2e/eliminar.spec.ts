import { expect, test } from '@playwright/test';
import { ingresar, elegirOpcion } from './ayudas';

// Borrar para siempre lo que nunca se usó (ADR 105).
test.describe('Eliminar lo que nunca se usó', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('un artículo nuevo se borra; uno con movimientos, no', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/stock/articulos/nuevo');
    await page.getByLabel('Código').fill('prueba-borrar');
    await page.getByLabel('Nombre').fill('Artículo de prueba para borrar');
    await elegirOpcion(page.getByLabel('Categoría'), { label: 'Insumo' });
    await page.getByRole('button', { name: 'Crear artículo' }).click();
    await expect(page.getByText('Se creó el artículo.')).toBeVisible();

    await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
    await expect(page.getByText('Se borra para siempre. Solo se puede si nunca se usó.').last()).toBeVisible();
    await page.getByRole('button', { name: 'Sí, eliminar' }).click();
    await expect(page).toHaveURL(/\/admin\/stock\?eliminado=1/);
    await expect(page.getByText('Listo. Se eliminó.')).toBeVisible();
    await expect(page.getByText('Artículo de prueba para borrar')).toHaveCount(0);

    await page.getByRole('table').getByRole('row', { name: /Filtro de campana/ }).getByRole('link').first().click();
    await page.getByRole('button', { name: 'Eliminar', exact: true }).click();
    await page.getByRole('button', { name: 'Sí, eliminar' }).click();
    await expect(page.getByText('Ya se usó: no se puede eliminar. Dalo de baja.')).toBeVisible();
  });

  test('el técnico no ve el botón en un equipo', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/equipos');
    await page.getByRole('table').getByRole('link').first().click();
    await expect(page.getByRole('heading', { name: 'Eliminar para siempre' })).toHaveCount(0);
  });
});
