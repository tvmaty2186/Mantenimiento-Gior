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

  test('tablero por local: ve cada local y entra al de Caballito (ADR 117)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tablero');
    await page.getByRole('navigation', { name: 'Tablero' }).getByRole('link', { name: 'Tablero por local' }).click();
    await expect(page.getByRole('heading', { name: 'Tablero por local', level: 1 })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /Equipos fuera de servicio/ })).toBeVisible();
    await page.getByRole('link', { name: 'Caballito', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Caballito', level: 1 })).toBeVisible();
    const ahora = page.getByRole('region', { name: 'Cómo está ahora' });
    await expect(ahora.getByText('Última recorrida')).toBeVisible();
    await expect(page.getByRole('region', { name: 'En el período' }).getByText('Recorridas')).toBeVisible();
    await ahora.getByRole('link', { name: /OT abiertas/ }).click();
    await expect(page).toHaveURL(/\/admin\/ordenes\?local=/);
    await expect(page.getByText(/Solo: Caballito · OT abiertas/)).toBeVisible();
  });

  test('indicadores de cada técnico desde Técnicos (ADR 117)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tecnicos');
    await page.getByRole('navigation', { name: 'Técnicos' }).getByRole('link', { name: 'Indicadores de técnicos' }).click();
    await expect(page.getByRole('heading', { name: 'Indicadores de técnicos', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Tomás Técnico', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Tomás Técnico', level: 1 })).toBeVisible();
    await expect(page.getByRole('region', { name: 'En el período' }).getByText('Terminadas a tiempo')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Locales donde trabajó' })).toBeVisible();
  });

  test('el supervisor ve solo sus locales y no los indicadores de técnicos', async ({ page }) => {
    await ingresar(page, 'supervisor@demo.gior');
    await page.goto('/admin/tablero/locales');
    await expect(page.getByRole('heading', { name: 'Tablero por local', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Caballito', exact: true })).toHaveCount(0);
    const r = await page.goto('/admin/tecnicos/indicadores');
    expect(r?.status()).toBe(404);
  });
});
