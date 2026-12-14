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

  test('nuevo formulario desde un plan preventivo: se arma, se publica y vuelve elegido', async ({ page }) => {
    const nombre = `Control ${Math.random().toString(36).slice(2, 6)}`;
    await ingresar(page);
    await page.goto('/admin/planes/nuevo');
    await page.getByLabel(/^Título/).fill('Revisión de campana');
    await page.getByRole('button', { name: 'Formulario (opcional)', exact: true }).click();
    await page.getByRole('button', { name: 'Nuevo formulario' }).click();
    await expect(page).toHaveURL(/\/admin\/formularios\/nuevo\?/);
    await page.getByLabel('Nombre', { exact: true }).fill(nombre);
    await page.getByRole('button', { name: 'Crear formulario' }).click();
    await expect(page.getByText('Armá las preguntas y publicalo. Después volvé a la planilla: queda elegido.')).toBeVisible();
    await page.getByRole('button', { name: 'Agregar pregunta' }).last().click();
    await page.getByRole('button', { name: 'Sí / No', exact: true }).click();
    await page.getByLabel('Pregunta', { exact: true }).fill('¿Funciona bien?');
    await page.getByRole('button', { name: 'Listo: ¿Funciona bien?' }).click();
    await page.getByRole('button', { name: 'Guardar borrador' }).click();
    await expect(page.getByText('El borrador se guardó.')).toBeVisible();
    await page.getByRole('button', { name: 'Publicar' }).click();
    await page.getByRole('link', { name: 'Volver a la planilla' }).click();
    await expect(page).toHaveURL(/\/admin\/planes\/nuevo\?/);
    await expect(page.getByText('Publicaste el formulario y ya quedó elegido.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Formulario (opcional)', exact: true })).toHaveText(nombre);
    await expect(page.getByLabel(/^Título/)).toHaveValue('Revisión de campana');
  });
});
