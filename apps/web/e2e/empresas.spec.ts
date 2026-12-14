import { expect, test } from '@playwright/test';
import { ingresar, irAlMenu } from './ayudas';

/** Alta de empresas por el superadministrador (ADR 034). */
test.describe('Empresas', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el superadministrador crea una empresa, invita a su administrador y trabaja en ella', async ({ page }) => {
    const sufijo = Math.random().toString(36).slice(2, 7);
    const nombre = `Parrilla del Puerto ${sufijo}`;
    const email = `admin.${sufijo}@parrilla.test`;
    await ingresar(page);
    await irAlMenu(page, 'Configuración', 'Empresas');
    await expect(page.getByRole('heading', { name: 'Empresas', level: 1 })).toBeVisible();
    await expect(page.getByRole('row', { name: /Bodegón Cerrado/ })).toContainText('Inactiva');

    await page.getByRole('link', { name: 'Nueva empresa' }).click();
    await expect(page.getByRole('heading', { name: 'Nueva empresa', level: 1 })).toBeVisible();
    // Validaciones.
    await page.getByLabel('Cuit').fill('123');
    await page.getByRole('button', { name: 'Crear empresa' }).click();
    await expect(page.getByText('Escribí el nombre.')).toBeVisible();
    await expect(page.getByText('Son 11 números (ej. 30-12345678-9).')).toBeVisible();

    await page.getByLabel('Nombre de la empresa').fill(nombre);
    await page.getByLabel('Cuit').fill('30-71111111-2');
    await page.getByLabel('Email del administrador').fill(email);
    await page.getByLabel('Nombre del administrador').fill('Pablo Parrillero');
    await page.getByRole('button', { name: 'Crear empresa' }).click();
    await expect(page.getByText('Listo. Creamos la empresa y le mandamos el mail al administrador.')).toBeVisible();
    await expect(page.getByRole('heading', { name: nombre, level: 1 })).toBeVisible();
    await expect(page.getByText(`${email} (todavía no entró)`)).toBeVisible();

    // No se repite el nombre.
    await page.goto('/admin/empresas/nueva');
    await page.getByLabel('Nombre de la empresa').fill(nombre.toUpperCase());
    await page.getByRole('button', { name: 'Crear empresa' }).click();
    await expect(page.getByText('Ya hay una empresa con ese nombre.')).toBeVisible();

    // Pasa a trabajar en la empresa nueva.
    await page.goto('/admin/empresas');
    await page.getByRole('link', { name: nombre, exact: true }).click();
    await page.getByRole('button', { name: 'Trabajar en esta' }).click();
    await expect(page.getByText(`Estás trabajando en ${nombre}`)).toBeVisible();

    // El administrador invitado entra y solo ve su empresa; no ve la lista de empresas.
    await ingresar(page, email);
    await expect(page.getByText(`Estás trabajando en ${nombre}`)).toBeVisible();
    expect((await page.goto('/admin/empresas'))?.status()).toBe(404);
  });

  test('el superadministrador desactiva y reactiva una empresa', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/empresas');
    await page.getByRole('link', { name: 'Bodegón Cerrado S.R.L.', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Trabajar en esta' })).toHaveCount(0);
    await page.getByLabel('Activa (se puede entrar)').check();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Guardamos los cambios de la empresa.')).toBeVisible();
    await expect(page.getByRole('row', { name: /Bodegón Cerrado/ })).toContainText('Sin responsable');
    await page.getByRole('link', { name: 'Bodegón Cerrado S.R.L.', exact: true }).click();
    await expect(page.getByText('Esta empresa no tiene administrador: invitá a uno.')).toBeVisible();
    await page.getByLabel('Activa (se puede entrar)').uncheck();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByRole('row', { name: /Bodegón Cerrado/ })).toContainText('Inactiva');
  });

  test('quien no es superadministrador no ve empresas', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    expect((await page.goto('/admin/empresas'))?.status()).toBe(404);
    expect((await page.goto('/admin/empresas/nueva'))?.status()).toBe(404);
  });
});
