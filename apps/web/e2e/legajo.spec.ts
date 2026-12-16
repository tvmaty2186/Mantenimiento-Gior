import { expect, test } from '@playwright/test';
import { elegirEnDesplegable, ingresar } from './ayudas';

/** Legajo de cada persona, invitación por WhatsApp e ingreso con nombre de usuario (ADR 093). */
test.describe('Legajo', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('invitar por WhatsApp sin mail, entrar con el usuario y completar el legajo', async ({ page }) => {
    const sufijo = String(Date.now() % 100000);
    await ingresar(page);
    await page.goto('/admin/usuarios/invitar');
    // WhatsApp viene elegido de entrada: es como se invita casi siempre.
    await expect(page.getByLabel('Por WhatsApp')).toBeChecked();
    await page.getByLabel('Nombre', { exact: true }).fill('Lucas');
    await page.getByLabel(/^Apellido/).fill(`Pérez${sufijo}`);
    await expect(page.getByLabel(/^Nombre de usuario/)).toHaveValue(`lperez${sufijo}`);
    await page.getByLabel(/^Teléfono \(WhatsApp\)/).fill('11 5555-0000');
    await elegirEnDesplegable(page, 'Rol', 'Técnico');
    await page.getByLabel(/^Talle de remera/).selectOption('M');
    await page.getByRole('button', { name: 'Invitar' }).click();
    await expect(page.getByRole('heading', { name: 'Invitación lista' })).toBeVisible();
    const whatsapp = page.getByRole('link', { name: 'Mandar por WhatsApp' });
    await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/5491155550000\?text=/);
    await expect(whatsapp).toHaveAttribute('href', new RegExp(`lperez${sufijo}`));

    // Entra con el nombre de usuario y completa su legajo.
    await ingresar(page, `lperez${sufijo}`);
    await page.goto('/admin/mi-legajo');
    await expect(page.getByRole('heading', { name: 'Mi legajo', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue('Lucas');
    await expect(page.getByLabel(/^Talle de remera/)).toHaveValue('M');
    await page.getByLabel(/^Talle de zapatos/).fill('42');
    await page.getByRole('button', { name: 'Guardar legajo' }).click();
    await expect(page.getByText('Listo. Se guardó el legajo.')).toBeVisible();
    await expect(page.getByLabel(/^Talle de zapatos/)).toHaveValue('42');
    // Sin datos personales sensibles (pedido del dueño).
    for (const campo of [/^DNI/, /^Cuil/, /^Domicilio/, /^Fecha de nacimiento/, /^Contacto de emergencia/]) {
      await expect(page.getByLabel(campo)).toHaveCount(0);
    }
  });

  test('el administrador ve y cambia el legajo de un técnico', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/usuarios/m-usr-tec');
    const legajo = page.getByRole('region', { name: 'Legajo' });
    await expect(legajo.getByLabel(/^Vehículo a cargo/)).toHaveValue('AB123CD Renault Kangoo');
    await expect(legajo.getByLabel(/^Especialidades/)).toHaveValue(/Electricidad/);
    await legajo.getByLabel(/^Sector/).fill('Mantenimiento edilicio');
    await legajo.getByRole('button', { name: 'Guardar legajo' }).click();
    await expect(page.getByText('Listo. Se guardó el legajo.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Legajo' }).getByLabel(/^Sector/)).toHaveValue('Mantenimiento edilicio');
  });

  test('el teléfono mal escrito se marca y no se pierde lo cargado', async ({ page }) => {
    await ingresar(page, 'tecnico2@demo.gior');
    await page.locator('#contenido').getByRole('heading').first().waitFor();
    await page.getByRole('link', { name: /^Mi legajo/ }).click();
    await page.getByLabel(/^Vehículo a cargo/).fill('AC456FG Fiat Fiorino');
    await page.getByLabel(/^Teléfono \(WhatsApp\)/).fill('abc');
    await page.getByRole('button', { name: 'Guardar legajo' }).click();
    await expect(page.getByText('Escribí solo números.')).toBeVisible();
    await expect(page.getByLabel(/^Vehículo a cargo/)).toHaveValue('AC456FG Fiat Fiorino');
  });

  test('Mi legajo: cambiar contraseña pide la actual', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/mi-legajo');
    const seccion = page.getByRole('region', { name: 'Cambiar contraseña' });
    await seccion.getByLabel('Contraseña actual').fill('otra-cosa');
    await seccion.getByLabel('Nueva contraseña').fill('nueva12345');
    await seccion.getByLabel('Repetir contraseña').fill('nueva12345');
    await seccion.getByRole('button', { name: 'Cambiar contraseña' }).click();
    await expect(seccion.getByText('La contraseña actual no es correcta.')).toBeVisible();
  });
});
