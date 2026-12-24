import { expect, test } from '@playwright/test';
import { abrirHistorial, controlarAccesibilidad, esperarSinProblemas, ingresar } from './ayudas';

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

  test('comprobante de préstamo y de devolución de una herramienta', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/herramientas/her-detector');
    await abrirHistorial(page);
    const enlaces = page.getByRole('link', { name: 'Comprobante en PDF' });
    await expect(enlaces).toHaveCount(2);
    await enlaces.first().click();
    await expect(page).toHaveURL(/\/admin\/herramientas\/her-detector\/comprobante\/[0-9a-f]+$/);
    await expect(page.getByRole('heading', { level: 1, name: /^(Entrega|Devolución) de herramienta$/ })).toBeVisible();
    await expect(page.getByText(/^SHA-256: [0-9a-f]+/)).toBeVisible();
    const url = page.url();

    // Diseño (la ruta lleva la huella, por eso no está en diseno.spec.ts): 320 px, texto al 150 % y accesibilidad.
    await page.setViewportSize({ width: 320, height: 900 });
    await esperarSinProblemas(page, 'Comprobante de herramienta a 320 px');
    await controlarAccesibilidad(page);
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const st = document.createElement('style');
        st.textContent = 'html { font-size: 150% !important; }';
        document.head.append(st);
      });
    });
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(url);
    await esperarSinProblemas(page, 'Comprobante de herramienta con texto al 150 %');

    // Una huella que no es de esa herramienta no abre nada.
    const r = await page.goto('/admin/herramientas/her-detector/comprobante/abc123');
    expect(r?.status()).toBe(404);
  });
});
