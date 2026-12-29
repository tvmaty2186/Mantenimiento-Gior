import { expect, test } from '@playwright/test';
import { diaRelativo, ingresar, irAlMenu, elegirEnDesplegable, elegirOpcion } from './ayudas';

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

  test('ver el calendario preventivo del año y pasar al siguiente', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/planes');
    await page.getByRole('link', { name: 'Calendario del año' }).click();
    await expect(page.getByRole('heading', { name: 'Calendario preventivo' })).toBeVisible();
    const anio = new Date().getFullYear();
    await expect(page.getByRole('heading', { name: String(anio), exact: true })).toBeVisible();
    // El plan de la demo arranca en 3 días: a fin de diciembre, recién en el año que viene.
    if (diaRelativo(3).startsWith(String(anio))) await expect(page.getByRole('table').getByRole('link', { name: 'Limpieza de campana y filtros' })).toBeVisible();
    await page.getByRole('link', { name: 'Año siguiente' }).click();
    await expect(page.getByRole('heading', { name: String(anio + 1), exact: true })).toBeVisible();
    await expect(page.getByRole('table').getByRole('link', { name: 'Limpieza de campana y filtros' })).toBeVisible();
  });

  test('crear un plan, ver sus fechas y pausarlo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/planes/nuevo');
    await page.getByLabel('Título').fill('Revisar tablero');
    await elegirEnDesplegable(page, 'Local', 'Belgrano');
    await elegirEnDesplegable(page, /^Equipo/, 'Tablero eléctrico principal');
    await page.getByLabel('Cada', { exact: true }).fill('2');
    await elegirOpcion(page.getByLabel('Frecuencia'), { label: 'Semanas' });
    await page.getByLabel('Primera fecha').fill('01/03/2027');
    await expect(page.getByText('Cada 2 semanas')).toBeVisible();
    await expect(page.getByText('Primeras fechas: 01/03/2027, 15/03/2027, 29/03/2027.')).toBeVisible();
    await page.getByRole('button', { name: 'Crear plan' }).click();

    await expect(page.getByText('Plan creado.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Revisar tablero' })).toBeVisible();
    await page.getByLabel('Plan activo').uncheck();
    await page.getByRole('button', { name: 'Guardar plan' }).click();
    await expect(page.getByText('Guardamos el plan.')).toBeVisible();
    await expect(page.getByText('Pausado').first()).toBeVisible();
  });

  test('el plan con técnico genera la OT ya asignada', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/planes/nuevo');
    await page.getByLabel('Título').fill('Revisar matafuegos');
    await elegirEnDesplegable(page, 'Local', 'Belgrano');
    await elegirEnDesplegable(page, /^Técnico/, 'Tamara Técnica');
    const hoy = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
    await page.getByLabel('Primera fecha').fill(hoy);
    await page.getByRole('button', { name: 'Crear plan' }).click();
    await expect(page.getByText('Plan creado.')).toBeVisible();
    await expect(page.getByText('Técnico: Tamara Técnica')).toBeVisible();

    await page.goto('/admin/planes');
    await page.getByRole('button', { name: 'Generar OT ahora' }).click();
    await page.getByRole('table').getByRole('link', { name: 'Revisar matafuegos' }).click();
    await expect(page.getByRole('region', { name: 'OT del plan' }).getByText('Asignada').first()).toBeVisible();
  });

  test('el técnico no ve los planes', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    const r = await page.goto('/admin/planes');
    expect(r?.status()).toBe(404);
  });
});
