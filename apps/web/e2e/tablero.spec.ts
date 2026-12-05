import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

test.describe('Tablero', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el administrador ve los indicadores y llega a la OT vencida', async ({ page }) => {
    await ingresar(page);
    await page.getByRole('link', { name: 'Tablero', exact: true }).first().click();
    await expect(page.getByRole('heading', { name: 'Tablero', level: 1 })).toBeVisible();
    await expect(page.getByText('OT abiertas', { exact: true })).toBeVisible();
    await expect(page.getByText('Para validar', { exact: true })).toBeVisible();
    await expect(page.getByText('Tickets abiertos', { exact: true })).toBeVisible();
    await expect(page.getByRole('meter', { name: 'Preventivas hechas (90 días)' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'OT abiertas por local' }).getByText('Caballito')).toBeVisible();

    const vencidas = page.getByRole('region', { name: 'OT vencidas' });
    await expect(vencidas.getByText('Limpieza de desagües')).toBeVisible();
    await vencidas.getByRole('listitem').filter({ hasText: 'Limpieza de desagües' }).getByRole('link').click();
    await expect(page.getByRole('heading', { name: /Limpieza de desagües/ })).toBeVisible();
  });

  test('el técnico no ve el tablero', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    const respuesta = await page.goto('/admin/tablero');
    expect(respuesta?.status()).toBe(404);
  });
});
