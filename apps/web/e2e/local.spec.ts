import { expect, test, type Page } from '@playwright/test';
import { ingresar } from './ayudas';

/** PNG de 1×1 para simular la foto del celular. */
const FOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

/** Las opciones son radios ocultos dentro de un label: se toca el label, como hace la persona. */
async function elegir(page: Page, nombre: string) {
  const radio = page.getByRole('radio', { name: nombre });
  await radio.locator('xpath=ancestor::label[1]').click();
  await expect(radio).toBeChecked();
}

test.describe('Portal del encargado (ADR 068)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('entra a su local, ve lo que tiene para firmar y sus pedidos', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await expect(page).toHaveURL(/\/local$/);
    await expect(page.getByRole('heading', { name: 'Mi local', level: 1 })).toBeVisible();
    // La OT de la cámara espera la firma (en "Para firmar"; si otra prueba ya la firmó, queda en "Mis pedidos").
    const camara = page.getByRole('link', { name: /La puerta de la cámara no cierra/ });
    await expect(camara).toBeVisible();
    await expect(page.getByRole('region', { name: 'Mis pedidos' }).getByText('Pierde agua la bacha de la cocina')).toBeVisible();
    // No ve pedidos de otros locales.
    await expect(page.getByText('Belgrano')).toHaveCount(0);
    await camara.click();
    await expect(page).toHaveURL(/\/local\/tickets\/tk-5$/);
    await expect(page.getByRole('region', { name: 'Conformidad del trabajo' })).toBeVisible();
  });

  test('reporta un problema con el equipo, la urgencia y una foto', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: 'Reportar un problema' }).click();
    await elegir(page, 'Horno convector');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Contá en pocas palabras qué pasa.')).toBeVisible();
    await page.getByLabel('¿Qué pasa?').fill('El horno no calienta');
    await elegir(page, 'Urgente');
    await expect(page.getByRole('radio', { name: 'Urgente' })).toBeChecked();
    await page.locator('input[type="file"]').setInputFiles({ name: 'horno.png', mimeType: 'image/png', buffer: FOTO });
    await expect(page.getByRole('button', { name: 'Quitar foto 1' })).toBeVisible();
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page).toHaveURL(/\/local\/tickets\/[\w-]+\?creado=1/);
    await expect(page.getByText('El ticket se envió. Vas a ver acá cada cambio.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'El horno no calienta', level: 1 })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Fotos y archivos' }).getByRole('img')).toHaveCount(1);
    // Queda en su lista.
    await page.getByRole('link', { name: 'Mi local' }).first().click();
    await expect(page).toHaveURL(/\/local$/);
    await expect(page.getByRole('main').getByText('El horno no calienta')).toBeVisible();
  });

  test('si no sabe qué equipo es, igual lo puede reportar', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/nuevo');
    await elegir(page, 'No sé cuál es');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByLabel('¿Qué pasa?').fill('Hay olor a gas en la cocina');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('El ticket se envió. Vas a ver acá cada cambio.')).toBeVisible();
  });

  test('sube varias fotos de una vez y no la obliga a usar la cámara', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/nuevo');
    await elegir(page, 'No sé cuál es');
    await page.getByRole('button', { name: 'Siguiente' }).click();
    const archivo = page.locator('input[type="file"]');
    await expect(archivo).not.toHaveAttribute('capture');
    await archivo.setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: FOTO },
      { name: 'b.png', mimeType: 'image/png', buffer: FOTO },
    ]);
    await expect(page.getByRole('button', { name: 'Quitar foto 2' })).toBeVisible();
  });

  test('ve quién va y cuándo, y una OT sin pedido también se abre en el portal', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/ordenes/ot-1');
    await expect(page.getByRole('heading', { name: 'Freidora no calienta', level: 1 })).toBeVisible();
    const trabajo = page.getByRole('region', { name: 'Trabajo', exact: true });
    await expect(trabajo).toContainText('Programada para');
    // La barra del portal: sin el menú del panel.
    await expect(page.getByRole('navigation', { name: 'Menú principal' })).toHaveCount(0);
  });

  test('en la compu el pedido se abre a dos columnas', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/tickets/tk-1');
    const datos = await page.getByRole('region', { name: 'Fotos y archivos' }).boundingBox();
    const charla = await page.getByRole('region', { name: 'Conversación' }).boundingBox();
    expect(datos && charla && charla.x > datos.x + datos.width - 1).toBeTruthy();
  });

  test('el administrador sigue entrando al panel', async ({ page }) => {
    await ingresar(page);
    await expect(page).toHaveURL(/\/admin/);
  });
});
