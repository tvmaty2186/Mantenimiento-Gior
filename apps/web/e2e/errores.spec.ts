import { expect, test } from '@playwright/test';
import { ingresar, elegirOpcion } from './ayudas';

test.describe('Errores del sistema y actualizaciones (ADR 064)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('un error del navegador llega a la lista y el superadministrador lo marca con su issue', async ({ page }) => {
    const unico = `Falla de prueba ${Date.now()}`;
    const r = await page.request.post('/api/errores', {
      data: { mensaje: unico, pila: `Error: ${unico}\n    at Prueba (prueba.tsx:1:1)`, ruta: '/admin/ordenes' },
    });
    expect(r.status()).toBe(204);

    await ingresar(page);
    await page.goto('/admin/errores');
    await expect(page.getByRole('heading', { name: 'Errores del sistema' })).toBeVisible();
    await page.getByRole('link', { name: unico }).click();
    await expect(page.getByRole('heading', { name: unico })).toBeVisible();
    await expect(page.getByText('Nuevo', { exact: true }).first()).toBeVisible();

    await elegirOpcion(page.getByLabel('Estado'), 'revisando');
    await page.getByLabel(/^Issue/).fill('#45');
    await page.getByLabel(/^Nota/).fill('Lo mira Claude.');
    await page.getByRole('button', { name: 'Guardar estado' }).click();
    await expect(page.getByText('Guardamos el estado del error.')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('link', { name: 'Ver en GitHub' })).toHaveAttribute('href', /mantenimiento-gior\/issues\/45$/);
    await page.getByText('Detalle técnico').first().click();
    await expect(page.getByText('at Prueba (prueba.tsx:1:1)')).toBeVisible();
  });

  test('solo el superadministrador ve los errores', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    const r = await page.goto('/admin/errores');
    expect(r?.status()).toBe(404);
  });

  test('al pie: versión y "Buscar actualizaciones"', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    const pie = page.getByRole('contentinfo');
    await expect(pie.getByText(/Versión del sistema:/)).toBeVisible();
    await pie.getByRole('button', { name: 'Buscar actualizaciones' }).click();
    await expect(pie.getByText('Ya tenés la última versión.')).toBeVisible();
    const v = await (await page.request.get('/api/version')).json();
    expect(typeof v.version).toBe('string');
  });

  test('si se publica una versión nueva mientras se carga algo, avisa y no se pierde lo escrito (ADR 168)', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/proveedores');
    // Como responde el servidor cuando la pantalla es de una versión anterior.
    await page.route('**/admin/proveedores', (r) =>
      r.request().method() === 'POST' ? r.fulfill({ status: 404, headers: { 'x-nextjs-action-not-found': '1' }, body: 'Server action not found.' }) : r.continue(),
    );
    await page.getByRole('button', { name: 'Agregar proveedor' }).click();
    const ventana = page.getByRole('dialog');
    await ventana.getByLabel('Nombre').fill('Destapaciones Prueba');
    await ventana.getByLabel(/^Teléfono/).fill('11 5555-0999');
    await ventana.getByRole('button', { name: /^Guardar|^Agregar/ }).last().click();
    await expect(page.getByText('No se guardó: hay una versión nueva. Copiá lo escrito y actualizá.')).toBeVisible();
    await expect(ventana.getByLabel('Nombre')).toHaveValue('Destapaciones Prueba');
    await expect(page.getByRole('button', { name: 'Actualizar ahora', includeHidden: true })).toHaveCount(1);
  });
});
