import { expect, test, type Locator, type Page } from '@playwright/test';
import { ingresar } from './ayudas';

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

  test('el encargado firma desde su pedido: arriba, con la firma obligatoria y la confirmación visible (ADR 181)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await ingresar(page, 'encargado@demo.gior');
    // El panel lo manda a su portal (ADR 134); el trabajo terminado espera su firma en una tarjeta destacada.
    await page.goto('/admin/tickets/tk-5');
    await expect(page).toHaveURL(/\/local\/tickets\/tk-5$/);
    const seccion = page.getByRole('region', { name: 'Firmá si quedó bien' });
    await expect(seccion.getByLabel('Nombre de quien firma')).toHaveValue('Elena Encargada');

    // Sin firma no se envía: lo dice y lleva al recuadro.
    await seccion.getByRole('button', { name: 'Firmar', exact: true }).click();
    await expect(seccion.getByText('Falta tu firma: dibujala en el recuadro.')).toBeInViewport();
    const recuadro = seccion.getByRole('img', { name: 'Tu firma' });
    expect((await recuadro.boundingBox())!.height).toBeGreaterThanOrEqual(190);

    // "Hay un problema" sin contar ni firmar: dice las dos cosas de una vez (ADR 199).
    await seccion.getByRole('button', { name: 'Hay un problema' }).click();
    await seccion.getByRole('button', { name: 'Firmar', exact: true }).click();
    await expect(seccion.getByText('Contá qué quedó mal para poder firmar.')).toBeInViewport();
    await expect(seccion.getByText('Falta tu firma: dibujala en el recuadro.')).toBeVisible();
    await firmar(page, recuadro);
    await seccion.getByRole('button', { name: 'Firmar', exact: true }).click();
    await expect(seccion.getByText('Contá qué quedó mal para poder firmar.')).toBeVisible();

    await seccion.getByRole('button', { name: 'Quedó bien' }).click();
    // Sin puntaje ni cargo, igual que la app: el comentario queda a la vista (ADR 191).
    await expect(seccion.getByRole('button', { name: '5 de 5' })).toHaveCount(0);
    await seccion.getByLabel(/^Comentario/).fill('Quedó impecable');
    await seccion.getByRole('button', { name: 'Firmar', exact: true }).click();

    await expect(page).toHaveURL(/\/local\/tickets\/tk-5\?conformidad=1$/);
    await expect(page.getByText('Listo, firmaste que quedó bien. Gracias.')).toBeInViewport();
    await expect(page.getByRole('region', { name: 'Qué está pasando' })).toContainText('Terminado');
    const firmada = page.getByRole('region', { name: 'Conformidad del trabajo' });
    await expect(firmada.getByText('Conforme', { exact: true })).toBeVisible();
    await expect(firmada.getByText('Quedó impecable')).toBeVisible();
    await expect(firmada.getByRole('img', { name: 'Firma: Elena Encargada' })).toBeVisible();
    // Sin datos técnicos para el encargado.
    await expect(page.getByRole('main')).not.toContainText('Huella');
    // Ya firmada: corregir es firmar de nuevo (la anterior queda).
    await expect(firmada.getByText('Corregir: firmar de nuevo')).toBeVisible();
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
