import { expect, test, type Page } from '@playwright/test';
import { ingresar } from './ayudas';

/** PNG de 1×1 para simular la foto del celular. */
/** El comienzo de un MP4 (caja ftyp) para simular un video corto del celular. */
const VIDEO = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.from([0, 0, 2, 0]), Buffer.from('isomiso2'), Buffer.alloc(2048)]);

const FOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

/** Las opciones son radios ocultos dentro de un label: se toca el label, como hace la persona. */
async function elegir(page: Page, nombre: string) {
  const radio = page.getByRole('radio', { name: nombre, exact: true });
  await radio.locator('xpath=ancestor::label[1]').click();
  await expect(radio).toBeChecked();
}

/** Las casillas de varias opciones (síntomas, peligros) también van ocultas dentro de un label. */
async function marcar(page: Page, nombre: string) {
  const casilla = page.getByRole('checkbox', { name: nombre, exact: true });
  await casilla.locator('xpath=ancestor::label[1]').click();
  await expect(casilla).toBeChecked();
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
    // Con el equipo ya elegido, todo el formulario a la vista (ADR 135).
    await expect(page.getByLabel(/¿Qué equipo\?/)).toHaveValue(/.+/);
    await expect(page.getByText('¿Qué pasa?')).toBeVisible();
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

  test('reporta un problema en una sola pantalla: equipo, síntomas, cómo los afecta, foto, video y contacto (ADR 131 y 135)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: 'Reportar un problema' }).click();
    // Todo a la vista, sin pasos; el local es el elegido en el portal y no se pregunta.
    await expect(page.getByRole('button', { name: 'Siguiente' })).toHaveCount(0);
    await expect(page.locator('[data-prueba="local-del-pedido"]')).toContainText('Palermo');
    await expect(page.getByLabel('¿En qué local?')).toHaveCount(0);
    // Sin contar qué pasa no deja enviar; es lo único obligatorio.
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Contá qué pasa: tocá una opción o escribilo.').first()).toBeVisible();
    await page.getByLabel(/¿Qué equipo\?/).selectOption({ label: 'Horno convector' });
    await marcar(page, 'No calienta');
    await marcar(page, 'Huele raro');
    await page.getByLabel(/Contá algo más/).fill('Se apaga solo a los 10 minutos.');
    // Cómo los afecta: la urgencia sale de las respuestas.
    await elegir(page, 'No funciona');
    await elegir(page, 'Un poco');
    await elegir(page, 'Hoy');
    await expect(page.locator('[data-prueba="urgencia-calculada"]').getByText('Alta', { exact: true })).toBeVisible();
    // Una foto y un video corto.
    await page.locator('[data-prueba="agregar-foto"]').setInputFiles({ name: 'horno.png', mimeType: 'image/png', buffer: FOTO });
    await expect(page.getByRole('button', { name: 'Quitar foto 1' })).toBeVisible();
    await page.locator('[data-prueba="agregar-video"]').setInputFiles({ name: 'no-texto.mp4', mimeType: 'video/mp4', buffer: FOTO });
    await expect(page.getByText('Ese video no se puede subir. Usá un video MP4, MOV o WebM de hasta 30 MB.')).toBeVisible();
    await page.locator('[data-prueba="agregar-video"]').setInputFiles({ name: 'horno.mp4', mimeType: 'video/mp4', buffer: VIDEO });
    await expect(page.getByRole('button', { name: 'Quitar video 1' })).toBeVisible();
    await elegir(page, 'Otro horario');
    await page.getByLabel(/¿Qué horario\?/).fill('De 15 a 18');
    // El nombre viene cargado; el teléfono es opcional, pero si se escribe se revisa.
    await expect(page.getByLabel(/^Nombre/)).not.toHaveValue('');
    await page.getByLabel(/^Teléfono/).fill('llamar');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Revisá el teléfono: números, espacios o guiones.').first()).toBeVisible();
    await page.getByLabel(/^Teléfono/).fill('11 5555-1234');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page).toHaveURL(/\/local\/tickets\/[\w-]+\?creado=1$/);
    await expect(page.getByText('El ticket se envió. Vas a ver acá cada cambio.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Horno convector – No calienta, Huele raro', level: 1 })).toBeVisible();
    const ficha = page.getByRole('region', { name: 'Lo que contó el local' });
    await expect(ficha.getByText('No funciona')).toBeVisible();
    await expect(ficha.getByText('De 15 a 18')).toBeVisible();
    await expect(ficha.getByRole('link', { name: '11 5555-1234' })).toHaveAttribute('href', 'tel:1155551234');
    const archivos = page.getByRole('region', { name: 'Fotos y archivos' });
    await expect(archivos.getByRole('img')).toHaveCount(1);
    await expect(archivos.locator('video')).toHaveCount(1);
    await expect(archivos.locator('span', { hasText: 'horno.mp4' })).toBeVisible();
    // Queda en su lista.
    await page.goto('/local/pedidos');
    await expect(page.getByRole('main').getByText('Horno convector – No calienta, Huele raro')).toBeVisible();
  });

  test('con solo escribir qué pasa ya se envía; si no es un equipo puede elegir el tipo y con peligro queda urgente (ADR 131 y 135)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/nuevo');
    // Sin tocar el equipo queda "No es un equipo o no sé cuál"; el tipo también es opcional.
    await expect(page.getByLabel(/¿Qué equipo\?/)).toHaveValue('');
    await page.getByLabel(/¿De qué tipo es\?/).selectOption({ label: 'Gas' });
    await marcar(page, 'Olor a gas');
    await expect(page.getByText('Cerrá la llave de gas, abrí puertas y ventanas, y no toques las luces ni los enchufes.')).toBeVisible();
    await expect(page.locator('[data-prueba="urgencia-calculada"]').getByText('Urgente', { exact: true })).toBeVisible();
    await expect(page.getByText('Sumá una foto de la chapita con la marca y el modelo.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('El ticket se envió. Vas a ver acá cada cambio.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Gas – Olor a gas', level: 1 })).toBeVisible();
    await expect(page.getByRole('main').getByText('Urgente').first()).toBeVisible();

    // Otro pedido solo escrito, sin tocar ninguna opción.
    await page.goto('/local/nuevo');
    await page.getByLabel(/Contá algo más/).fill('Se cayó una baldosa en la entrada');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('El ticket se envió. Vas a ver acá cada cambio.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Otro problema', level: 1 })).toBeVisible();
  });

  test('el coordinador ve lo que contó el local y el historial del equipo (ADR 131)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/tickets/tk-11');
    const ficha = page.getByRole('region', { name: 'Lo que contó el local' });
    await expect(ficha.getByText('No enfría, Pierde agua')).toBeVisible();
    await expect(ficha.getByText('Antes de abrir')).toBeVisible();
    await expect(ficha.getByRole('link', { name: '11 4567-8901' })).toBeVisible();
    const historial = page.getByRole('region', { name: 'Historial del equipo' });
    await expect(historial.getByText('La heladera de postres hace ruido')).toBeVisible();
    await expect(historial.getByText('La heladera de bebidas no enfría')).toBeVisible();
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

  test('el encargado no entra al sistema de gestión: va a su portal (ADR 134)', async ({ page }) => {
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
