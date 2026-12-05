import { expect, test } from '@playwright/test';
import { ingresar, irAlMenu } from './ayudas';

test.describe('Stock', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('ver alertas, mover y ajustar stock', async ({ page }) => {
    await ingresar(page);
    await irAlMenu(page, 'Activos', 'Stock');
    await expect(page.getByRole('heading', { name: 'Stock', level: 1 })).toBeVisible();
    await expect(page.getByText('Hay 1 artículo sin stock.')).toBeVisible();
    await expect(page.getByText('Hay 1 artículo bajo el mínimo.')).toBeVisible();
    const tabla = page.getByRole('table');
    await expect(tabla.getByRole('row', { name: /Filtro de campana/ }).getByText('Bajo el mínimo')).toBeVisible();

    // Ingreso de térmicas: deja de estar sin stock.
    await page.getByRole('link', { name: 'Registrar movimiento' }).click();
    await page.getByLabel('Tipo de movimiento').selectOption({ label: 'Ingreso (entra al depósito)' });
    await page.getByLabel('Artículo').selectOption({ label: 'Térmica 16 A (TER-16)' });
    await page.getByLabel('Depósito', { exact: true }).selectOption({ label: 'Pañol central' });
    await page.getByLabel(/^Cantidad/).fill('3');
    await page.getByLabel(/^Motivo/).fill('Compra a Eléctrica Sur');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('Se registró el movimiento.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Térmica 16 A' })).toBeVisible();
    await expect(page.getByText('Stock total: 3 u')).toBeVisible();

    // No sale más de lo que hay.
    await page.getByRole('link', { name: 'Registrar movimiento' }).click();
    await page.getByLabel('Tipo de movimiento').selectOption({ label: 'Egreso (sale del depósito)' });
    await page.getByLabel('Depósito', { exact: true }).selectOption({ label: 'Pañol central' });
    await page.getByLabel(/^Cantidad/).fill('5');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('No hay stock suficiente en el depósito (hay 3).')).toBeVisible();

    // Transferencia a la camioneta y ajuste por recuento.
    await page.getByLabel('Tipo de movimiento').selectOption({ label: 'Transferencia a otro depósito' });
    await page.getByLabel('Depósito de destino').selectOption({ label: 'Camioneta de Tomás' });
    await page.getByLabel(/^Cantidad/).fill('1');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('Se registró el movimiento.')).toBeVisible();
    const porDeposito = page.getByRole('region', { name: 'Stock por depósito' });
    await expect(porDeposito.getByRole('listitem').filter({ hasText: 'Camioneta de Tomás' })).toContainText('1 u');

    await page.getByRole('link', { name: 'Registrar movimiento' }).click();
    await page.getByLabel('Tipo de movimiento').selectOption({ label: 'Ajuste por recuento' });
    await page.getByLabel('Depósito', { exact: true }).selectOption({ label: 'Pañol central' });
    await page.getByLabel(/^Cantidad contada/).fill('1,5');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('Contá el motivo del ajuste.')).toBeVisible();
    await page.getByLabel(/^Motivo/).fill('Recuento de diciembre');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('Se registró el movimiento.')).toBeVisible();
    await expect(porDeposito.getByRole('listitem').filter({ hasText: 'Pañol central' })).toContainText('1,5 u');
    await expect(page.getByRole('region', { name: 'Últimos movimientos' }).getByText('Recuento de diciembre')).toBeVisible();
  });

  test('crear un artículo y un depósito móvil', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/stock/articulos/nuevo');
    await page.getByLabel('Código').fill('cin-aisl');
    await page.getByLabel('Nombre').fill('Cinta aisladora');
    await page.getByLabel('Categoría').selectOption({ label: 'Insumo' });
    await page.getByLabel('Stock mínimo').fill('2,5');
    await page.getByRole('button', { name: 'Crear artículo' }).click();
    await expect(page.getByText('Se creó el artículo.')).toBeVisible();
    await expect(page.getByText('CIN-AISL')).toBeVisible();

    await page.goto('/admin/stock/depositos');
    await page.getByLabel('Nombre').fill('Caja de Tamara');
    await page.getByLabel('Tipo de depósito').selectOption({ label: 'Móvil del técnico' });
    await page.getByRole('button', { name: 'Crear depósito' }).click();
    await expect(page.getByText('Elegí el técnico a cargo.')).toBeVisible();
    await page.getByLabel('Técnico a cargo').selectOption({ label: 'Tamara Técnica' });
    await page.getByRole('button', { name: 'Crear depósito' }).click();
    await expect(page.getByText('Se guardó el depósito.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Caja de Tamara' })).toBeVisible();
  });

  test('el técnico no ve el stock', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    expect((await page.goto('/admin/stock'))?.status()).toBe(404);
  });
});
