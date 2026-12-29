import { expect, test } from '@playwright/test';
import { elegirEnDesplegable, ingresar, irAlMenu, elegirOpcion } from './ayudas';

test.describe('Documentos', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el encargado no entra a Documentos del panel: vuelve a su portal (ADR 134)', async ({ page }) => {
    // Qué documentos ve cada local lo sigue cuidando la base (pgTAP de documentos).
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/documentos');
    await expect(page).toHaveURL(/\/local$/);
    await page.goto('/admin/documentos/doc-hab-palermo');
    await expect(page).toHaveURL(/\/local$/);
  });

  test('el técnico no ve documentos', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    const respuesta = await page.goto('/admin/documentos');
    expect(respuesta?.status()).toBe(404);
  });

  test('cargar un documento de un equipo con enlace', async ({ page }) => {
    await ingresar(page);
    await irAlMenu(page, 'Activos', 'Documentos');
    await page.getByRole('link', { name: 'Nuevo documento' }).click();
    await expect(page.getByRole('heading', { name: 'Nuevo documento' })).toBeVisible();
    await page.getByLabel('Nombre').fill('Garantía de la plancha');
    await elegirOpcion(page.getByLabel('Categoría'), { label: 'Garantía' });
    await elegirEnDesplegable(page, /^Local/, 'Caballito');
    await elegirEnDesplegable(page, /^Equipo/, 'Plancha bifera');
    await page.getByLabel(/^Enlace al archivo/).fill('http://inseguro.test/garantia.pdf');
    await page.getByLabel(/^Fecha de emisión/).fill('01/02/2027');
    await page.getByLabel(/^Vence/).fill('01/01/2027');
    await page.getByRole('button', { name: 'Cargar documento' }).click();
    await expect(page.getByText('El enlace tiene que empezar con https://')).toBeVisible();
    await expect(page.getByText('Tiene que vencer después de la fecha de emisión.')).toBeVisible();

    await page.getByLabel(/^Enlace al archivo/).fill('https://example.com/garantia.pdf');
    await page.getByLabel(/^Vence/).fill('01/02/2029');
    await page.getByRole('button', { name: 'Cargar documento' }).click();
    await expect(page.getByText('Se cargó el documento.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Garantía de la plancha' })).toBeVisible();
    await expect(page.getByText('Plancha bifera · Caballito')).toBeVisible();
    await expect(page.getByText('Vigente', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Abrir archivo' })).toHaveAttribute('href', 'https://example.com/garantia.pdf');
  });

  test('papeles de un vehículo: se cargan desde su ficha y quedan en Documentos (ADR 174)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/vehiculos/veh-2');
    await page.getByRole('link', { name: 'Documentación (0)' }).click();
    await expect(page.getByText('Todavía no tiene documentos cargados.')).toBeVisible();
    await page.getByRole('link', { name: 'Nuevo documento' }).click();
    await expect(page.getByLabel(/^Local/)).toHaveCount(0);
    await elegirOpcion(page.getByLabel('Categoría'), { label: 'Cédula azul' });
    await page.getByLabel(/^Vence/).fill('01/02/2020');
    await page.getByRole('button', { name: 'Cargar documento' }).click();
    // Sin nombre, se llama como la categoría.
    await expect(page.getByRole('heading', { name: 'Cédula azul', level: 1 })).toBeVisible();
    await expect(page.getByText(/subí el frente y el dorso/)).toBeVisible();
    await page.goto('/admin/vehiculos/veh-2?ver=documentos');
    await expect(page.getByRole('listitem', { name: 'Cédula azul' })).toContainText('Vencido');
    await page.goto('/admin/documentos');
    await expect(page.getByRole('row', { name: /Cédula azul/ })).toContainText('Partner 2');
    // Que no quede vencido para las otras pruebas.
    await page.getByRole('link', { name: 'Cédula azul' }).click();
    await page.getByLabel(/^Vence/).fill('01/02/2031');
    await page.getByRole('button', { name: 'Guardar documento' }).click();
    await expect(page.getByText('Se guardaron los cambios del documento.')).toBeVisible();
    // Si se saca el vehículo, vuelve a poder ser de un local.
    await page.goto('/admin/documentos/nuevo?vehiculo=veh-1');
    await page.getByRole('button', { name: /^Quitar/ }).first().click();
    await expect(page.getByLabel(/^Local/).first()).toBeVisible();
  });

  test('renovar un documento vencido', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tablero');
    const aRenovar = page.getByRole('region', { name: 'Documentos a renovar' });
    await expect(aRenovar.getByText('Vencido', { exact: true })).toBeVisible();
    await aRenovar.getByRole('link', { name: 'Certificado de fumigación' }).click();
    await expect(page.getByText(/^Venció hace 3 días/)).toBeVisible();
    await page.getByLabel(/^Vence/).fill('30/06/2030');
    await page.getByRole('button', { name: 'Guardar documento' }).click();
    await expect(page.getByText('Se guardaron los cambios del documento.')).toBeVisible();
    await expect(page.getByText('Vigente', { exact: true })).toBeVisible();
    await page.goto('/admin/documentos');
    await expect(page.getByText(/documentos? vencidos?\./)).toHaveCount(0);
  });
  test('subir archivos: versión nueva, tipo real y permisos', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/documentos/doc-hab-palermo');
    const archivos = page.getByRole('region', { name: 'Archivos' });
    await expect(archivos.getByText('habilitacion-2026.pdf')).toBeVisible();
    await expect(archivos.getByText('Actual')).toHaveCount(1);
    // El archivo se abre desde el panel.
    // Se lee la dirección del enlace: la de la pestaña nueva puede ser todavía about:blank al abrirse.
    const abrir = page.getByRole('link', { name: 'Abrir archivo' }).first();
    await expect(abrir).toHaveAttribute('target', '_blank');
    const href = await abrir.getAttribute('href');
    expect(href).toMatch(/^\/admin\/archivos\//);
    const resp = await page.request.get(href!);
    expect(resp.status()).toBe(200);
    expect(resp.headers()['content-type']).toBe('application/pdf');

    await page.goto('/admin/documentos/doc-matafuegos-recoleta');
    await expect(archivos.getByText('Todavía no hay archivos subidos.')).toBeVisible();
    // Un archivo que dice ser PDF pero no lo es: no se sube.
    await archivos.getByLabel('Archivo nuevo').setInputFiles({ name: 'truco.pdf', mimeType: 'application/pdf', buffer: Buffer.from('<html>hola</html>') });
    await archivos.getByRole('button', { name: 'Subir archivo' }).click();
    await expect(archivos.getByText('Ese tipo no se puede subir. Usá PDF, foto, Word o Excel.')).toBeVisible();
    // Más de 4 MB: avisa antes de enviar.
    await archivos.getByLabel('Archivo nuevo').setInputFiles({ name: 'grande.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(4 * 1024 * 1024 + 1, 37) });
    await archivos.getByRole('button', { name: 'Subir archivo' }).click();
    await expect(archivos.getByText(/pesa más de 4 MB/)).toBeVisible();
    // Una foto JPG de verdad.
    await archivos.getByLabel('Archivo nuevo').setInputFiles({ name: 'carga-matafuegos.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70]) });
    await archivos.getByRole('button', { name: 'Subir archivo' }).click();
    await expect(page.getByText('Archivo subido.')).toBeVisible();
    await expect(archivos.getByText('carga-matafuegos.jpg')).toBeVisible();
    await expect(archivos.getByText('Subido por: Ana Administradora')).toBeVisible();

    // El técnico no puede abrir archivos de documentos.
    await page.context().clearCookies();
    await ingresar(page, 'tecnico@demo.gior');
    const r = await page.request.get('/admin/archivos/arch-seguro');
    expect(r.status()).toBe(404);
  });
});
