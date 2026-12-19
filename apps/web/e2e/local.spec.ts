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

  test('avisos y mi legajo se abren sin salir del portal (ADR 125)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: /^Avisos/ }).click();
    await expect(page).toHaveURL(/\/local\/avisos$/);
    await expect(page.getByRole('heading', { name: 'Avisos', level: 1 })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Avisos en este celular' })).toBeVisible();
    // El aviso de una OT abre el pedido de esa OT, dentro del portal.
    await page.getByRole('link', { name: 'Asignaron a Tomás Técnico en Palermo' }).click();
    await expect(page).toHaveURL(/\/local\/tickets\/tk-6$/);
    await page.goto('/local/avisos');
    await page.getByRole('link', { name: 'Mis avisos' }).click();
    await expect(page).toHaveURL(/\/local\/avisos\/configurar$/);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/local\/avisos\/configurar\?guardado=1$/);
    await page.getByRole('link', { name: 'Mi legajo' }).click();
    await expect(page).toHaveURL(/\/local\/mi-legajo$/);
    await expect(page.getByRole('heading', { name: 'Mi legajo', level: 1 })).toBeVisible();
    // Sigue con la barra del portal y con Buscar actualizaciones al pie.
    await expect(page.getByRole('button', { name: 'Buscar actualizaciones' })).toBeVisible();
    // Si entra por la dirección del panel, va a la del portal.
    await page.goto('/admin/mi-legajo');
    await expect(page).toHaveURL(/\/local\/mi-legajo$/);
  });

  test('ve qué técnico va y qué día (ADR 125)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: /La freidora derecha no llega a temperatura/ }).click();
    const visita = page.getByRole('region', { name: 'Técnico y día' });
    await expect(visita).toContainText('Tomás Técnico');
    await expect(visita).toContainText(/\d{2}\/\d{2}\/\d{4} 10:00/);
    // Un pedido sin OT no muestra la sección.
    await page.goto('/local/tickets/tk-1');
    await expect(page.getByRole('region', { name: 'Técnico y día' })).toHaveCount(0);
  });

  test('busca en todos sus pedidos terminados (ADR 125)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    const terminados = page.getByRole('region', { name: /Terminados/ });
    await expect(terminados.getByRole('listitem')).toHaveCount(3);
    await terminados.getByRole('link', { name: 'Ver todos' }).click();
    await expect(page).toHaveURL(/\/local\/terminados$/);
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(4);
    await page.getByLabel('Buscar').fill('heladera');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page).toHaveURL(/q=heladera/);
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1);
    await expect(page.getByText('La heladera de bebidas no enfría')).toBeVisible();
    await page.getByLabel('Buscar').fill('ascensor');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.getByText('No hay pedidos terminados con esa búsqueda.')).toBeVisible();
  });

  test('el administrador sigue entrando al panel', async ({ page }) => {
    await ingresar(page);
    await expect(page).toHaveURL(/\/admin/);
  });
});
