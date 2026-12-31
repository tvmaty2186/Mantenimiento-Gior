/** Recorridos de punta a punta de la app de técnicos, con una captura por paso (doc 11 §13). */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { abrir } = require('./simulador.cjs');

const [carpeta, salida, solo] = process.argv.slice(2);
fs.mkdirSync(salida, { recursive: true });

/** Dibuja una firma en zigzag dentro de un recuadro. */
async function firmar(p, recuadro) {
  await recuadro.scrollIntoViewIfNeeded();
  const c = await recuadro.boundingBox();
  await p.mouse.move(c.x + c.width * 0.15, c.y + c.height * 0.6);
  await p.mouse.down();
  for (let i = 1; i <= 10; i += 1) await p.mouse.move(c.x + c.width * (0.15 + i * 0.07), c.y + c.height * (i % 2 ? 0.3 : 0.7), { steps: 3 });
  await p.mouse.up();
}
const boton = (p, nombre) => p.getByRole('button', { name: nombre, exact: true }).first();
const espera = (p, ms = 1200) => p.waitForTimeout(ms);

const RECORRIDOS = {
  /** Del inicio a una OT finalizada: abrirla, iniciarla, completar el formulario, materiales y firmas. */
  async 'ot-completa'({ p, paso }) {
    await p.goto('https://app.local/'); await espera(p, 2500);
    await paso('inicio');
    await p.getByText('Pintar pared del salón').first().click(); await espera(p, 2000);
    await paso('ot-asignada');
    await boton(p, 'Iniciar').click(); await espera(p, 2500);
    await paso('despues-de-iniciar');
    await boton(p, 'Finalizar').click(); await espera(p, 1200);
    await paso('finalizar-sin-completar');
    await p.getByRole('radio', { name: 'Sí' }).first().click(); await espera(p, 500);
    await paso('formulario-respondido');
    await boton(p, 'Agregar material').click(); await espera(p, 500);
    await p.getByLabel('Descripción').last().fill('Pintura látex blanca');
    await p.getByLabel('Cantidad').last().fill('4');
    await paso('material-escrito');
    await boton(p, 'Confirmar').click(); await espera(p, 500);
    await paso('material-confirmado');
    await p.getByLabel('Nombre de quien firma').fill('Marta Encargada');
    await firmar(p, p.getByLabel('Firma', { exact: true }).nth(0));
    await paso('firma-local');
    await boton(p, 'Finalizar').click(); await espera(p, 1500);
    await paso('finalizar-falta-algo');
    await firmar(p, p.getByLabel('Firma', { exact: true }).nth(1));
    await paso('firma-tecnico');
    await boton(p, 'Finalizar').click(); await espera(p, 2500);
    await paso('finalizada');
    await p.goBack(); await espera(p, 2000);
    await paso('inicio-despues');
  },

  /** Pausar una OT y retomarla. */
  async 'pausar'({ p, paso }) {
    await p.goto('https://app.local/'); await espera(p, 2500);
    await boton(p, 'Ver la OT →').click().catch(() => p.getByText('Ver la OT').first().click()); await espera(p, 2000);
    await boton(p, 'Iniciar').click(); await espera(p, 2500);
    await boton(p, 'Pausar').click(); await espera(p, 800);
    await paso('pide-motivo');
    await boton(p, 'Pausar la OT').click(); await espera(p, 800);
    await paso('sin-motivo');
    await p.getByLabel(/Por qué la pausás/).fill('Falta un repuesto');
    await boton(p, 'Pausar la OT').click(); await espera(p, 2500);
    await paso('pausada');
  },

  /** Pedir materiales desde el inicio: uno del pañol y otro escrito, y verlo en Mis pedidos. */
  async 'pedir-materiales'({ p, paso }) {
    await p.goto('https://app.local/'); await espera(p, 2500);
    await p.getByText('Pedir materiales').first().click(); await espera(p, 1800);
    await paso('pantalla');
    await p.getByLabel(/Qué necesitás/).first().fill('pint'); await espera(p, 600);
    await paso('sugerencias');
    await p.getByText('PIN-01 · Pintura látex blanca 4 l').click(); await espera(p, 400);
    await p.getByLabel('Cantidad').first().fill('2');
    await boton(p, 'Confirmar').click(); await espera(p, 400);
    await paso('primer-renglon');
    await boton(p, 'Agregar otro').click(); await espera(p, 400);
    await p.getByLabel(/Qué necesitás/).last().fill('Lija al agua 180');
    await p.getByLabel('Cantidad').last().fill('5');
    await paso('segundo-renglon');
    await boton(p, 'Enviar pedido').click(); await espera(p, 2500);
    await paso('enviado');
    await p.goto('https://app.local/materiales'); await espera(p, 2500);
    await paso('mis-pedidos');
  },

  /** Pedir desde una OT (ADR 200): se busca sin tilde y lo pedido queda como lista dentro de la OT; otra vez sin señal. */
  async 'pedir-desde-la-ot'({ p, paso }) {
    await p.goto('https://app.local/'); await espera(p, 2500);
    await p.getByText('Pintar pared del salón').first().click(); await espera(p, 2000);
    await boton(p, 'Iniciar').click(); await espera(p, 2500);
    const pedir = async () => { await boton(p, 'Pedir materiales').scrollIntoViewIfNeeded(); await boton(p, 'Pedir materiales').click(); await espera(p, 1800); };
    await pedir();
    await p.getByLabel(/Qué necesitás/).first().fill('termica tetrapolar'); await espera(p, 600);
    await paso('busca-sin-tilde');
    await p.getByText('TER-04 · Térmica 4x25 A tetrapolar').click(); await espera(p, 400);
    await p.getByLabel('Cantidad').first().fill('2');
    await boton(p, 'Confirmar').click(); await espera(p, 400);
    await boton(p, 'Agregar otro').click(); await espera(p, 400);
    await p.getByLabel(/Qué necesitás/).last().fill('Lija al agua 180');
    await p.getByLabel(/Observaciones/).last().fill('La gris');
    await p.getByLabel('Cantidad').last().fill('5');
    await boton(p, 'Enviar pedido').click(); await espera(p, 2500);
    await paso('vuelve-a-la-ot');
    await boton(p, 'Pedir materiales').scrollIntoViewIfNeeded(); await espera(p, 400);
    await paso('lista-en-la-ot');
    await pedir();
    await p.getByLabel(/Qué necesitás/).first().fill('Enduido');
    await p.getByLabel('Cantidad').first().fill('1');
    await p.route('**/rest/v1/rpc/pedir_materiales*', (r) => r.abort('internetdisconnected'));
    await boton(p, 'Enviar pedido').click(); await espera(p, 2500);
    await boton(p, 'Pedir materiales').scrollIntoViewIfNeeded(); await espera(p, 400);
    await paso('sin-senal');
  },

  /** Cargar una tarea en el informe diario con un material. */
  async 'informe-diario'({ p, paso }) {
    await p.goto('https://app.local/'); await espera(p, 2500);
    await p.getByText('Informe diario').first().click(); await espera(p, 2000);
    await paso('informe');
    await boton(p, 'Agregar tarea').click(); await espera(p, 1200);
    await paso('nueva-tarea');
    await p.getByRole('button', { name: /Kentucky Abasto/ }).last().click(); await espera(p, 400);
    await paso('local-elegido');
    await p.getByLabel(/Qué hiciste/).fill('Cambié el burlete de la cámara');
    await boton(p, 'Agregar material').click(); await espera(p, 400);
    await p.getByLabel('Descripción').last().fill('Burlete de goma');
    await p.getByLabel('Cantidad').last().fill('2,5');
    await boton(p, 'Confirmar').click(); await espera(p, 400);
    await paso('tarea-completa');
    await boton(p, 'Guardar tarea').click(); await espera(p, 2500);
    await paso('guardada');
  },

  /** Reportar un problema desde el informe diario y desde una OT; sin señal queda por enviar (ADR 202). */
  async 'problema'({ p, paso }) {
    await p.goto('https://app.local/'); await espera(p, 2500);
    await p.getByText('Informe diario').first().click(); await espera(p, 2000);
    await boton(p, 'Reportar un problema').scrollIntoViewIfNeeded(); await espera(p, 300);
    await paso('informe');
    await boton(p, 'Reportar un problema').click(); await espera(p, 1500);
    await paso('vacio');
    await boton(p, 'Enviar reporte').click(); await espera(p, 600);
    await paso('falta-completar');
    await p.getByRole('button', { name: /En qué local/ }).click(); await espera(p, 800);
    await paso('elegir-local');
    await p.getByRole('radio', { name: 'Kentucky Abasto' }).click(); await espera(p, 1000);
    await p.getByRole('button', { name: /Qué equipo es/ }).click(); await espera(p, 800);
    await p.getByLabel('Buscar').last().fill('freidora'); await espera(p, 400);
    await paso('elegir-equipo');
    await p.getByRole('radio', { name: /Freidora 2/ }).click(); await espera(p, 800);
    await p.getByLabel('¿Qué pasa?').fill('La llave de gas de la freidora pierde. La cerré y puse un cartel.');
    await p.getByRole('radio', { name: 'Un proveedor' }).click();
    await p.getByRole('radio', { name: 'Urgente' }).click(); await espera(p, 400);
    await paso('completo');
    await boton(p, 'Enviar reporte').click(); await espera(p, 2500);
    await paso('reportado');
    await boton(p, 'Reportar un problema').scrollIntoViewIfNeeded(); await espera(p, 300);
    await paso('en-el-informe');
    // Desde una OT, sin señal.
    await p.goto('https://app.local/'); await espera(p, 2500);
    await p.getByText('Pintar pared del salón').first().click(); await espera(p, 2000);
    await boton(p, 'Reportar un problema').scrollIntoViewIfNeeded(); await espera(p, 300);
    await paso('boton-en-la-ot');
    await boton(p, 'Reportar un problema').click(); await espera(p, 1500);
    await p.getByLabel('¿Qué pasa?').fill('Hay un caño roto atrás de la pared');
    await p.getByRole('radio', { name: 'Otro técnico' }).click();
    await paso('desde-la-ot');
    await p.route('**/rest/v1/rpc/reportar_problema*', (r) => r.abort('internetdisconnected'));
    await boton(p, 'Enviar reporte').click(); await espera(p, 2000);
    await paso('sin-senal');
  },

  /** Avisos: verlos y abrir uno. */
  async 'avisos'({ p, paso }) {
    await p.goto('https://app.local/'); await espera(p, 2500);
    await p.getByText('Avisos').first().click(); await espera(p, 2000);
    await paso('lista');
    await p.getByText('Te asignaron la OT-000014').first().click(); await espera(p, 2000);
    await paso('abierto');
  },

  /** Herramientas y entregas: confirmar lo que le dieron. */
  async 'entregas'({ p, paso }) {
    await p.goto('https://app.local/'); await espera(p, 2500);
    await p.getByText('Herramientas').first().click(); await espera(p, 2000);
    await paso('a-cargo');
    await boton(p, 'Confirmar y firmar').click(); await espera(p, 2000);
    await paso('entrega');
    await boton(p, 'Confirmar y firmar').click(); await espera(p, 800);
    await paso('sin-firma');
    await firmar(p, p.getByLabel('Firma', { exact: true }).first());
    await paso('firmando');
    await boton(p, 'Confirmar y firmar').click(); await espera(p, 2000);
    await paso('confirmada');
  },

  /** Herramientas: pedir más días de una prestada y firmar las devoluciones (una bien, una dañada). */
  async 'devolucion'({ p, paso }) {
    const aCargo = async () => {
      if (!(await p.getByText('Herramientas y EPP').first().isVisible().catch(() => false))) {
        await p.goto('https://app.local/'); await espera(p, 4000);
        await p.getByText('Herramientas').first().click(); await espera(p, 2000);
      }
    };
    await p.goto('https://app.local/'); await espera(p, 4000);
    await p.mouse.move(195, 600); await p.mouse.wheel(0, 900); await espera(p, 800);
    await paso('inicio-abajo');
    await p.getByText('Herramientas').first().click(); await espera(p, 2000);
    await paso('a-cargo');
    await p.mouse.wheel(0, 900); await espera(p, 500);
    await paso('a-cargo-abajo');
    await boton(p, 'Pedir más días').first().click(); await espera(p, 800);
    await paso('pedir-mas-dias');
    await p.getByRole('button', { name: 'Pedir más días', exact: true }).last().click(); await espera(p, 800);
    await paso('pedir-sin-elegir');
    await p.getByText('3 días más').click();
    await p.getByLabel(/Para qué la necesitás/).fill('Me falta terminar la cocina de Abasto');
    await p.getByRole('button', { name: 'Pedir más días', exact: true }).last().click(); await espera(p, 2000);
    await paso('mas-dias-pedidos');
    await aCargo();
    await boton(p, 'Firmar devolución').first().click(); await espera(p, 2000);
    await paso('devolucion-bien');
    await boton(p, 'Firmar devolución').click(); await espera(p, 1000);
    await paso('sin-firma');
    await firmar(p, p.getByLabel('Firma', { exact: true }).first());
    await boton(p, 'Firmar devolución').click(); await espera(p, 2000);
    await paso('firmada');
    await aCargo();
    await paso('queda-una');
    await boton(p, 'Firmar devolución').first().click(); await espera(p, 2000);
    await paso('devolucion-danada');
    await boton(p, 'No estoy de acuerdo').click(); await espera(p, 800);
    await paso('objetar');
    await boton(p, 'Avisar al pañol').click(); await espera(p, 800);
    await paso('objetar-vacio');
    await p.getByLabel(/Qué pasó/).fill('La escalera ya tenía el tapón roto cuando me la dieron');
    await boton(p, 'Avisar al pañol').click(); await espera(p, 2000);
    await paso('objetada');
    await aCargo();
    await paso('a-cargo-final');
  },
};

(async () => {
  const navegador = await chromium.launch();
  for (const [nombre, fn] of Object.entries(RECORRIDOS)) {
    if (solo && solo !== nombre) continue;
    const s = await abrir(navegador, carpeta);
    let n = 0;
    const paso = async (titulo) => {
      n += 1;
      const archivo = `${nombre}-${String(n).padStart(2, '0')}-${titulo}.png`;
      await s.p.screenshot({ path: path.join(salida, archivo) });
      console.log(`  ${archivo}`);
    };
    console.log(`== ${nombre}`);
    try { await fn({ ...s, paso }); } catch (e) { console.log(`  FALLÓ: ${e.message.split('\n')[0]}`); await paso('fallo'); }
    if (s.faltan.size) console.log(`  rpc sin simular: ${[...s.faltan].join(', ')}`);
    if (s.errores.length) console.log(`  errores: ${s.errores.slice(0, 3).join(' | ')}`);
    await s.p.context().close();
  }
  await navegador.close();
})();
