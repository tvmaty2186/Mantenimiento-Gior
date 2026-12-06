import { expect, test } from '@playwright/test';
import { ingresar, irAlMenu } from './ayudas';

/** Historial de cambios (ADR 042): quién cambió qué y cuándo. */
test.describe('Historial de cambios', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('administración ve el cambio de un local con lo de antes y lo de después', async ({ page }) => {
    const horario = `Lunes a viernes de 7 a ${Math.floor(Math.random() * 10) + 14}`;
    await ingresar(page);
    await page.goto('/admin/locales/loc-belgrano');
    await page.getByLabel('Horario de atención').fill(horario);
    await page.getByRole('button', { name: 'Guardar local' }).click();
    await expect(page.getByText('El local se guardó.')).toBeVisible();

    await irAlMenu(page, 'Configuración', 'Historial');
    await expect(page.getByRole('heading', { name: 'Historial de cambios', level: 1 })).toBeVisible();
    const fila = page.getByRole('row', { name: /Belgrano/ }).first();
    await expect(fila.getByText('Cambiado')).toBeVisible();
    await expect(fila.getByText('Ana Administradora')).toBeVisible();
    await fila.getByRole('link').first().click();
    await expect(page.getByRole('heading', { name: /^Local · / })).toBeVisible();
    await expect(page.getByRole('row', { name: /horario/i }).getByText(horario)).toBeVisible();
  });

  test('se filtra por tipo y no se ven cambios de otra empresa', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/historial');
    await expect(page.getByText('Revisar cámara de frío')).toBeVisible();
    await expect(page.getByText('Cafetería Centro Norte')).toHaveCount(0);
    await page.getByLabel('Tipo de registro').selectOption({ label: 'Herramienta' });
    await page.getByRole('button', { name: 'Filtrar' }).click();
    await expect(page.getByText('SOL-01 · Soldadora inverter')).toBeVisible();
    await expect(page.getByText('Revisar cámara de frío')).toHaveCount(0);
    // Lo que hizo el sistema solo (una OT preventiva) dice "Sistema".
    await page.goto('/admin/historial?tabla=ordenes_trabajo');
    await expect(page.getByRole('row', { name: /Limpieza de campana/ }).getByText('Sistema')).toBeVisible();
    // Fechas al revés.
    await page.goto('/admin/historial?desde=2026-12-10&hasta=2026-12-01');
    await expect(page.getByText('La fecha Desde tiene que ser antes que Hasta.')).toBeVisible();
  });

  test('sin permiso no se entra', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    const r = await page.goto('/admin/historial');
    expect(r?.status()).toBe(404);
  });
});
