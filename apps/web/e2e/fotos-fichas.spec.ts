import { expect, test, type Page } from '@playwright/test';
import { elegirEnDesplegable, ingresar } from './ayudas';

const FOTO = {
  name: 'foto.png', mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64'),
};
const seccion = (page: Page) => page.getByRole('region', { name: 'Foto', exact: true });
/** La imagen se ve de verdad (no un cuadro roto). */
const cargada = (page: Page, nombre: string) =>
  expect.poll(() => seccion(page).getByRole('img', { name: nombre }).evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);

/** Foto opcional de artículos y herramientas (ADR 163). */
test.describe('Foto de artículos y herramientas', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('un artículo se crea con foto, y también sin foto', async ({ page }) => {
    await ingresar(page);
    const codigo = `FOT-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    await page.goto('/admin/stock/articulos/nuevo');
    await page.getByLabel('Código').fill(codigo);
    await page.getByLabel('Nombre').fill(`Llave ${codigo}`);
    await page.getByLabel(/^Foto/).setInputFiles({ name: 'notas.txt', mimeType: 'text/plain', buffer: Buffer.from('hola') });
    await expect(page.getByText('Tiene que ser una foto (JPG, PNG o Webp).')).toBeVisible();
    await page.getByLabel(/^Foto/).setInputFiles(FOTO);
    await expect(page.getByRole('img', { name: 'Foto' })).toBeVisible();
    await page.getByRole('button', { name: 'Crear artículo' }).click();
    await expect(page.getByRole('heading', { level: 1, name: `Llave ${codigo}` })).toBeVisible();
    await cargada(page, `Llave ${codigo}`);

    await page.goto('/admin/stock/articulos/nuevo');
    await page.getByLabel('Código').fill(`${codigo}-B`);
    await page.getByLabel('Nombre').fill(`Sin foto ${codigo}`);
    await page.getByRole('button', { name: 'Crear artículo' }).click();
    await expect(page.getByRole('heading', { level: 1, name: `Sin foto ${codigo}` })).toBeVisible();
    // Se agrega después, y se quita.
    await seccion(page).getByLabel('Foto nueva').setInputFiles(FOTO);
    await expect(page.getByText('Listo, la foto quedó guardada.')).toBeVisible();
    await cargada(page, `Sin foto ${codigo}`);
    await seccion(page).getByRole('button', { name: 'Quitar foto' }).click();
    await seccion(page).getByRole('button', { name: 'Quitar', exact: true }).click();
    await expect(page.getByText('Listo, se quitó la foto.')).toBeVisible();
    await expect(seccion(page).getByRole('img')).toHaveCount(0);
  });

  test('la herramienta muestra la última foto de la auditoría; otra cargada la reemplaza', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/herramientas/her-mano');
    await expect(seccion(page).getByText(/^De la auditoría del /)).toBeVisible();
    await cargada(page, 'Juego de manómetros');
    await seccion(page).getByLabel('Foto nueva').setInputFiles(FOTO);
    await expect(page.getByText('Listo, la foto quedó guardada.')).toBeVisible();
    await expect(seccion(page).getByText(/^Cargada el /)).toBeVisible();
    // Al quitarla vuelve la de la auditoría.
    await seccion(page).getByRole('button', { name: 'Quitar foto' }).click();
    await seccion(page).getByRole('button', { name: 'Quitar', exact: true }).click();
    await expect(seccion(page).getByText(/^De la auditoría del /)).toBeVisible();
  });

  test('el técnico ve la foto al pedir y en su herramienta, y no la puede cambiar', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/herramientas/her-mano');
    await cargada(page, 'Juego de manómetros');
    await expect(seccion(page).getByRole('button')).toHaveCount(0);
    await page.goto('/admin/solicitudes/nueva');
    await elegirEnDesplegable(page, /^Artículo 1/, 'GUA-NIT · Guantes de nitrilo');
    await expect(page.locator('li img[src$="foto-art-guantes"]').first()).toBeVisible();
    expect((await page.request.get('/admin/archivos/foto-art-guantes')).status()).toBe(200);
  });
});
