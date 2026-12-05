import { expect, test } from '@playwright/test';
import { ingresar, irAlMenu } from './ayudas';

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
    await page.getByLabel(/^Local/).selectOption({ label: 'Caballito' });
    await page.getByLabel(/^Equipo/).selectOption({ label: 'Plancha bifera' });
    await page.getByLabel(/^Enlace al archivo/).fill('http://inseguro.test/garantia.pdf');
    await page.getByLabel(/^Fecha de emisión/).fill('2027-02-01');
    await page.getByLabel(/^Vence/).fill('2027-01-01');
    await page.getByRole('button', { name: 'Cargar documento' }).click();
    await expect(page.getByText('El enlace tiene que empezar con https://')).toBeVisible();
    await expect(page.getByText('Tiene que vencer después de la fecha de emisión.')).toBeVisible();

    await page.getByLabel(/^Enlace al archivo/).fill('https://example.com/garantia.pdf');
    await page.getByLabel(/^Vence/).fill('2029-02-01');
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
    await page.getByLabel(/^Vence/).fill('2030-06-30');
    await page.getByRole('button', { name: 'Guardar documento' }).click();
    await expect(page.getByText('Se guardaron los cambios del documento.')).toBeVisible();
    await expect(page.getByText('Vigente', { exact: true })).toBeVisible();
    await page.goto('/admin/documentos');
    await expect(page.getByText(/documentos? vencidos?\./)).toHaveCount(0);
  });
});
