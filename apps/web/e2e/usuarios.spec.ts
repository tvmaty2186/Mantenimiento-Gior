import { expect, test } from '@playwright/test';
import { elegidasEn, elegirEnDesplegable, ingresar } from './ayudas';

/** Usuarios e invitaciones (ADR 032). */
test.describe('Usuarios', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el administrador invita a una encargada, ella entra y después la desactiva', async ({ page }) => {
    await ingresar(page);
    // Personal y Usuarios son una sola pantalla (ADR 103).
    await page.goto('/admin/personal');
    await expect(page.getByRole('heading', { name: 'Personal', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Invitar' }).click();
    await expect(page.getByRole('heading', { name: 'Invitar a una persona', level: 1 })).toBeVisible();
    await page.getByLabel('Por mail').check();
    await page.getByLabel('Email', { exact: true }).fill('Nueva.Encargada@demo.gior');
    await page.getByLabel('Nombre', { exact: true }).fill('Nadia Nueva');
    await elegirEnDesplegable(page, 'Rol', 'Encargado de local');
    await elegirEnDesplegable(page, /^Locales a cargo/, 'Palermo Soho');
    await page.getByRole('button', { name: 'Invitar' }).click();
    await expect(page.getByText('Listo. Le mandamos el mail de invitación.')).toBeVisible();
    const fila = page.getByRole('row', { name: /Nadia Nueva/ });
    await expect(fila).toContainText('nueva.encargada@demo.gior');
    await expect(fila).toContainText('No entró');
    await expect(fila).toContainText('Palermo Soho');

    // No se invita dos veces.
    await page.getByRole('link', { name: 'Invitar' }).click();
    await expect(page.getByRole('heading', { name: 'Invitar a una persona', level: 1 })).toBeVisible();
    await page.getByLabel('Por mail').check();
    await page.getByLabel('Email', { exact: true }).fill('nueva.encargada@demo.gior');
    await page.getByLabel('Nombre', { exact: true }).fill('Nadia');
    await elegirEnDesplegable(page, 'Rol', 'Técnico');
    await page.getByRole('button', { name: 'Invitar' }).click();
    await expect(page.getByText('Esa persona ya es parte de la empresa.')).toBeVisible();

    // Ella entra con su rol: va a su portal y no al panel (ADR 134).
    await ingresar(page, 'nueva.encargada@demo.gior');
    await expect(page).toHaveURL(/\/local$/);
    await page.goto('/admin/usuarios');
    await expect(page).toHaveURL(/\/local$/);

    // El administrador la ve activa y la desactiva.
    await ingresar(page);
    await page.goto('/admin/usuarios');
    await expect(page).toHaveURL(/\/admin\/personal$/);
    await expect(page.getByRole('row', { name: /Nadia Nueva/ })).toContainText('Activo');
    await page.getByRole('link', { name: 'Nadia Nueva', exact: true }).click();
    await page.getByLabel('Puede entrar').uncheck();
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByText('Listo. Se guardaron los cambios.')).toBeVisible();
    await page.goto('/admin/personal?baja=1');
    await expect(page.getByRole('row', { name: /Nadia Nueva/ })).toContainText('Inactivo');
  });

  test('avisa que el técnico tiene herramientas a cargo antes de desactivarlo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/usuarios/m-usr-tec');
    await expect(page.getByText(/Tiene (\d+ herramientas|1 herramienta) a cargo\. Pedí que la(s)? devuelva antes de desactivarlo\./)).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: 'Qué tiene cada uno' }).click();
    await expect(page).toHaveURL(/\/admin\/herramientas\/a-cargo$/);
  });

  test('nadie se cambia su propio rol ni se desactiva', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/usuarios');
    await page.getByRole('link', { name: 'Ana Administradora', exact: true }).click();
    await expect(page.getByText('Sos vos: no podés cambiar tu rol ni desactivarte.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Rol', exact: true })).toBeDisabled();
    await expect(page.getByLabel('Puede entrar')).toBeDisabled();
  });

  test('"Sumar encargado" desde la ficha del local trae el rol y el local elegidos', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/locales/loc-palermo');
    await page.getByRole('link', { name: 'Sumar encargado' }).click();
    await expect(page).toHaveURL(/\/admin\/usuarios\/invitar\?local=loc-palermo/);
    await expect(page.getByRole('button', { name: 'Rol', exact: true })).toHaveText('Encargado de local');
    await expect(elegidasEn(page).first()).toContainText('Palermo Soho');
  });
  test('el coordinador gestiona solo a personas de un rol menor (ADR 116)', async ({ page }) => {
    // Como en Gior: el administrador le da al Coordinador los permisos de usuarios y lo que tiene el Técnico.
    const permisosExtra = ['Invitar usuarios', 'Editar usuarios y su rol', 'Desactivar usuarios', 'Ejecutar órdenes de trabajo', 'Crear solicitudes', 'Ver herramientas'];
    const marcar = async (marcado: boolean) => {
      await ingresar(page);
      await page.goto('/admin/roles');
      await page.getByRole('link', { name: /^Jefe de área/ }).first().click();
      for (const p of permisosExtra) await page.getByLabel(p, { exact: true }).setChecked(marcado);
      await page.getByRole('button', { name: 'Guardar cambios' }).click();
      await expect(page.getByText('Los cambios se guardaron.')).toBeVisible();
    };
    await marcar(true);
    try {
      await ingresar(page, 'coordinador@demo.gior');
      // Al técnico lo puede cambiar.
      await page.goto('/admin/personal');
      await page.getByRole('link', { name: 'Tomás Técnico', exact: true }).click();
      await expect(page.getByLabel('Puede entrar')).toBeEnabled();
      await expect(page.getByText('Es de tu mismo nivel o de uno mayor: solo lo podés ver.')).toHaveCount(0);
      // A la administradora solo la ve.
      await page.goto('/admin/personal');
      await page.getByRole('link', { name: 'Ana Administradora', exact: true }).click();
      await expect(page.getByText('Es de tu mismo nivel o de uno mayor: solo lo podés ver.')).toBeVisible();
      await expect(page.getByLabel('Puede entrar')).toBeDisabled();
      // Al invitar solo ofrece roles menores.
      await page.goto('/admin/usuarios/invitar');
      await page.getByRole('button', { name: 'Rol', exact: true }).click();
      const lista = page.getByRole('listbox');
      await expect(lista.getByRole('option', { name: 'Técnico', exact: true })).toBeVisible();
      await expect(lista.getByRole('option', { name: 'Jefe de área', exact: true })).toHaveCount(0);
      await expect(lista.getByRole('option', { name: 'Gerente', exact: true })).toHaveCount(0);
      await page.keyboard.press('Escape');
    } finally {
      await marcar(false);
    }
  });

  test('en Locales a cargo se eligen todos de una vez y se quitan todos (ADR 122)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/usuarios/invitar');
    await elegirEnDesplegable(page, 'Rol', 'Encargado de local');
    await page.getByRole('button', { name: /^Locales a cargo/ }).click();
    const total = await page.getByRole('listbox').getByRole('option').count();
    expect(total).toBeGreaterThan(1);
    await page.getByRole('button', { name: 'Seleccionar todos' }).click();
    await expect(page.getByRole('listbox').getByRole('option', { selected: true })).toHaveCount(total);
    await page.getByRole('button', { name: 'Quitar todos' }).click();
    await expect(page.getByRole('listbox').getByRole('option', { selected: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Seleccionar todos' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: /^Locales a cargo/ })).toContainText(`Todos (${total})`);
    // ADR 126: con muchas elegidas no se llena la pantalla de etiquetas: las primeras y "+N más".
    if (total > 5) {
      await expect(elegidasEn(page).getByRole('button', { name: /^Quitar / })).toHaveCount(4);
      await elegidasEn(page).getByRole('button', { name: `+${total - 4} más` }).click();
      await expect(elegidasEn(page).getByRole('button', { name: /^Quitar / })).toHaveCount(total);
      const alto = (await elegidasEn(page).boundingBox())!.height;
      expect(alto).toBeLessThanOrEqual(200);
      await page.getByRole('button', { name: 'Ver menos' }).click();
      await expect(elegidasEn(page).getByRole('button', { name: /^Quitar / })).toHaveCount(4);
    } else {
      await expect(elegidasEn(page).getByRole('button', { name: /^Quitar / })).toHaveCount(total);
    }
  });

  test('el mail se cambia en el legajo y se elimina a la persona para siempre (ADR 139)', async ({ page }) => {
    const sufijo = String(Date.now() % 100000);
    const nombre = `Elena${sufijo}`;
    // Se crea una persona solo para esta prueba (no se tocan los usuarios demo).
    await ingresar(page);
    await page.goto('/admin/usuarios/invitar');
    await page.getByLabel('Con contraseña').check();
    await page.getByLabel('Nombre', { exact: true }).fill(nombre);
    await page.getByLabel(/^Apellido/).fill('Baja');
    await elegirEnDesplegable(page, 'Rol', 'Técnico');
    await page.locator('input[name="contrasena"]').fill('clave-segura-1');
    await page.locator('input[name="repetir"]').fill('clave-segura-1');
    await page.getByRole('button', { name: 'Crear usuario' }).click();
    await expect(page.getByRole('heading', { name: 'Usuario creado' })).toBeVisible();
    const usuario = (await page.locator('[data-prueba="usuario-creado"]').textContent())!.trim();
    const editar = page.getByRole('link', { name: `Editar ${nombre} Baja`, exact: true });

    // El mail se cambia en el legajo (ADR 139): no puede repetir el de otra cuenta.
    await page.goto('/admin/personal');
    await editar.click();
    const legajo = page.getByRole('region', { name: 'Legajo' });
    await expect(legajo.getByLabel('Email', { exact: true })).toHaveValue('');
    await expect(legajo.getByText('Vacío: queda sin mail y entra con su usuario.')).toBeVisible();
    await legajo.getByLabel('Email', { exact: true }).fill('admin@demo.gior');
    await legajo.getByRole('button', { name: 'Guardar legajo' }).click();
    await expect(legajo.getByText('Ya hay otra cuenta con ese mail.').first()).toBeVisible();
    await legajo.getByLabel('Email', { exact: true }).fill(`Elena.${sufijo}@demo.gior`);
    await legajo.getByRole('button', { name: 'Guardar legajo' }).click();
    await expect(page.getByText('Listo. Se guardó el legajo.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Legajo' }).getByLabel('Email', { exact: true })).toHaveValue(`elena.${sufijo}@demo.gior`);
    // Entra con el mail nuevo y ella misma lo cambia en Mi legajo.
    await ingresar(page, `elena.${sufijo}@demo.gior`, 'clave-segura-1', { tecnicoWeb: true });
    await page.goto('/admin/mi-legajo');
    await expect(page.getByText('Vacío: entrás solo con tu nombre de usuario.')).toBeVisible();
    await page.getByLabel('Email', { exact: true }).fill(`elena.otra${sufijo}@demo.gior`);
    await page.getByRole('button', { name: 'Guardar legajo' }).click();
    await expect(page.getByText('Listo. Se guardó el legajo.')).toBeVisible();
    await ingresar(page, `elena.otra${sufijo}@demo.gior`, 'clave-segura-1', { tecnicoWeb: true });

    // Eliminar para siempre: pide confirmación, sale de la empresa (tampoco en Bajas) y ya no puede entrar.
    await ingresar(page);
    await page.goto('/admin/personal');
    await editar.click();
    await page.getByRole('button', { name: 'Eliminar para siempre' }).click();
    const ventana = page.getByRole('dialog', { name: `¿Eliminar a ${nombre} Baja?` });
    await expect(ventana).toContainText('Su historial (OT, firmas) queda.');
    await ventana.getByRole('button', { name: 'Eliminar', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/personal\?eliminado=1$/);
    await expect(page.getByText('Listo. Se eliminó a la persona de la empresa.')).toBeVisible();
    await expect(editar).toHaveCount(0);
    await page.goto('/admin/personal?baja=1');
    await expect(editar).toHaveCount(0);
    await page.context().clearCookies();
    await page.goto('/ingresar');
    await page.locator('input[name="email"]').fill(usuario);
    await page.locator('input[name="contrasena"]').fill('clave-segura-1');
    await page.locator('button[type="submit"]').click();
    await expect(page.getByText('Usuario o contraseña incorrectos. Revisalos y probá de nuevo.')).toBeVisible();
  });

  test('no se elimina a quien tiene trabajo pendiente ni a uno mismo (ADR 139)', async ({ page }) => {
    await ingresar(page);
    // El técnico demo tiene OT abiertas y herramientas a cargo: la base no deja y dice qué falta.
    await page.goto('/admin/usuarios/m-usr-tec');
    await page.getByRole('button', { name: 'Eliminar para siempre' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Eliminar', exact: true }).click();
    await expect(page.getByRole('dialog').getByText(/^Tiene \d+ (OT abiertas|herramientas a cargo)/)).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
    // En la propia ficha no aparece Eliminar para siempre.
    await page.goto('/admin/personal');
    await page.getByRole('link', { name: 'Ana Administradora', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Eliminar para siempre' })).toHaveCount(0);
  });
});
