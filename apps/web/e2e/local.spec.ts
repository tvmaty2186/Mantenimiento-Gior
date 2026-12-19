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

  test('entra a su local y ve el inicio con botones (ADR 128)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await expect(page).toHaveURL(/\/local$/);
    await expect(page.getByRole('heading', { name: 'Palermo Soho', level: 1 })).toBeVisible();
    const inicio = page.getByRole('navigation', { name: 'Mi local' });
    for (const boton of [/^Pedidos:/, /^Técnicos:/, /^Mis equipos:/, /^Próximas visitas:/, /^Avisos:/, /^Mi legajo:/]) {
      await expect(inicio.getByRole('link', { name: boton })).toBeVisible();
    }
    // Tomás llegó a Palermo hoy: el botón Técnicos lo dice.
    await expect(inicio.getByRole('link', { name: /^Técnicos:/ })).toContainText('1 en tu local ahora');
    // Con un solo local no hay "Cambiar local".
    await expect(page.getByRole('link', { name: 'Cambiar local' })).toHaveCount(0);
  });

  test('en Pedidos ve lo que tiene para firmar y sus pedidos abiertos', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: /^Pedidos:/ }).click();
    await expect(page).toHaveURL(/\/local\/pedidos$/);
    await expect(page.getByRole('heading', { name: 'Pedidos', level: 1 })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Abiertos' }).getByText('Pierde agua la bacha de la cocina')).toBeVisible();
    // No ve pedidos de otros locales.
    await expect(page.getByText('Belgrano')).toHaveCount(0);
    // La OT de la cámara espera la firma (si otra prueba ya la firmó, queda en Abiertos).
    const firmar = page.getByRole('link', { name: /^Para firmar/ });
    if (await firmar.count()) await firmar.click();
    const camara = page.getByRole('link', { name: /La puerta de la cámara no cierra/ });
    await camara.click();
    await expect(page).toHaveURL(/\/local\/tickets\/tk-5$/);
    await expect(page.getByRole('region', { name: 'Conformidad del trabajo' })).toBeVisible();
  });

  test('ve al referente técnico y a los técnicos del local con cómo están hoy (ADR 128)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: /^Técnicos:/ }).click();
    await expect(page).toHaveURL(/\/local\/tecnicos$/);
    const referente = page.getByRole('region', { name: 'Referente técnico' });
    await expect(referente).toContainText('Sergio Supervisor');
    await expect(referente.getByRole('link', { name: 'Llamar' })).toHaveAttribute('href', 'tel:1155550101');
    await expect(referente.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', 'https://wa.me/5491155550101');
    const tecnicos = page.getByRole('region', { name: /Técnicos del local/ });
    const tomas = tecnicos.getByRole('listitem').filter({ hasText: 'Tomás Técnico' });
    await expect(tomas).toContainText('En tu local');
    await expect(tomas).toContainText(/Llegó a las \d{2}:\d{2}/);
    // De los técnicos no se muestra el teléfono.
    await expect(tecnicos.getByRole('link', { name: 'Llamar' })).toHaveCount(0);
  });

  test('ve sus equipos, filtra los que tienen problemas y reporta desde la ficha (ADR 128)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: /^Mis equipos:/ }).click();
    await expect(page).toHaveURL(/\/local\/equipos$/);
    await expect(page.getByRole('main').getByText('Horno convector')).toBeVisible();
    await page.getByRole('link', { name: /^Con problemas/ }).click();
    await expect(page).toHaveURL(/ver=problemas/);
    await expect(page.getByRole('main').getByText('Freidora doble')).toBeVisible();
    await expect(page.getByRole('main').getByText('Horno convector')).toHaveCount(0);
    await page.getByRole('link', { name: /Freidora doble/ }).click();
    await expect(page.getByRole('heading', { name: 'Freidora doble', level: 1 })).toBeVisible();
    await expect(page.getByRole('region', { name: /Pedidos de este equipo/ })).toContainText('La freidora derecha no llega a temperatura');
    await page.getByRole('link', { name: 'Reportar un problema' }).click();
    await expect(page).toHaveURL(/\/local\/nuevo\?equipo=/);
    await expect(page.getByLabel('¿Qué pasa?')).toBeVisible();
    await expect(page.getByLabel('¿Qué equipo?')).toHaveValue(/.+/);
  });

  test('ve las próximas visitas del local (ADR 128)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: /^Próximas visitas:/ }).click();
    await expect(page).toHaveURL(/\/local\/visitas$/);
    await expect(page.getByRole('heading', { name: 'Próximas visitas', level: 1 })).toBeVisible();
    await expect(page.getByRole('main').getByText('Tomás Técnico').first()).toBeVisible();
  });

  test('el supervisor regional cambia de local (ADR 128)', async ({ page }) => {
    await ingresar(page, 'supervisor@demo.gior');
    // Hace recorridas en el panel; Mi local lo abre desde la dirección del portal. Arranca en el primero por nombre.
    await page.goto('/local');
    await expect(page.getByRole('heading', { name: 'Belgrano', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Cambiar local' }).click();
    await expect(page).toHaveURL(/\/local\/elegir$/);
    await page.getByRole('link', { name: /Palermo Soho/ }).click();
    await expect(page).toHaveURL(/\/local$/);
    await expect(page.getByRole('heading', { name: 'Palermo Soho', level: 1 })).toBeVisible();
    // Sus pedidos son los de Palermo.
    await page.getByRole('link', { name: /^Pedidos:/ }).click();
    await expect(page.getByText('Pierde agua la bacha de la cocina')).toBeVisible();
    await expect(page.getByText('Salta la térmica del tablero')).toHaveCount(0);
    // Queda elegido.
    await page.goto('/local');
    await expect(page.getByRole('heading', { name: 'Palermo Soho', level: 1 })).toBeVisible();
  });

  test('reporta un problema con el equipo, la urgencia y una foto', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: 'Reportar un problema' }).click();
    // Todo el formulario a la vista, sin pasos (ADR 131): el equipo es opcional.
    await expect(page.getByLabel('¿Qué pasa?')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Siguiente' })).toHaveCount(0);
    await page.getByLabel('¿Qué equipo?').selectOption({ label: 'Horno convector' });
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
    await page.goto('/local/pedidos');
    await expect(page.getByRole('main').getByText('El horno no calienta')).toBeVisible();
  });

  test('si no sabe qué equipo es, igual lo puede reportar', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/nuevo');
    // Sin tocar el equipo: queda "No sé cuál es".
    await expect(page.getByLabel('¿Qué equipo?')).toHaveValue('');
    await page.getByLabel('¿Qué pasa?').fill('Hay olor a gas en la cocina');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('El ticket se envió. Vas a ver acá cada cambio.')).toBeVisible();
  });

  test('avisos y mi legajo se abren sin salir del portal (ADR 125)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: /^Avisos/ }).first().click();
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
    await page.getByRole('link', { name: 'Mi legajo' }).first().click();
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
    await page.goto('/local/pedidos');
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
    await page.goto('/local/pedidos');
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

  test('el encargado no entra al sistema de gestión: va a su portal (ADR 132)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/local$/);
    await page.goto('/admin/usuarios');
    await expect(page).toHaveURL(/\/local$/);
    await page.goto('/admin/tickets/tk-1');
    await expect(page).toHaveURL(/\/local\/tickets\/tk-1$/);
    await page.goto('/admin/avisos');
    await expect(page).toHaveURL(/\/local\/avisos$/);
  });

  test('el administrador sigue entrando al panel', async ({ page }) => {
    await ingresar(page);
    await expect(page).toHaveURL(/\/admin/);
  });
});
