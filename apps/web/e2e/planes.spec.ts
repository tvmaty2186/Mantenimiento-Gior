import { expect, test } from '@playwright/test';
import { ingresar, irAlMenu } from './ayudas';

test.describe('Planes preventivos', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('generar las OT del plan sin repetirlas y llegar a la OT', async ({ page }) => {
    await ingresar(page);
    await irAlMenu(page, 'Operación', 'Preventivos');
    await expect(page.getByRole('heading', { name: 'Planes preventivos' })).toBeVisible();
    const tabla = page.getByRole('table');
    await expect(tabla.getByRole('link', { name: 'Limpieza de campana y filtros' })).toBeVisible();

    await page.getByRole('button', { name: 'Generar OT ahora' }).click();
    await expect(page.getByText('Se creó 1 OT preventiva.')).toBeVisible();
    await page.getByRole('button', { name: 'Generar OT ahora' }).click();
    await expect(page.getByText('No había OT nuevas para crear.')).toBeVisible();

    await tabla.getByRole('link', { name: 'Limpieza de campana y filtros' }).click();
    const lista = page.getByRole('region', { name: 'OT del plan' });
    await expect(lista.getByText('Nueva')).toBeVisible();
    await lista.getByRole('link', { name: /^OT-/ }).click();
    await expect(page.getByRole('heading', { name: /Limpieza de campana y filtros/ })).toBeVisible();
    await page.getByRole('link', { name: 'Ver plan' }).click();
    await expect(page.getByRole('heading', { name: 'Limpieza de campana y filtros' })).toBeVisible();
  });

  test('crear un plan, ver sus fechas y pausarlo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/planes/nuevo');
    await page.getByLabel('Título').fill('Revisar tablero');
    await page.getByLabel('Local', { exact: true }).selectOption({ label: 'Belgrano' });
    await page.getByLabel(/^Equipo/).selectOption({ label: 'Tablero eléctrico principal' });
    await page.getByLabel('Cada', { exact: true }).fill('2');
    await page.getByLabel('Frecuencia').selectOption({ label: 'Semanas' });
    await page.getByLabel('Primera fecha').fill('2027-03-01');
    await expect(page.getByText('Cada 2 semanas')).toBeVisible();
    await expect(page.getByText('Primeras fechas: 1/3/2027, 15/3/2027, 29/3/2027.')).toBeVisible();
    await page.getByRole('button', { name: 'Crear plan' }).click();

    await expect(page.getByText('Plan creado.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Revisar tablero' })).toBeVisible();
    await page.getByLabel('Plan activo').uncheck();
    await page.getByRole('button', { name: 'Guardar plan' }).click();
    await expect(page.getByText('Guardamos el plan.')).toBeVisible();
    await expect(page.getByText('Inactivo').first()).toBeVisible();
  });

  test('el técnico no ve los planes', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    const r = await page.goto('/admin/planes');
    expect(r?.status()).toBe(404);
  });
});
