import { expect, test, type Locator, type Page } from '@playwright/test';
import { ingresar, elegirOpcion } from './ayudas';

/** Dibuja una firma en zigzag dentro del recuadro. */
async function firmar(page: Page, recuadro: Locator) {
  const caja = (await recuadro.boundingBox())!;
  await page.mouse.move(caja.x + caja.width * 0.1, caja.y + caja.height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 12; i += 1) {
    await page.mouse.move(caja.x + caja.width * (0.1 + i * 0.06), caja.y + caja.height * (i % 2 ? 0.3 : 0.7), { steps: 2 });
  }
  await page.mouse.up();
}

test.describe('Conformidad del encargado', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el encargado firma desde su ticket', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/tickets/tk-5');
    const seccion = page.getByRole('region', { name: 'Conformidad del trabajo' });
    await expect(seccion.getByText('Todavía no hay una conformidad firmada.')).toBeVisible();
    await expect(seccion.getByLabel('Nombre de quien firma')).toHaveValue('Elena Encargada');

    await elegirOpcion(seccion.getByLabel('¿Quedó bien el trabajo?'), { label: 'No, algo quedó mal' });
    await seccion.getByRole('button', { name: 'Firmar conformidad' }).click();
    await expect(seccion.getByText('Contá qué quedó mal.')).toBeVisible();
    await expect(seccion.getByText('Dibujá la firma en el recuadro.')).toBeVisible();

    await elegirOpcion(seccion.getByLabel('¿Quedó bien el trabajo?'), { label: 'Sí, quedó bien' });
    await elegirOpcion(seccion.getByLabel(/^Calificación/), { label: '5 · Excelente' });
    await seccion.getByLabel(/^Cargo/).fill('Encargada');
    await firmar(page, seccion.getByRole('img', { name: 'Firma' }));
    await seccion.getByRole('button', { name: 'Firmar conformidad' }).click();

    await expect(seccion.getByText('Se registró la conformidad.')).toBeVisible();
    await expect(seccion.getByText('Conforme', { exact: true })).toBeVisible();
    await expect(seccion.getByText('5 de 5')).toBeVisible();
    await expect(seccion.getByRole('img', { name: 'Firma: Elena Encargada' })).toBeVisible();
    await expect(seccion.getByText(/Registrada por: Elena Encargada/)).toBeVisible();
    // Ya firmada: corregir es firmar de nuevo (la anterior queda).
    await expect(seccion.getByText('Corregir: firmar de nuevo')).toBeVisible();
  });

  test('en el celular del técnico firma el encargado escribiendo su nombre', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/ordenes/ot-2');
    const seccion = page.getByRole('region', { name: 'Conformidad del trabajo' });
    await expect(seccion.getByText(/Pasale el celular al encargado/)).toBeVisible();
    await expect(seccion.getByLabel('Nombre de quien firma')).toHaveValue('');
    await seccion.getByLabel('Nombre de quien firma').fill('Marta Encargada');
    await seccion.getByLabel('Firmo escribiendo mi nombre').check();
    await seccion.getByRole('button', { name: 'Firmar conformidad' }).click();
    await expect(seccion.getByText('Se registró la conformidad.')).toBeVisible();
    await expect(seccion.getByText('Firmó escribiendo su nombre')).toBeVisible();
    await expect(seccion.getByText(/Registrada por: Tomás Técnico/)).toBeVisible();
  });

  test('la coordinación ve la conformidad pero no firma', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/ordenes/ot-9');
    const seccion = page.getByRole('region', { name: 'Conformidad del trabajo' });
    await expect(seccion).toBeVisible();
    await expect(seccion.getByRole('button', { name: 'Firmar conformidad' })).toHaveCount(0);
  });
});
