import { expect, test } from '@playwright/test';
import { abrirMenuUsuario, elegirEnDesplegable, ingresar, elegirOpcion } from './ayudas';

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
    // Técnico (ADR 184): especialidades en el mismo paso; los talles van plegados en "Más datos".
    await elegirEnDesplegable(page, /^Especialidades/, 'Refrigeración');
    await expect(page.getByLabel(/^Talle de remera/)).toBeHidden();
    await page.getByText('Más datos (opcional)').click();
    await elegirOpcion(page.getByLabel(/^Talle de remera/), 'M');
    await page.getByRole('button', { name: 'Invitar' }).click();
    await expect(page.getByRole('heading', { name: 'Invitación lista' })).toBeVisible();
    await expect(page.locator('[data-prueba="usuario-invitado"]')).toHaveText(`lperez${sufijo}`);
    await expect(page.getByRole('link', { name: 'Ver su ficha' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Invitar a otra persona' })).toBeVisible();
    const whatsapp = page.getByRole('link', { name: 'Mandar por WhatsApp' });
    await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/5491155550000\?text=/);
    await expect(whatsapp).toHaveAttribute('href', new RegExp(`lperez${sufijo}`));

    // Entra con el nombre de usuario: como es técnico, la web lo manda a la app (ADR 136).
    await ingresar(page, `lperez${sufijo}`);
    await expect(page).toHaveURL(/\/solo-app$/);
    // Su legajo (en demo, con la cookie de pruebas de la pantalla web del técnico).
    await ingresar(page, `lperez${sufijo}`, 'demo1234', { tecnicoWeb: true });
    await page.goto('/admin/mi-legajo');
    await expect(page.getByRole('heading', { name: 'Mi legajo', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue('Lucas');
    await expect(page.getByLabel(/^Talle de remera/)).toHaveAttribute('data-valor', 'M');
    await page.getByLabel(/^Talle de zapatos/).fill('42');
    await page.getByRole('button', { name: 'Guardar legajo' }).click();
    await expect(page.getByText('Listo. Se guardó el legajo.')).toBeVisible();
    await expect(page.getByLabel(/^Talle de zapatos/)).toHaveValue('42');
    // Sin datos personales sensibles (pedido del dueño).
    for (const campo of [/^DNI/, /^Cuil/, /^Domicilio/, /^Fecha de nacimiento/, /^Contacto de emergencia/]) {
      await expect(page.getByLabel(campo)).toHaveCount(0);
    }
  });

  test('crear un usuario con contraseña y entrar con ella (ADR 112)', async ({ page }) => {
    const sufijo = String(Date.now() % 100000);
    await ingresar(page);
    await page.goto('/admin/usuarios/invitar');
    await page.getByLabel('Con contraseña').check();
    await page.getByLabel('Nombre', { exact: true }).fill('Marta');
    await page.getByLabel(/^Apellido/).fill(`Gómez${sufijo}`);
    await expect(page.getByLabel(/^Nombre de usuario/)).toHaveValue(`mgomez${sufijo}`);
    await elegirEnDesplegable(page, 'Rol', 'Técnico');
    // Sin teléfono ni mail: no hace falta mandar nada. Las contraseñas tienen que coincidir.
    await page.locator('input[name="contrasena"]').fill('clave-segura-1');
    await page.locator('input[name="repetir"]').fill('otra-clave-22');
    await page.getByRole('button', { name: 'Crear usuario' }).click();
    await expect(page.getByText('Las contraseñas no coinciden.')).toBeVisible();
    await page.locator('input[name="contrasena"]').fill('clave-segura-1');
    await page.locator('input[name="repetir"]').fill('clave-segura-1');
    await page.getByRole('button', { name: 'Crear usuario' }).click();
    await expect(page.getByRole('heading', { name: 'Usuario creado' })).toBeVisible();
    await expect(page.locator('[data-prueba="usuario-creado"]')).toHaveText(`mgomez${sufijo}`);
    // El mensaje de WhatsApp dice el usuario, nunca la contraseña.
    const aviso = page.getByRole('link', { name: 'Avisar por WhatsApp' });
    await expect(aviso).toHaveAttribute('href', new RegExp(`mgomez${sufijo}`));
    expect(await aviso.getAttribute('href')).not.toContain('clave-segura-1');

    // Entra con su usuario y la contraseña que le pusieron (la de la demo ya no sirve).
    await ingresar(page, `mgomez${sufijo}`, 'clave-segura-1', { tecnicoWeb: true });
    await page.goto('/admin/mi-legajo');
    await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue('Marta');

    // El administrador le pone otra contraseña desde su ficha (con la misma prueba, para no tocar a los usuarios demo).
    await ingresar(page);
    await page.goto('/admin/personal');
    await page.getByRole('link', { name: 'Editar Marta' }).last().click();
    await page.getByRole('button', { name: 'Poner contraseña' }).click();
    await page.locator('input[name="contrasena"]').fill('corta');
    await page.locator('input[name="repetir"]').fill('corta');
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page.getByText('Usá entre 8 y 72 caracteres.')).toBeVisible();
    await page.locator('input[name="contrasena"]').fill('nueva-clave-33');
    await page.locator('input[name="repetir"]').fill('nueva-clave-33');
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page.getByText(/ya entra con la contraseña nueva/)).toBeVisible();
    await ingresar(page, `mgomez${sufijo}`, 'nueva-clave-33', { tecnicoWeb: true });
    await expect(page).toHaveURL(/\/admin/);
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
    await abrirMenuUsuario(page);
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
