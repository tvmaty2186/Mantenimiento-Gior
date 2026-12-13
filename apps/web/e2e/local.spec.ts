import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** PNG de 1×1 para simular la foto del celular. */
const FOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

test.describe('Portal del encargado (ADR 068)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('entra a su local, ve lo que tiene para firmar y sus pedidos', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await expect(page).toHaveURL(/\/local$/);
    await expect(page.getByRole('heading', { name: 'Mi local', level: 1 })).toBeVisible();
    const firmar = page.getByRole('region', { name: 'Para firmar' });
    await expect(firmar.getByRole('link', { name: /La puerta de la cámara no cierra/ })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Mis pedidos' }).getByText('Pierde agua la bacha de la cocina')).toBeVisible();
    // No ve pedidos de otros locales.
    await expect(page.getByText('Belgrano')).toHaveCount(0);
    await firmar.getByRole('link', { name: /La puerta de la cámara no cierra/ }).click();
    await expect(page.getByRole('region', { name: 'Conformidad del trabajo' }).getByRole('button', { name: 'Firmar conformidad' })).toBeVisible();
  });

  test('reporta un problema con el equipo, la urgencia y una foto', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: 'Reportar un problema' }).click();
    await page.getByRole('button', { name: 'Horno convector' }).click();
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Contá en pocas palabras qué pasa.')).toBeVisible();
    await page.getByLabel('¿Qué pasa?').fill('El horno no calienta');
    await page.getByRole('button', { name: 'Urgente' }).click();
    await expect(page.getByRole('button', { name: 'Urgente' })).toHaveAttribute('aria-pressed', 'true');
    await page.locator('input[type="file"]').setInputFiles({ name: 'horno.png', mimeType: 'image/png', buffer: FOTO });
    await expect(page.getByRole('button', { name: 'Quitar foto 1' })).toBeVisible();
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page).toHaveURL(/\/local\/tickets\/[\w-]+\?creado=1/);
    await expect(page.getByText('El ticket se envió. Vas a ver acá cada cambio.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'El horno no calienta', level: 1 })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Fotos y archivos' }).getByRole('img')).toHaveCount(1);
    // Queda en su lista.
    await page.getByRole('link', { name: 'Mi local' }).first().click();
    await expect(page.getByText('El horno no calienta')).toBeVisible();
  });

  test('si no sabe qué equipo es, igual lo puede reportar', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/nuevo');
    await page.getByRole('button', { name: 'No sé cuál es' }).click();
    await page.getByLabel('¿Qué pasa?').fill('Hay olor a gas en la cocina');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('El ticket se envió. Vas a ver acá cada cambio.')).toBeVisible();
  });

  test('el administrador sigue entrando al panel', async ({ page }) => {
    await ingresar(page);
    await expect(page).toHaveURL(/\/admin/);
  });
});
