import { expect, test } from '@playwright/test';
import { abrirHistorial, elegirEnDesplegable, esperarSinProblemas, ingresar, irAlMenu, elegirOpcion } from './ayudas';

test.describe('Stock', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('ver alertas, mover y ajustar stock', async ({ page }) => {
    await ingresar(page);
    await irAlMenu(page, 'Materiales', 'Stock');
    await expect(page.getByRole('heading', { name: 'Stock', level: 1 })).toBeVisible();
    await expect(page.getByText('Hay 2 artículos sin stock.')).toBeVisible();
    await expect(page.getByText('Hay 1 artículo bajo el mínimo.')).toBeVisible();
    const tabla = page.getByRole('table');
    await expect(tabla.getByRole('row', { name: /Filtro de campana/ }).getByText('Bajo el mínimo')).toBeVisible();

    // Ingreso de térmicas: deja de estar sin stock.
    await page.getByRole('link', { name: 'Registrar movimiento' }).click();
    await elegirOpcion(page.getByLabel('Tipo de movimiento'), { label: 'Ingreso (entra al depósito)' });
    await elegirEnDesplegable(page, 'Artículo', 'Térmica 16 A (TER-16)');
    await elegirEnDesplegable(page, 'Depósito', 'Pañol central');
    await page.getByLabel(/^Cantidad/).fill('3');
    await page.getByLabel(/^Motivo/).fill('Compra a Eléctrica Sur');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('Se registró el movimiento.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Térmica 16 A' })).toBeVisible();
    await expect(page.getByText('Stock total: 3 u')).toBeVisible();

    // No sale más de lo que hay.
    await page.getByRole('link', { name: 'Registrar movimiento' }).click();
    await elegirOpcion(page.getByLabel('Tipo de movimiento'), { label: 'Egreso (sale del depósito)' });
    await elegirEnDesplegable(page, 'Depósito', 'Pañol central');
    await page.getByLabel(/^Cantidad/).fill('5');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('No hay stock suficiente en el depósito (hay 3).')).toBeVisible();

    // Transferencia a la camioneta y ajuste por recuento.
    await elegirOpcion(page.getByLabel('Tipo de movimiento'), { label: 'Transferencia a otro depósito' });
    await elegirEnDesplegable(page, 'Depósito de destino', 'Camioneta de Tomás');
    await page.getByLabel(/^Cantidad/).fill('1');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('Se registró el movimiento.')).toBeVisible();
    const porDeposito = page.getByRole('region', { name: 'Stock por depósito' });
    await expect(porDeposito.getByRole('listitem').filter({ hasText: 'Camioneta de Tomás' })).toContainText('1 u');

    await page.getByRole('link', { name: 'Registrar movimiento' }).click();
    await elegirOpcion(page.getByLabel('Tipo de movimiento'), { label: 'Ajuste por recuento' });
    await elegirEnDesplegable(page, 'Depósito', 'Pañol central');
    await page.getByLabel(/^Cantidad contada/).fill('1,5');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('Contá el motivo del ajuste.')).toBeVisible();
    await page.getByLabel(/^Motivo/).fill('Recuento de diciembre');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('Se registró el movimiento.')).toBeVisible();
    await expect(porDeposito.getByRole('listitem').filter({ hasText: 'Pañol central' })).toContainText('1,5 u');
    await expect((await abrirHistorial(page, 'Últimos movimientos')).getByText('Recuento de diciembre')).toBeVisible();
  });

  test('ingreso de varios artículos juntos viendo cuánto hay (ADR 184)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/stock/movimiento');
    await elegirOpcion(page.getByLabel('Tipo de movimiento'), { label: 'Ingreso (entra al depósito)' });
    await elegirEnDesplegable(page, 'Depósito', 'Pañol central');
    await elegirEnDesplegable(page, 'Artículo', 'Guantes de nitrilo (GUA-NIT)');
    await expect(page.getByText(/^Hay [\d,]+ caja en Pañol central\.$/)).toBeVisible();
    await page.getByLabel(/^Cantidad/).fill('2');
    await page.getByRole('button', { name: 'Agregar renglón' }).click();
    await elegirEnDesplegable(page, 'Artículo 2', 'Burlete de cámara (BUR-01)');
    await page.getByLabel(/^Cantidad 2/).fill('1');
    await page.getByLabel(/^Motivo/).fill('Remito 0001-123');
    await page.getByRole('button', { name: 'Registrar (2)' }).click();
    await expect(page.getByText('Se registró el movimiento de 2 artículos.')).toBeVisible();
    // Queda lista para el próximo remito.
    await expect(page.getByLabel(/^Cantidad/)).toHaveValue('');
    await esperarSinProblemas(page, 'Movimiento de varios artículos');
  });

  test('el repuesto usado queda en la OT y en los reportes', async ({ page }) => {
    await ingresar(page);
    // ot-3 ya trae 2 m de burlete en los datos de demo; acá se carga 1 m más desde la ficha.
    await page.goto('/admin/stock/movimiento?ot=ot-3');
    await expect(page.getByLabel('Tipo de movimiento')).toHaveAttribute('data-valor', 'egreso');
    await elegirEnDesplegable(page, 'Artículo', 'Burlete de cámara (BUR-01)');
    await elegirEnDesplegable(page, 'Depósito', 'Pañol central');
    await page.getByLabel(/^Cantidad/).fill('1');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page).toHaveURL(/\/admin\/ordenes\/ot-3\?repuesto=1/);
    await expect(page.getByText('Listo, el repuesto quedó cargado a la OT.')).toBeVisible();
    const usados = page.getByRole('region', { name: 'Repuestos usados' });
    await expect(usados.getByRole('listitem')).toHaveCount(2);

    await page.goto('/admin/reportes');
    const porLocal = page.getByRole('region', { name: 'Repuestos usados por local' });
    await expect(porLocal.getByRole('row', { name: /Burlete de cámara/ })).toBeVisible();
  });

  test('crear un artículo y un depósito móvil', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/stock/articulos/nuevo');
    await page.getByLabel('Código').fill('cin-aisl');
    await page.getByLabel('Nombre').fill('Cinta aisladora');
    await elegirOpcion(page.getByLabel('Categoría'), { label: 'Insumo' });
    // Unidad en lista (antes era texto libre).
    await elegirOpcion(page.getByLabel('Unidad', { exact: true }), { label: 'Rollo' });
    await page.getByLabel('Stock mínimo').fill('2,5');
    await page.getByRole('button', { name: 'Crear artículo' }).click();
    await expect(page.getByText('Se creó el artículo.')).toBeVisible();
    await expect(page.getByText('CIN-AISL')).toBeVisible();
    await expect(page.getByLabel('Unidad', { exact: true })).toHaveAttribute('data-valor', 'rollo');

    await page.goto('/admin/stock/depositos');
    await page.getByLabel('Nombre').fill('Caja de Tamara');
    await elegirOpcion(page.getByLabel('Tipo de depósito'), { label: 'Móvil del técnico' });
    await page.getByRole('button', { name: 'Crear depósito' }).click();
    await expect(page.getByText('Elegí el técnico a cargo.')).toBeVisible();
    await elegirEnDesplegable(page, 'Técnico a cargo', 'Tamara Técnica');
    await page.getByRole('button', { name: 'Crear depósito' }).click();
    await expect(page.getByText('Se guardó el depósito.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Caja de Tamara' })).toBeVisible();
  });

  test('el técnico no ve el stock', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    expect((await page.goto('/admin/stock'))?.status()).toBe(404);
  });
});
