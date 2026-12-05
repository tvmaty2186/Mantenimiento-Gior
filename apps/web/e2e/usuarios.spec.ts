import { expect, test } from '@playwright/test';
import { ingresar, irAlMenu } from './ayudas';

/** Usuarios e invitaciones (ADR 031). */
test.describe('Usuarios', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el administrador invita a una encargada, ella entra y después la desactiva', async ({ page }) => {
    await ingresar(page);
    await irAlMenu(page, 'Configuración', 'Usuarios');
    await expect(page.getByRole('heading', { name: 'Usuarios', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Invitar' }).click();
    await expect(page.getByRole('heading', { name: 'Invitar a una persona', level: 1 })).toBeVisible();
    await page.getByLabel('Email', { exact: true }).fill('Nueva.Encargada@demo.gior');
    await page.getByLabel('Nombre', { exact: true }).fill('Nadia Nueva');
    await page.getByLabel('Rol', { exact: true }).selectOption({ label: 'Encargado de local' });
    await page.getByLabel('Palermo Soho').check();
    await page.getByRole('button', { name: 'Invitar' }).click();
    await expect(page.getByText('Listo. Le mandamos el mail de invitación.')).toBeVisible();
    const fila = page.getByRole('row', { name: /Nadia Nueva/ });
    await expect(fila).toContainText('nueva.encargada@demo.gior');
    await expect(fila).toContainText('Todavía no entró');
    await expect(fila).toContainText('Palermo Soho');

    // No se invita dos veces.
    await page.getByRole('link', { name: 'Invitar' }).click();
    await expect(page.getByRole('heading', { name: 'Invitar a una persona', level: 1 })).toBeVisible();
    await page.getByLabel('Email', { exact: true }).fill('nueva.encargada@demo.gior');
    await page.getByLabel('Rol', { exact: true }).selectOption({ label: 'Técnico' });
    await page.getByRole('button', { name: 'Invitar' }).click();
    await expect(page.getByText('Esa persona ya es parte de la empresa.')).toBeVisible();

    // Ella entra con su rol: ve tickets, no usuarios.
    await ingresar(page, 'nueva.encargada@demo.gior');
    await page.goto('/admin/tickets');
    await expect(page.getByRole('heading', { name: 'Tickets', level: 1 })).toBeVisible();
    const r = await page.goto('/admin/usuarios');
    expect(r?.status()).toBe(404);

    // El administrador la ve activa y la desactiva.
    await ingresar(page);
    await page.goto('/admin/usuarios');
    await expect(page.getByRole('row', { name: /Nadia Nueva/ })).toContainText('Activo');
    await page.getByRole('link', { name: 'Nadia Nueva' }).click();
    await page.getByLabel('Puede entrar').uncheck();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Listo. Se guardaron los cambios.')).toBeVisible();
    await expect(page.getByRole('row', { name: /Nadia Nueva/ })).toContainText('Inactivo');
  });

  test('nadie se cambia su propio rol ni se desactiva', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/usuarios');
    await page.getByRole('link', { name: 'Ana Administradora' }).click();
    await expect(page.getByText('Sos vos: no podés cambiar tu rol ni desactivarte.')).toBeVisible();
    await expect(page.getByLabel('Rol', { exact: true })).toBeDisabled();
    await expect(page.getByLabel('Puede entrar')).toBeDisabled();
  });
});
