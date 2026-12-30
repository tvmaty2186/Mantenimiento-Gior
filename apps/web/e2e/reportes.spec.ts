import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** Reportes de gerencia por local y por técnico (ADR 049). */
test.describe('Reportes', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el gerente ve el reporte por local y por técnico y lo baja a Excel', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin');
    await page.getByRole('link', { name: 'Reportes' }).first().click();
    await expect(page.getByRole('heading', { name: 'Reportes', level: 1 })).toBeVisible();
    await expect(page.getByText('OT creadas').first()).toBeVisible();
    await expect(page.getByRole('region', { name: 'Por local' }).first().getByText('Palermo')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Por técnico' }).first().getByText('Tomás Técnico')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Imprimir' })).toBeVisible();
    // Gráfico de barras por local con su texto para lectores de pantalla (ADR 187).
    await expect(page.getByRole('figure', { name: 'OT por local' }).getByText(/^Palermo Soho: \d+ creadas, \d+ para validar o validadas$/)).toBeAttached();

    const descarga = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Exportar a Excel' }).click();
    expect((await descarga).suggestedFilename()).toMatch(/^reporte-\d{4}-\d{2}-\d{2}-a-\d{4}-\d{2}-\d{2}\.xlsx$/);
  });

  test('a 1440 las tablas entran sin desplazarse de costado (ADR 187)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ingresar(page);
    await page.goto('/admin/reportes');
    for (const nombre of ['Por local', 'Por técnico']) {
      const caja = page.getByRole('region', { name: nombre }).getByRole('region', { name: nombre });
      await expect(caja).toBeVisible();
      await expect.poll(() => caja.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
    }
  });

  test('sin datos o con fechas al revés avisa', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/reportes?desde=2020-01-01&hasta=2020-01-31');
    await expect(page.getByText('No hay OT ni tickets creados en esas fechas.')).toBeVisible();
    await page.goto('/admin/reportes?desde=2026-12-10&hasta=2026-12-01');
    await expect(page.getByText('La fecha Desde tiene que ser antes que Hasta.')).toBeVisible();
    await page.goto('/admin/reportes?desde=15/03/2026');
    await expect(page.getByText('Una fecha no se entendió. Mostramos los últimos 30 días.')).toBeVisible();
  });

  test('atajo "Este mes" pone del 1 a hoy', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/reportes');
    await page.getByRole('navigation', { name: 'Períodos rápidos' }).getByRole('link', { name: 'Este mes' }).click();
    await expect(page).toHaveURL(/desde=\d{4}-\d{2}-01&hasta=\d{4}-\d{2}-\d{2}/);
    await expect(page.getByLabel('Desde')).toHaveValue(/^01\/\d{2}\/\d{4}$/);
  });

  test('sin permiso no se entra', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    const r = await page.goto('/admin/reportes');
    expect(r?.status()).toBe(404);
    const x = await page.request.get('/admin/reportes/excel');
    expect(x.status()).toBe(403);
  });
});
