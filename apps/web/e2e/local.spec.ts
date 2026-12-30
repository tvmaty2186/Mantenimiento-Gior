import { expect, test, type Page } from '@playwright/test';
import { abrirMenuUsuario, abrirHistorial, ingresar, elegirOpcion } from './ayudas';

/** PNG de 1×1 para simular la foto del celular. */
const FOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

test.describe('Portal del encargado (ADR 068)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test('entra a su local y ve el inicio con botones (ADR 128)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await expect(page).toHaveURL(/\/local$/);
    await expect(page.getByRole('heading', { name: 'Palermo Soho', level: 1 })).toBeVisible();
    const inicio = page.getByRole('navigation', { name: 'Mi local' });
    for (const boton of [/^Pedidos:/, /^Técnicos:/, /^Mis equipos:/, /^Próximas visitas:/, /^Avisos:/]) {
      await expect(inicio.getByRole('link', { name: boton })).toBeVisible();
    }
    // Tomás llegó a Palermo hoy: el botón Técnicos lo dice.
    await expect(inicio.getByRole('link', { name: /^Técnicos:/ })).toContainText('1 en tu local ahora');
    // Arriba, los pedidos en curso con quién va y cuándo (ADR 181), sin "Con OT".
    const enCurso = page.getByRole('region', { name: 'Tus pedidos en curso' });
    await expect(enCurso.locator('[data-prueba="proximo"]').first()).toBeVisible();
    await expect(enCurso.getByRole('listitem')).toHaveCount(3);
    await expect(page.getByRole('main')).not.toContainText('Con OT');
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
    await expect(page).toHaveURL(/\/local\/tickets\/tk-5(#conformidad)?$/);
    await expect(page.getByRole('region', { name: /Firmá si quedó bien|Conformidad del trabajo/ })).toBeVisible();
  });

  test('ve al referente técnico y a los técnicos del local con cómo están hoy (ADR 128)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: /^Técnicos:/ }).click();
    await expect(page).toHaveURL(/\/local\/tecnicos$/);
    const referente = page.getByRole('region', { name: 'Tu coordinador' });
    await expect(referente).toContainText('Sergio Supervisor');
    await expect(referente.getByRole('link', { name: 'Llamar' })).toHaveAttribute('href', 'tel:1155550101');
    await expect(referente.getByRole('link', { name: 'WhatsApp: Sergio Supervisor' })).toHaveAttribute('href', /^https:\/\/wa\.me\/5491155550101\?text=Hola%20Sergio/);
    const tecnicos = page.getByRole('region', { name: /Técnicos del local/ });
    const tomas = tecnicos.getByRole('listitem').filter({ hasText: 'Tomás Técnico' });
    await expect(tomas).toContainText('En tu local');
    await expect(tomas).toContainText(/En tu local desde las \d{2}:\d{2}/);
    // A los técnicos no se los llama: solo WhatsApp y mientras están en turno (ADR 157; la regla se prueba en la base).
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
    await expect(page.getByLabel(/¿Qué equipo\?/)).toHaveAttribute('data-valor', /.+/);
    await expect(page.getByLabel('Contá el problema')).toBeVisible();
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

  test('reporta un problema: equipo de la lista, qué pasa, preguntas con botones, foto y contacto (ADR 135, 153, 157 y 181)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('link', { name: 'Reportar un problema' }).click();
    // Todo a la vista; el local es el elegido en el portal y no se pregunta.
    await expect(page.locator('[data-prueba="local-del-pedido"]')).toContainText('Palermo');
    // Lo que se sacó: QR, opciones de qué pasa, peligro, funciona, venta, desde cuándo y horario.
    await expect(page.getByRole('button', { name: /Escanear/ })).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('checkbox')).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('radio')).toHaveCount(0);
    // Sin escribir qué pasa no deja enviar; es lo único obligatorio.
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Escribí qué pasa.').first()).toBeVisible();
    await expect(page.getByLabel(/^Especialidad/)).toBeVisible();
    await elegirOpcion(page.getByLabel(/¿Qué equipo\?/), { label: 'Horno convector' });
    // La especialidad sale del equipo.
    await expect(page.getByLabel(/^Especialidad/)).toHaveCount(0);
    await page.getByLabel('Contá el problema').fill('Se apaga solo a los 10 minutos.');
    // La prioridad sale de las respuestas (ADR 181): sin contestar, media; si no funciona, alta.
    await expect(page.locator('[data-prueba="prioridad-calculada"]')).toContainText('Media');
    await page.getByRole('group', { name: /¿Funciona\?/ }).getByRole('button', { name: 'No', exact: true }).click();
    await expect(page.locator('[data-prueba="prioridad-calculada"]')).toContainText('Alta');
    await expect(page.locator('[data-prueba="agregar-video"]')).toHaveCount(0);
    await page.locator('[data-prueba="agregar-foto"]').setInputFiles({ name: 'horno.png', mimeType: 'image/png', buffer: FOTO });
    await expect(page.getByRole('button', { name: 'Quitar foto 1' })).toBeVisible();
    // El nombre viene cargado; el teléfono es opcional, pero si se escribe se revisa.
    await expect(page.getByLabel(/^Nombre/)).not.toHaveValue('');
    await page.getByLabel(/^Teléfono/).fill('llamar');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Revisá el teléfono: números, espacios o guiones.').first()).toBeVisible();
    await page.getByLabel(/^Teléfono/).fill('11 5555-1234');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page).toHaveURL(/\/local\/tickets\/[\w-]+\?creado=1$/);
    await expect(page.getByText('Listo, recibimos tu pedido.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Horno convector – se apaga solo a los 10 minutos.', level: 1 })).toBeVisible();
    const quePasa = page.getByRole('region', { name: 'Qué está pasando' });
    await expect(quePasa).toContainText('Todavía no asignamos técnico');
    await expect(quePasa.getByText('Alta', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Lo que contaste' })).toContainText('11 5555-1234');
    await expect(page.getByRole('region', { name: 'Lo que contaste' })).toContainText('No funciona');
    await expect(page.getByRole('region', { name: 'Fotos' }).getByRole('img')).toHaveCount(1);
    // Puede escribirle a su coordinador, con el pedido ya nombrado.
    const wsp = quePasa.getByRole('list', { name: 'Escribir por WhatsApp' }).getByRole('link', { name: 'WhatsApp: Sergio Supervisor' });
    await expect(wsp).toHaveAttribute('href', /^https:\/\/wa\.me\/5491155550101\?text=.*TK-\d{6}.*Horno/);
    await page.goto('/local/pedidos');
    await expect(page.getByRole('main').getByText('Horno convector – Se apaga solo a los 10 minutos.')).toBeVisible();
  });

  test('escribe el equipo a mano con su especialidad, o solo cuenta el problema (ADR 157)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/nuevo');
    await elegirOpcion(page.getByLabel(/¿Qué equipo\?/), { label: 'No está en la lista, lo escribo' });
    await page.getByLabel(/Escribí qué equipo es/).fill('Anafe de la barra');
    await elegirOpcion(page.getByLabel(/^Especialidad/), { label: 'Gas' });
    await page.getByLabel('Contá el problema').fill('Pierde gas');
    await page.getByRole('group', { name: /¿Hay peligro\?/ }).getByRole('button', { name: 'Sí', exact: true }).click();
    await page.getByRole('button', { name: 'Olor a gas' }).click();
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByRole('heading', { name: 'Anafe de la barra – pierde gas', level: 1 })).toBeVisible();
    await expect(page.getByRole('main').getByText('Urgente').first()).toBeVisible();

    await page.goto('/local/nuevo');
    await page.getByLabel('Contá el problema').fill('Se cayó una baldosa en la entrada');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByRole('heading', { name: 'Se cayó una baldosa en la entrada', level: 1 })).toBeVisible();
  });

  test('el coordinador ve lo que contó el local y el historial del equipo (ADR 131)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/tickets/tk-11');
    const ficha = page.getByRole('region', { name: 'Lo que contó el local' });
    await expect(ficha.getByText('No enfría, Pierde agua')).toBeVisible();
    await expect(ficha.getByText('Antes de abrir')).toBeVisible();
    await expect(ficha.getByRole('link', { name: '11 4567-8901' })).toBeVisible();
    const historial = await abrirHistorial(page, 'Historial del equipo');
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
    // Tarjetas (ADR 182): "Trabajo nuevo" y "Asignamos a Tomás" del mismo trabajo son un solo aviso.
    await expect(page.getByRole('listitem').filter({ hasText: 'OT-000001' })).toHaveCount(1);
    await page.getByRole('link', { name: 'Asignamos a Tomás Técnico: Freidora no calienta', exact: true }).click();
    await expect(page).toHaveURL(/\/local\/tickets\/tk-6$/);
    await page.goto('/local/avisos');
    await page.getByRole('link', { name: 'Mis avisos' }).click();
    await expect(page).toHaveURL(/\/local\/avisos\/configurar$/);
    await page.getByLabel('Me escriben en un pedido').uncheck();
    await expect(page.getByRole('status').getByText('Guardado')).toBeVisible();
    await page.getByLabel('Me escriben en un pedido').check();
    await expect(page.getByRole('status').getByText('Guardado')).toBeVisible();
    await abrirMenuUsuario(page);
    await page.getByRole('link', { name: 'Mi legajo' }).first().click();
    await expect(page).toHaveURL(/\/local\/mi-legajo$/);
    await expect(page.getByRole('heading', { name: 'Mi legajo', level: 1 })).toBeVisible();
    // Sigue con la barra del portal y con Buscar actualizaciones al pie.
    await expect(page.getByRole('button', { name: 'Buscar actualizaciones' })).toBeVisible();
    // Si entra por la dirección del panel, va a la del portal.
    await page.goto('/admin/mi-legajo');
    await expect(page).toHaveURL(/\/local\/mi-legajo$/);
  });

  test('ve qué técnico va y qué día, arriba de todo (ADR 125 y 181)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/pedidos');
    const tarjeta = page.getByRole('link', { name: /La freidora derecha no llega a temperatura/ });
    await expect(tarjeta.locator('[data-prueba="proximo"]')).toContainText(/Tomás (va|tenía que ir) .*10:00/);
    await tarjeta.click();
    const quePasa = page.getByRole('region', { name: 'Qué está pasando' });
    await expect(quePasa).toContainText('Tomás Técnico');
    await expect(quePasa).toContainText(/Tomás (va|tenía que ir) .*10:00/);
    await expect(quePasa).toContainText('Técnico asignado');
    // Un pedido sin técnico lo dice, en vez de no mostrar nada.
    await page.goto('/local/tickets/tk-1');
    await expect(page.getByRole('region', { name: 'Qué está pasando' })).toContainText('Todavía no asignamos técnico');
    await expect(page.getByRole('main')).not.toContainText('Paso 1 de 5');
  });

  test('mi legajo del encargado no tiene datos de técnico (ADR 181)', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/mi-legajo');
    await expect(page.getByText('Cambiar contraseña').first()).toBeVisible();
    for (const t of ['Vehículo a cargo', 'Ropa de trabajo', 'Sector']) await expect(page.getByRole('main').getByText(t, { exact: true })).toHaveCount(0);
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
