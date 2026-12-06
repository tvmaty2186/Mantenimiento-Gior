import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** Comprobante de entrega y ticket en PDF (ADR 053). */
test.describe('Comprobantes en PDF', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('comprobante de una entrega recibida, con firma y huella', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/entregas/ent-2');
    await page.getByRole('link', { name: 'Comprobante en PDF' }).click();
    await expect(page).toHaveURL(/\/admin\/entregas\/ent-2\/comprobante$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Comprobante de entrega' })).toBeVisible();
    await expect(page.getByText(/^SHA-256: [0-9a-f]+/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Imprimir' })).toBeVisible();
  });

  test('una entrega pendiente no tiene comprobante', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/entregas/ent-1');
    await expect(page.getByRole('link', { name: 'Comprobante en PDF' })).toHaveCount(0);
    const r = await page.goto('/admin/entregas/ent-1/comprobante');
    expect(r?.status()).toBe(404);
  });

  test('ticket en PDF con sus fotos', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tickets/tk-1');
    await page.getByRole('link', { name: 'Ticket en PDF' }).click();
    await expect(page).toHaveURL(/\/admin\/tickets\/tk-1\/pdf$/);
    await expect(page.getByText(/^TK-\d+ · /)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Fotos y archivos' }).getByRole('img').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Imprimir' })).toBeVisible();
  });
});
