import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** PNG de 1 × 1 px (una foto mínima válida). */
const FOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

/** Fotos y archivos en tickets y órdenes de trabajo (ADR 043). */
test.describe('Fotos y archivos en tickets y OTs', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el encargado ve la foto de su ticket y sube otra', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/tickets/tk-1');
    const seccion = page.getByRole('region', { name: 'Fotos y archivos' });
    await expect(seccion.getByRole('img', { name: 'bacha-cocina.png' })).toBeVisible();
    await seccion.getByRole('button', { name: 'Subir foto o archivo' }).click();
    await expect(seccion.getByText('Elegí un archivo.')).toBeVisible();
    const nombre = `piso-${Math.random().toString(36).slice(2, 7)}.png`;
    await seccion.getByLabel('Foto o archivo').setInputFiles({ name: nombre, mimeType: 'image/png', buffer: FOTO });
    await seccion.getByRole('button', { name: 'Subir foto o archivo' }).click();
    await expect(page.getByText('Archivo subido.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Fotos y archivos' }).getByRole('img', { name: nombre })).toBeVisible();
  });

  test('el técnico ve la foto y el PDF de su OT, y no puede subir cualquier tipo', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/ordenes/ot-2');
    const seccion = page.getByRole('region', { name: 'Fotos y archivos' });
    await expect(seccion.getByRole('img', { name: 'termotanque.png' })).toBeVisible();
    await expect(seccion.getByText('presupuesto-valvula.pdf')).toBeVisible();
    await expect(seccion.getByRole('link', { name: 'Ver presupuesto-valvula.pdf' })).toBeVisible();
    await seccion.getByLabel('Foto o archivo').setInputFiles({ name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') });
    await seccion.getByRole('button', { name: 'Subir foto o archivo' }).click();
    await expect(seccion.getByText('Ese tipo no se puede subir. Usá PDF, foto, Word o Excel.')).toBeVisible();
  });

  test('sin fotos se ve el aviso y el archivo de otro local no se abre', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tickets/tk-3');
    await expect(page.getByRole('region', { name: 'Fotos y archivos' }).getByText('Todavía no hay fotos ni archivos.')).toBeVisible();
    await page.context().clearCookies();
    await ingresar(page, 'encargado@demo.gior');
    // La OT de Belgrano no es de su local: su foto no se sirve.
    const r = await page.request.get('/admin/archivos/foto-ot2-termo');
    expect(r.status()).toBe(404);
  });
});

/** Informe de la OT para imprimir o guardar como PDF (ADR 045). */
test.describe('Informe de trabajo', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('desde la OT se abre el informe con respuestas, fotos e historial', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes/ot-3');
    await page.getByRole('link', { name: 'Informe en PDF' }).click();
    await expect(page.getByRole('heading', { name: 'Informe de trabajo', level: 1 })).toBeVisible();
    await expect(page.getByText('Emitido el')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Imprimir' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Historial' })).toBeVisible();
    await page.goto('/admin/ordenes/ot-2/informe');
    const fotos = page.getByRole('region', { name: 'Fotos y archivos' });
    await expect(fotos.getByRole('img', { name: 'termotanque.png' })).toBeVisible();
    await expect(fotos.getByText('presupuesto-valvula.pdf')).toBeVisible();
  });

  test('el encargado no ve el informe de una OT de otro local', async ({ page }) => {
    // El panel lo devuelve a su portal (ADR 134).
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/ordenes/ot-2/informe');
    await expect(page).toHaveURL(/\/local$/);
  });
});
