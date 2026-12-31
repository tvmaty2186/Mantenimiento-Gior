/**
 * Revisión del portal del encargado tarea por tarea (doc 11 §13, ADR 199): hace cada tarea como el encargado,
 * en el celular (390 px), y saca una captura por paso. Usa el panel en modo demo: no toca producción.
 *
 * Uso (con el panel demo andando, ver CLAUDE.md):
 *   node revision/portal.cjs http://127.0.0.1:3000 <carpeta de capturas> [recorrido]
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const [base = 'http://127.0.0.1:3000', salida = 'capturas-portal', solo] = process.argv.slice(2);
const FOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');
const espera = (p, ms = 800) => p.waitForTimeout(ms);
const boton = (p, nombre) => p.getByRole('button', { name: nombre, exact: true }).first();
const enlace = (p, nombre) => p.getByRole('link', { name: nombre }).first();

async function ingresar(p, email) {
  await p.goto(`${base}/ingresar`);
  await p.locator('input[name="email"]').fill(email);
  await p.locator('input[name="contrasena"]').fill('demo1234');
  await p.locator('button[type="submit"]').click();
  await p.waitForURL((u) => !u.pathname.startsWith('/ingresar'));
  if (!p.url().includes('/local')) await p.goto(`${base}/local`);
  await espera(p, 1200);
}

/** Firma en zigzag dentro del recuadro. */
async function firmar(p, recuadro) {
  await recuadro.scrollIntoViewIfNeeded();
  const c = await recuadro.boundingBox();
  await p.mouse.move(c.x + c.width * 0.1, c.y + c.height * 0.6);
  await p.mouse.down();
  for (let i = 1; i <= 12; i += 1) await p.mouse.move(c.x + c.width * (0.1 + i * 0.06), c.y + c.height * (i % 2 ? 0.3 : 0.7), { steps: 2 });
  await p.mouse.up();
}

const RECORRIDOS = {
  /** Reportar un problema: primero mal (sin contar, teléfono raro) y después bien; verlo en Pedidos. */
  async 'reportar'({ p, paso }) {
    await ingresar(p, 'encargado@demo.gior');
    await paso('inicio', { completa: true });
    await enlace(p, 'Reportar un problema').click(); await espera(p, 1500);
    await paso('pantalla', { completa: true });
    await boton(p, 'Enviar pedido').click(); await espera(p);
    await paso('enviar-vacio');
    const equipo = p.getByLabel(/¿Qué equipo\?/);
    await equipo.click(); await espera(p, 500);
    await paso('lista-equipos');
    await p.keyboard.type('freidora'); await espera(p, 500);
    await paso('buscar-equipo');
    await p.getByRole('option', { name: /Freidora/ }).first().click(); await espera(p, 600);
    await paso('equipo-con-pedido');
    await equipo.click(); await espera(p, 400);
    await p.keyboard.type('horno'); await espera(p, 400);
    await p.getByRole('option', { name: /Horno convector/ }).first().click(); await espera(p, 400);
    await p.getByLabel('Contá el problema').fill('Se apaga solo a los 10 minutos.');
    await paso('corregido');
    await p.getByLabel(/^Prioridad/).click(); await espera(p, 400);
    await paso('prioridad');
    await p.getByRole('option', { name: 'Alta', exact: true }).click(); await espera(p, 300);
    await p.locator('[data-prueba="agregar-foto"]').setInputFiles({ name: 'horno.png', mimeType: 'image/png', buffer: FOTO }); await espera(p, 600);
    await p.getByLabel(/^Teléfono/).fill('llamar');
    await boton(p, 'Enviar pedido').click(); await espera(p);
    await paso('telefono-mal', { completa: true });
    await p.getByLabel(/^Teléfono/).fill('11 5555-1234');
    await boton(p, 'Enviar pedido').click(); await p.waitForURL(/creado=1/); await espera(p, 1200);
    await paso('enviado', { completa: true });
    await enlace(p, 'Ver mis pedidos').click(); await espera(p, 1200);
    await paso('mis-pedidos', { completa: true });
  },

  /** Firmar un trabajo terminado: sin firma, con problema sin contar, y bien. */
  async 'firmar'({ p, paso }) {
    await ingresar(p, 'encargado@demo.gior');
    await paso('inicio');
    await enlace(p, /Firmar ahora/).click(); await espera(p, 1500);
    await paso('tarjeta-firma');
    const tarjeta = p.getByRole('region', { name: /Firmá si quedó bien/ });
    await tarjeta.getByRole('button', { name: 'Firmar', exact: true }).click(); await espera(p);
    await paso('sin-firma');
    await tarjeta.getByRole('button', { name: /Hay un problema/ }).click().catch(() => tarjeta.getByText('Hay un problema').click());
    await espera(p, 400);
    await paso('hay-un-problema');
    await tarjeta.getByRole('button', { name: 'Firmar', exact: true }).click(); await espera(p);
    await paso('problema-sin-contar');
    await tarjeta.getByRole('button', { name: /Quedó bien/ }).click().catch(() => tarjeta.getByText('Quedó bien').click());
    await firmar(p, tarjeta.getByRole('img', { name: 'Tu firma' }));
    await paso('firmando');
    await tarjeta.getByRole('button', { name: 'Firmar', exact: true }).click(); await espera(p, 2000);
    await paso('firmado', { completa: true });
  },

  /** Pedido terminado sin firma: ¿Quedó bien? Reabrir sin motivo y después cerrar. */
  async 'quedo-bien'({ p, paso }) {
    await ingresar(p, 'encargado@demo.gior');
    await p.goto(`${base}/local/tickets/tk-2`); await espera(p, 1500);
    await paso('pedido', { completa: true });
    const seccion = p.getByRole('region', { name: /¿Quedó bien\?/ });
    await seccion.scrollIntoViewIfNeeded().catch(() => {});
    await paso('quedo-bien');
    await seccion.getByRole('button', { name: 'Reabrir' }).first().click(); await espera(p, 600);
    await paso('reabrir');
    await seccion.getByRole('button', { name: 'Reabrir' }).last().click(); await espera(p);
    await paso('reabrir-sin-motivo');
    await seccion.getByRole('button', { name: /Cancelar|Volver/ }).first().click().catch(() => {});
    await espera(p, 400);
    await seccion.getByRole('button', { name: 'Cerrar pedido' }).click(); await espera(p, 1500);
    await paso('cerrado', { completa: true });
  },

  /** Seguir un pedido: estado, quién va, WhatsApp, charla y fotos. */
  async 'seguir-pedido'({ p, paso }) {
    await ingresar(p, 'encargado@demo.gior');
    await enlace(p, /^Pedidos:/).click(); await espera(p, 1200);
    await paso('pedidos', { completa: true });
    await enlace(p, /La freidora derecha no llega a temperatura/).click(); await espera(p, 1500);
    await paso('pedido', { completa: true });
  },

  /** Técnicos, equipos (y reportar desde la ficha), visitas. */
  async 'mi-local'({ p, paso }) {
    await ingresar(p, 'encargado@demo.gior');
    await enlace(p, /^Técnicos:/).click(); await espera(p, 1200);
    await paso('tecnicos', { completa: true });
    await p.goBack(); await espera(p, 800);
    await enlace(p, /^Mis equipos:/).click(); await espera(p, 1200);
    await paso('equipos', { completa: true });
    await p.getByRole('main').getByRole('link').filter({ hasText: /Horno|Heladera|Freidora/ }).first().click(); await espera(p, 1200);
    await paso('ficha-equipo', { completa: true });
    await enlace(p, 'Reportar un problema').click(); await espera(p, 1500);
    await paso('reportar-desde-ficha');
    await p.goto(`${base}/local`); await espera(p, 1000);
    await enlace(p, /^Próximas visitas:/).click(); await espera(p, 1200);
    await paso('visitas', { completa: true });
  },

  /** Avisos: campanita, lista, abrir uno, configurar. */
  async 'avisos'({ p, paso }) {
    await ingresar(p, 'encargado@demo.gior');
    await p.getByRole('button', { name: /Avisos|Últimos avisos|campanita/i }).first().click().catch(() => {});
    await espera(p, 800);
    await paso('campanita');
    await p.keyboard.press('Escape');
    await enlace(p, /^Avisos/).click(); await espera(p, 1200);
    await paso('avisos', { completa: true });
    await p.getByRole('main').getByRole('listitem').first().getByRole('link').first().click(); await espera(p, 1500);
    await paso('aviso-abierto');
    await p.goto(`${base}/local/avisos/configurar`); await espera(p, 1200);
    await paso('configurar', { completa: true });
  },

  /** Coordinador regional: cambiar de local. */
  async 'cambiar-local'({ p, paso }) {
    await ingresar(p, 'supervisor@demo.gior');
    await paso('inicio');
    await enlace(p, 'Cambiar local').click(); await espera(p, 1200);
    await paso('elegir', { completa: true });
    await p.getByRole('main').getByRole('link', { name: /Belgrano/ }).first().click(); await espera(p, 1500);
    await paso('otro-local');
  },
};

(async () => {
  fs.mkdirSync(salida, { recursive: true });
  const navegador = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
  for (const [nombre, fn] of Object.entries(RECORRIDOS)) {
    if (solo && solo !== nombre) continue;
    const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires' });
    const p = await ctx.newPage();
    const errores = [];
    p.on('pageerror', (e) => errores.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text().slice(0, 300)); });
    let n = 0;
    const paso = async (titulo, { completa = false } = {}) => {
      n += 1;
      const archivo = `${nombre}-${String(n).padStart(2, '0')}-${titulo}.png`;
      await p.screenshot({ path: path.join(salida, archivo), fullPage: completa });
      console.log(`  ${archivo}`);
    };
    console.log(`== ${nombre}`);
    try { await fn({ p, paso }); } catch (e) { console.log(`  FALLÓ: ${e.message.split('\n')[0]}`); await paso('fallo'); }
    if (errores.length) console.log(`  errores: ${errores.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  await navegador.close();
})();
