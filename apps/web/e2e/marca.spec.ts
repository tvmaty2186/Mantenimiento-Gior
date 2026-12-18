import { expect, test } from '@playwright/test';
import { ingresar, irAlMenu } from './ayudas';

// PNG de 1×1 (transparente).
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

test.describe('Marca del sistema', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el superadministrador cambia nombre y logo, y se ve en todos lados', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/marca');
    await expect(page.getByRole('heading', { name: 'Marca del sistema' })).toBeVisible();
    await expect(page.getByText('Sin logo')).toBeVisible();

    // Un archivo que no es imagen: no se acepta.
    await page.getByLabel(/^Logo nuevo/).setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('%PDF-1.4') });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('El logo tiene que ser una imagen PNG, JPG o Webp.')).toBeVisible();

    await page.getByLabel('Nombre del sistema').fill('Servicios Norte');
    await page.getByLabel(/^Logo nuevo/).setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Se guardó la marca.')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Logo: Servicios Norte' })).toBeVisible();
    const barra = page.getByRole('banner');
    await expect(barra.getByRole('link', { name: 'Servicios Norte' })).toBeVisible();
    await expect(barra.locator('img[src^="/marca/logo?clave=sistema"]')).toHaveCount(1);
    await expect(page).toHaveTitle('Marca · Servicios Norte');

    // También antes de ingresar.
    await page.context().clearCookies();
    await page.goto('/ingresar');
    await expect(page.getByText('Servicios Norte')).toBeVisible();
    const logo = await page.request.get('/marca/logo?clave=sistema');
    expect(logo.headers()['content-type']).toBe('image/png');

    // Volver a como estaba.
    await ingresar(page);
    await page.goto('/admin/marca');
    await page.getByLabel('Nombre del sistema').fill('Mantenimiento Gior');
    await page.getByLabel('Quitar el logo').check();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Sin logo')).toBeVisible();
    await expect(page).toHaveTitle('Marca · Mantenimiento Gior');
  });

  test('nadie más entra a la marca', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    const r = await page.goto('/admin/marca');
    expect(r?.status()).toBe(404);
  });
  test('logo de la empresa e imagen del local', async ({ page }) => {
    await ingresar(page);
    // La empresa demo ya tiene logo: se ve en la barra.
    await page.goto('/admin/empresas/emp-demo-1');
    const logo = page.getByRole('region', { name: 'Logo de la empresa' });
    await expect(logo.getByRole('img', { name: 'Logo de la empresa: Gastronomía Demo S.A.' })).toBeVisible();
    await expect(page.getByRole('banner').locator('img[src*="empresa%3Aemp-demo-1"]')).toHaveCount(1);
    // Guardar sin elegir nada: avisa.
    await logo.getByRole('button', { name: 'Guardar imagen' }).click();
    await expect(logo.getByText('Elegí una imagen o tildá Quitar la imagen.')).toBeVisible();

    // Imagen del local: Caballito no tiene; se sube una y después se quita.
    await page.goto('/admin/locales/loc-caballito');
    const imagen = page.getByRole('region', { name: 'Imagen del local' });
    await expect(imagen.getByText('Sin imagen')).toBeVisible();
    await imagen.getByLabel(/^Imagen nueva/).setInputFiles({ name: 'frente.png', mimeType: 'image/png', buffer: PNG });
    await imagen.getByRole('button', { name: 'Guardar imagen' }).click();
    await expect(page.getByText('Se guardó la imagen.')).toBeVisible();
    await expect(imagen.getByRole('img', { name: 'Imagen del local: Caballito' })).toBeVisible();
    await imagen.getByLabel('Quitar la imagen').check();
    await imagen.getByRole('button', { name: 'Guardar imagen' }).click();
    await expect(imagen.getByText('Sin imagen')).toBeVisible();
  });

  test('el administrador cambia el logo desde Mi empresa', async ({ page }) => {
    await ingresar(page);
    await irAlMenu(page, 'Configuración', 'Mi empresa');
    await expect(page.getByRole('heading', { name: 'Mi empresa · Gastronomía Demo S.A.', level: 1 })).toBeVisible();
    const logo = page.getByRole('region', { name: 'Logo de la empresa' });
    await logo.getByLabel(/^Imagen nueva/).setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: PNG });
    await logo.getByRole('button', { name: 'Guardar imagen' }).click();
    await expect(page.getByText('Se guardó la imagen.')).toBeVisible();
    await expect(page.getByRole('banner').locator('img[src*="empresa%3Aemp-demo-1"]')).toHaveCount(1);
    await page.context().clearCookies();
    await ingresar(page, 'coordinador@demo.gior');
    const r = await page.goto('/admin/mi-empresa');
    expect(r?.status()).toBe(404);
  });

  test('el encargado ve la imagen de su local pero no la cambia', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/locales/loc-palermo');
    const imagen = page.getByRole('region', { name: 'Imagen del local' });
    await expect(imagen.getByRole('img', { name: 'Imagen del local: Palermo' })).toBeVisible();
    await expect(imagen.getByRole('button', { name: 'Guardar imagen' })).toHaveCount(0);
  });

  test('logo de cada marca de locales y en la lista de locales (ADR 113)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/locales');
    await page.getByRole('link', { name: 'Marcas' }).click();
    await expect(page.getByRole('heading', { name: 'Marcas', level: 1 })).toBeVisible();
    const marca = page.getByRole('region', { name: 'Parrilla Sur' });
    await expect(marca.getByText(/^\d+ locales · Sin logo$/)).toBeVisible();
    await marca.getByLabel(/^Imagen nueva/).setInputFiles({ name: 'parrilla.png', mimeType: 'image/png', buffer: PNG });
    await marca.getByRole('button', { name: 'Guardar imagen' }).click();
    await expect(page.getByText('Se guardó la imagen.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Parrilla Sur' }).getByRole('img', { name: 'Logo de Parrilla Sur' })).toBeVisible();
    // En la lista de locales, el logo al lado de la marca (en todos sus locales; Importar puede haber sumado más).
    await page.goto('/admin/locales');
    await expect(page.getByRole('img', { name: 'Logo de Parrilla Sur' }).first()).toBeVisible();
    expect(await page.getByRole('img', { name: 'Logo de Parrilla Sur' }).count()).toBeGreaterThanOrEqual(2);
    // Quien no edita locales ve las marcas pero no puede cambiar el logo.
    await page.context().clearCookies();
    await ingresar(page, 'tecnico@demo.gior');
    const r = await page.goto('/admin/locales/marcas');
    if (r?.status() === 200) await expect(page.getByRole('button', { name: 'Guardar imagen' })).toHaveCount(0);
  });
});
