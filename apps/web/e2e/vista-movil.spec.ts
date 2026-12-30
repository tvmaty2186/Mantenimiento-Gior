import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/**
 * Listas en el celular (ADR 187, auditoría de diseño hallazgo 9): sin descripción, un botón principal y "Más ▾",
 * y "Filtrar y ordenar" en una hoja inferior en lugar de "Ver más datos / Restablecer vista".
 */
test.describe('Listas en el celular', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('Órdenes de trabajo: la primera OT en la primera pantalla, Más y Filtrar y ordenar', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes');
    await expect(page.getByRole('heading', { name: 'Órdenes de trabajo', level: 1 })).toBeVisible();
    await expect(page.getByText(/^Trabajos correctivos/)).toBeHidden();
    const primera = page.getByRole('list', { name: 'Órdenes de trabajo' }).getByRole('listitem').first();
    await expect(primera).toBeVisible();
    expect((await primera.boundingBox())!.y).toBeLessThan(600);
    await expect(page.getByRole('button', { name: 'Restablecer vista' })).toHaveCount(0);

    // Lo secundario del encabezado, en "Más": se cierra con Escape y tocando afuera.
    const mas = page.getByRole('button', { name: 'Más acciones', exact: true });
    await mas.click();
    await expect(page.getByRole('link', { name: 'Nueva recorrida' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('link', { name: 'Nueva recorrida' })).toBeHidden();
    await expect(mas).toBeFocused();
    await mas.click();
    await page.getByRole('heading', { name: 'Órdenes de trabajo', level: 1 }).click();
    await expect(page.getByRole('link', { name: 'Nueva recorrida' })).toBeHidden();

    // Filtrar y ordenar en una hoja inferior: se aplica al momento y el botón dice cuántos cambios hay.
    await page.getByRole('button', { name: 'Filtrar y ordenar' }).click();
    const hoja = page.getByRole('dialog', { name: 'Filtrar y ordenar' });
    await expect(hoja).toBeVisible();
    await hoja.getByRole('button', { name: /^Ordenar por:/ }).click();
    await page.getByRole('listbox').getByRole('option', { name: 'Número', exact: true }).click();
    await hoja.getByLabel('Z → A / mayor a menor').check();
    await hoja.getByRole('button', { name: /^Prioridad:/ }).click();
    // La lista para elegir tiene buscador (regla del dueño).
    await hoja.getByRole('combobox', { name: /^Buscar/ }).fill('Med');
    await page.getByRole('listbox').getByRole('option', { name: 'Media' }).click();
    await page.keyboard.press('Escape');
    await expect(hoja).toBeVisible();
    await hoja.getByRole('button', { name: /^Ver \d+ resultados?$/ }).click();
    await expect(hoja).toBeHidden();
    await expect(page.getByRole('button', { name: 'Filtrar y ordenar (2)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Quitar filtro de Prioridad' })).toBeVisible();

    // Tocar afuera de la hoja la cierra; Restablecer vista vuelve todo como estaba.
    await page.getByRole('button', { name: 'Filtrar y ordenar (2)' }).click();
    await page.mouse.click(195, 20);
    await expect(hoja).toBeHidden();
    await page.getByRole('button', { name: 'Filtrar y ordenar (2)' }).click();
    await hoja.getByRole('button', { name: 'Restablecer vista' }).click();
    await hoja.getByRole('button', { name: /^Ver \d+ resultados?$/ }).click();
    await expect(page.getByRole('button', { name: 'Filtrar y ordenar', exact: true })).toBeVisible();
  });
});
