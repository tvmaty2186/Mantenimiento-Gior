import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** Editar y eliminar desde las listas desplegables y desde las tablas (ADR 091). */
test.describe('Editar y eliminar desde la lista', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('en la lista desplegable: cambiar el nombre y eliminar un depósito', async ({ page }) => {
    const nombre = `Depósito ${Math.random().toString(36).slice(2, 6)}`;
    await ingresar(page);
    await page.goto('/admin/herramientas/nueva');
    const campo = page.getByRole('button', { name: 'Dónde se guarda', exact: true });
    await campo.click();
    await page.getByRole('button', { name: 'Nuevo depósito' }).click();
    const nuevo = page.getByRole('dialog', { name: 'Nuevo depósito' });
    await nuevo.getByLabel('Nombre', { exact: true }).fill(nombre);
    await nuevo.getByRole('button', { name: 'Crear' }).click();
    await expect(campo).toHaveText(nombre);

    // Lápiz: cambiar el nombre sin salir.
    await campo.click();
    await page.getByRole('option', { name: nombre }).locator('[data-gestion="editar"]').click();
    const editar = page.getByRole('dialog', { name: `Editar ${nombre}` });
    await expect(editar.getByRole('link', { name: 'Abrir la ficha' })).toBeVisible();
    await editar.getByLabel('Nombre', { exact: true }).fill(`${nombre} B`);
    await editar.getByRole('button', { name: 'Guardar' }).click();
    await expect(editar).toHaveCount(0);
    await expect(campo).toHaveText(`${nombre} B`);

    // Tacho: se elimina, deja de estar elegido y sale de la lista.
    await campo.click();
    await page.getByRole('option', { name: `${nombre} B` }).locator('[data-gestion="eliminar"]').click();
    const eliminar = page.getByRole('dialog', { name: `Eliminar ${nombre} B` });
    await expect(eliminar.getByText('Deja de aparecer en las listas. Lo ya hecho queda en el historial.')).toBeVisible();
    await eliminar.getByRole('button', { name: 'Sí, eliminar' }).click();
    await expect(eliminar).toHaveCount(0);
    await expect(campo).not.toHaveText(`${nombre} B`);
    await campo.click();
    await expect(page.getByRole('option', { name: `${nombre} B` })).toHaveCount(0);
  });

  test('en la tabla de locales: lápiz a la ficha y tacho para eliminar', async ({ page }) => {
    const nombre = `Local borrar ${Math.random().toString(36).slice(2, 6)}`;
    await ingresar(page);
    await page.goto('/admin/locales/nuevo');
    await page.getByLabel('Nombre', { exact: true }).fill(nombre);
    await page.getByRole('button', { name: 'Guardar local' }).click();
    await expect(page).toHaveURL(/\/admin\/locales\/loc-.+\?creado=1/);

    await page.goto('/admin/locales');
    await expect(page.getByRole('link', { name: `Editar ${nombre}` })).toHaveAttribute('href', /\/admin\/locales\/loc-/);
    await page.getByRole('button', { name: `Eliminar ${nombre}` }).click();
    await page.getByRole('dialog', { name: `Eliminar ${nombre}` }).getByRole('button', { name: 'Sí, eliminar' }).click();
    await expect(page.getByRole('button', { name: `Eliminar ${nombre}` })).toHaveCount(0);
    await expect(page.getByRole('row').filter({ hasText: nombre }).getByText('Inactivo')).toBeVisible();
  });
});
