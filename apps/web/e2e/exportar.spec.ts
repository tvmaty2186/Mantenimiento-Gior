import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { readSheet } from 'read-excel-file/node';
import { ingresar } from './ayudas';

test.describe('Exportar a Excel', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('baja las OT con fechas de Excel', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes');
    const [descarga] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Exportar a Excel' }).click(),
    ]);
    expect(descarga.suggestedFilename()).toMatch(/^ordenes-de-trabajo-\d{4}-\d{2}-\d{2}\.xlsx$/);
    const filas = await readSheet(await readFile((await descarga.path())!));
    expect(filas[0]?.slice(0, 4)).toEqual(['OT', 'Título', 'Tipo', 'Estado']);
    const freidora = filas.find((f) => f[1] === 'Freidora no calienta');
    expect(freidora?.[5]).toBe('Palermo Soho');
    expect(filas[0]?.[8]).toBe('Proveedor');
    expect(freidora?.[9]).toBeInstanceOf(Date);
    expect(filas.find((f) => f[1] === 'Limpieza de desagües')?.[8]).toBe('Destapes del Sur');
  });

  test('cada listado tiene su exportación', async ({ page }) => {
    await ingresar(page);
    for (const que of ['tickets', 'documentos', 'planes', 'equipos']) {
      const r = await page.request.get(`/admin/exportar/${que}`);
      expect(r.status(), que).toBe(200);
      const filas = await readSheet(await r.body());
      expect(filas.length, que).toBeGreaterThan(1);
    }
    expect((await page.request.get('/admin/exportar/usuarios')).status()).toBe(404);
  });

  test('sin reportes.exportar no hay botón ni archivo', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/ordenes');
    await expect(page.getByRole('link', { name: 'Exportar a Excel' })).toHaveCount(0);
    expect((await page.request.get('/admin/exportar/ordenes')).status()).toBe(403);
  });
});
