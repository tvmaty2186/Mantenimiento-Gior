import { expect, test } from '@playwright/test';
import { elegirEnDesplegable, ingresar, irAlMenu } from './ayudas';

test.describe('Documentos', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el encargado ve solo los documentos de su local y no carga', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/documentos');
    const tabla = page.getByRole('table');
    await expect(tabla.getByRole('link', { name: 'Habilitación municipal' })).toBeVisible();
    await expect(tabla.getByText('Por vencer')).toBeVisible();
    await expect(tabla.getByRole('link', { name: 'Seguro de responsabilidad civil' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Nuevo documento' })).toHaveCount(0);
    await tabla.getByRole('link', { name: 'Habilitación municipal' }).click();
    await expect(page.getByText('HAB-2231/22')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Guardar documento' })).toHaveCount(0);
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
    await page.getByLabel('Categoría').selectOption({ label: 'Garantía' });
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
