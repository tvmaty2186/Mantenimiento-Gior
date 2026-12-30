import { expect, test } from '@playwright/test';
import { abrirMenuUsuario, ingresar, elegirOpcion } from './ayudas';

test('contraseña incorrecta muestra un mensaje claro', async ({ page }) => {
  await page.goto('/ingresar');
  await page.locator('input[name="email"]').fill('admin@demo.gior');
  await page.locator('input[name="contrasena"]').fill('equivocada');
  await page.locator('button[type="submit"]').click();
  await expect(page.getByText('Usuario o contraseña incorrectos')).toBeVisible();
});

test('entra con el nombre de usuario o con el mail (ADR 093)', async ({ page }) => {
  await page.goto('/ingresar');
  await expect(page.getByLabel('Usuario o mail')).toBeVisible();
  await page.getByLabel('Usuario o mail').fill('eencargada');
  await page.locator('input[name="contrasena"]').fill('demo1234');
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/local$/);
  await abrirMenuUsuario(page);
  await page.getByRole('button', { name: 'Salir' }).click();
  await page.goto('/ingresar');
  await page.getByLabel('Usuario o mail').fill('encargado@demo.gior');
  await page.locator('input[name="contrasena"]').fill('demo1234');
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/local$/);
});

test('el técnico solo entra a la app: el sistema y el portal lo mandan a "Entrá desde la app" (ADR 136)', async ({ page }) => {
  await ingresar(page, 'tecnico@demo.gior', 'demo1234', { sinCookieTecnico: true });
  await expect(page).toHaveURL(/\/solo-app$/);
  await expect(page.getByRole('heading', { name: 'Entrá desde la app', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Bajar la app' })).toHaveAttribute('href', '/app');
  for (const ruta of ['/admin', '/admin/ordenes', '/local', '/local/nuevo']) {
    await page.goto(ruta);
    await expect(page).toHaveURL(/\/solo-app$/);
  }
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page).toHaveURL(/\/ingresar/);
  // El coordinador y el supervisor regional siguen entrando al panel.
  await ingresar(page, 'supervisor@demo.gior');
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto('/solo-app');
  await expect(page).toHaveURL(/\/admin$/);
});

test('el botón del ojo muestra y oculta la contraseña', async ({ page }) => {
  await page.goto('/ingresar');
  const campo = page.locator('input[name="contrasena"]');
  await campo.fill('secreta123');
  await expect(campo).toHaveAttribute('type', 'password');

  await page.getByRole('button', { name: 'Mostrar contraseña' }).click();
  await expect(campo).toHaveAttribute('type', 'text');
  await expect(campo).toHaveValue('secreta123');

  await page.getByRole('button', { name: 'Ocultar contraseña' }).click();
  await expect(campo).toHaveAttribute('type', 'password');
});

test('sin sesión, el panel manda a ingresar', async ({ page }) => {
  await page.goto('/admin/roles');
  await expect(page).toHaveURL(/\/ingresar/);
  // También la raíz y el portal del local (el 16/12 la raíz daba error 500 sin sesión).
  for (const ruta of ['/', '/admin', '/local']) {
    const r = await page.goto(ruta);
    expect(r?.status()).toBe(200);
    await expect(page).toHaveURL(/\/ingresar/);
  }
});

test('el técnico no ve Roles y permisos', async ({ page }) => {
  await ingresar(page, 'tecnico@demo.gior');
  await expect(page.getByRole('link', { name: 'Roles y permisos' })).toHaveCount(0);
  const respuesta = await page.goto('/admin/roles');
  expect(respuesta?.status()).toBe(404);
});

test('cambiar un permiso, guardar y verlo después de recargar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ingresar(page);
  await page.goto('/admin/roles');
  const celda = page.getByLabel('Crear locales para Técnico');
  const original = (await celda.getAttribute('data-valor')) ?? '';
  const nuevo = original === 'empresa' ? '' : 'empresa';

  // Recién cargada, la tabla (es grande) puede no estar lista todavía y perder el cambio: se repite hasta que lo toma.
  const elegir = (antes: string, valor: string) =>
    expect(async () => {
      await elegirOpcion(celda, antes);
      await elegirOpcion(celda, valor);
      await expect(page.getByText('Tenés cambios sin guardar.')).toBeVisible({ timeout: 1000 });
    }).toPass();
  await elegir(original, nuevo);
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Los cambios se guardaron.')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Crear locales para Técnico')).toHaveAttribute('data-valor', nuevo);

  // Dejar todo como estaba.
  await elegir(nuevo, original);
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Los cambios se guardaron.')).toBeVisible();
});

test('el ancho de columna queda guardado en las preferencias', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ingresar(page);
  await page.goto('/admin/roles');
  const separador = page.getByRole('separator', { name: 'Ancho de Módulo' });
  const encabezado = page.getByRole('columnheader', { name: /Módulo/ });
  const antes = (await encabezado.boundingBox())!.width;

  await separador.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(800); // las preferencias se guardan con demora de 400 ms
  const despues = (await encabezado.boundingBox())!.width;
  expect(despues).toBeGreaterThan(antes);

  await page.reload();
  const recargado = (await page.getByRole('columnheader', { name: /Módulo/ }).boundingBox())!.width;
  expect(Math.abs(recargado - despues)).toBeLessThan(2);

  await page.getByRole('button', { name: 'Restablecer vista' }).click();
  await page.waitForTimeout(800);
});
