/**
 * Simulador para revisar la app de técnicos de punta a punta, sin celular y sin tocar producción (doc 11 §13).
 * La app compilada para web habla con una "base" falsa que vive en memoria y cambia con lo que se hace (iniciar,
 * finalizar, pedir, cargar una tarea), así el recorrido avanza como en la realidad.
 *
 * Uso:
 *   EXPO_PUBLIC_SUPABASE_URL=https://falso.supabase.test EXPO_PUBLIC_SUPABASE_ANON_KEY=clave-falsa-de-la-revision-0000 \
 *     npx expo export --platform web --output-dir <carpeta>
 *   node revision/recorridos.cjs <carpeta> <carpeta de capturas>
 */
const ARTICULOS = [{ id: 'art1', codigo: 'PIN-01', nombre: 'Pintura látex blanca 4 l', categoria: 'insumo', unidad: 'u', foto_archivo_id: null }, { id: 'art2', codigo: 'ROD-01', nombre: 'Rodillo 22 cm', categoria: 'herramienta', unidad: 'u', foto_archivo_id: null }, { id: 'art3', codigo: 'TER-04', nombre: 'Térmica 4x25 A tetrapolar', categoria: 'repuesto', unidad: 'u', foto_archivo_id: null }];
const fs = require('fs');
const path = require('path');

const HOY = new Date();
const dia = (d) => { const x = new Date(HOY); x.setDate(x.getDate() + d); return x; };
const iso = (d, h = 13) => { const x = dia(d); x.setUTCHours(h, 0, 0, 0); return x.toISOString(); };
const fecha = (d) => dia(d).toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const JWT = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp: 4102444800, role: 'authenticated' })}.x`;
const SESION = {
  access_token: JWT, refresh_token: 'r', expires_in: 3600, expires_at: 4102444800, token_type: 'bearer',
  user: { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'tecnico@demo.gior', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
};

const FORM = { version_esquema: 1, secciones: [{ id: 's1', titulo: 'Trabajo', campos: [
  { id: 'c1', tipo: 'si_no', etiqueta: '¿Quedó funcionando?', obligatorio: true, config: {} },
  { id: 'c2', tipo: 'imagen', etiqueta: 'Foto de cómo quedó', obligatorio: false, config: { max: 3, origen: ['camara', 'galeria'] } },
] }] };

function estadoInicial() {
  const local = (n) => ({ nombre: n, direccion: 'Av. Corrientes 3247', lat: -34.6, lng: -58.41 });
  return {
    ots: [
      { id: '00000000-0000-4000-8000-000000000001', numero: 13, titulo: 'Pintar pared del salón', descripcion: 'La pared del fondo tiene humedad y manchas. Lijar y pintar.', estado: 'asignada', prioridad: 'media', tipo: 'correctivo', programada_para: iso(0, 13), vence_en: null, version: 1, locales: local('Kentucky Abasto'), finalizada_en: null, archivos: [{ id: 'a1', nombre: 'pared.jpg', tipo_mime: 'image/jpeg', fecha: iso(-1) }] },
      { id: '00000000-0000-4000-8000-000000000002', numero: 14, titulo: 'Freidora no calienta', descripcion: 'La freidora 2 no llega a temperatura.', estado: 'asignada', prioridad: 'alta', tipo: 'correctivo', programada_para: iso(0, 17), vence_en: null, version: 1, locales: local('Sbarro Caballito'), finalizada_en: null, archivos: [] },
    ],
    historial: {},
    solicitudes: [{ id: 's1', numero: 8, categoria: 'repuesto', estado: 'para_retirar', urgente: false, creado_en: iso(-2), solicitud_items: [{ id: 'si1', descripcion: 'Termostato 300 °C', observaciones: null, cantidad: 1, unidad: 'u', orden: 1 }] }],
    tareas: [],
    herramientas: [
      { id: 'h1', modalidad: 'prestamo', entregada_en: iso(-3), devolucion_prevista_en: iso(1, 21), pide_hasta: null, pide_motivo: null, herramientas: { codigo: 'TAL-03', nombre: 'Taladro percutor', foto_archivo_id: null } },
      { id: 'h2', modalidad: 'asignacion', entregada_en: iso(-30), devolucion_prevista_en: null, pide_hasta: null, pide_motivo: null, herramientas: { codigo: 'MUL-01', nombre: 'Multímetro', foto_archivo_id: null } },
    ],
    devoluciones: [
      { id: 'd1', herramienta: 'Amoladora 115 mm', como: 'Volvió bien', bien: true, devuelta_en: iso(0, 12), recibio: 'Pañol central' },
      { id: 'd2', herramienta: 'Escalera 6 escalones', como: 'Dañada. Le falta un tapón de goma', bien: false, devuelta_en: iso(0, 12), recibio: 'Pañol central' },
    ],
    entregas: [{ id: 'e1', tipo: 'articulos', devolver_antes: null, retira_en: null, numero: 21, nota: null, creado_en: iso(-1), entrega: 'Pañol central', items: [{ nombre: 'Guantes de nitrilo', observaciones: 'Talle L', cantidad: 2, unidad: 'par' }] }],
    avisos: [
      { id: 'n1', empresa_id: 'e1', tipo: 'ot.asignada', titulo: 'Te asignaron la OT-000014', cuerpo: 'Freidora no calienta · Sbarro Caballito', entidad: 'ordenes_trabajo', entidad_id: '00000000-0000-4000-8000-000000000002', enlace: null, leida_en: null, creado_en: new Date(Date.now() - 20 * 60_000).toISOString() },
    ],
    // Un problema de ayer que ya tiene OT y uno del local que ya está avisado (ADR 202).
    problemas: [{ id: 'k0', numero: 30, titulo: 'El tablero de la cocina está recalentado', descripcion: 'Conviene que lo vea un electricista.', local: 'Sbarro Caballito', equipo: null, urgencia: 'alta', hace_falta: 'otro_tecnico', estado: 'convertido_en_ot', motivo: null, ot_numero: 22, creado_en: iso(-1), de_antes: true }],
    llamadas: [],
  };
}

function crear(est) {
  const sigNum = () => Math.max(0, ...est.solicitudes.map((s) => s.numero)) + 1;
  const rpc = {
    resumen_app: () => ({ avisos: est.avisos.filter((a) => !a.leida_en).length, auditorias: 0, entregas: est.entregas.length, devoluciones: est.devoluciones.length, herramientas_vencidas: 0, epp_a_reponer: 0, pedidos_para_retirar: est.solicitudes.filter((s) => s.estado === 'para_retirar').length, locales: 2, turno_hoy: { nombre: 'Mañana', sigla: 'M', color: '#1d4ed8', tipo: 'trabajo', inicio: iso(0, 11), fin: iso(0, 19) }, vehiculo: null }),
    // Los permisos del rol Técnico de Gior (31/12/2026).
    mis_permisos: () => ['agenda.ver', 'cuadrillas.gestionar', 'entregas.ver', 'equipos.ver', 'formularios.ver', 'herramientas.ver', 'informe_diario.cargar', 'informe_diario.ver', 'locales.ver', 'ordenes.ejecutar', 'ordenes.ver', 'solicitudes.crear', 'solicitudes.ver', 'turnos.ver'].map((permiso) => ({ permiso })),
    mi_perfil: () => ({ nombre: 'Tomás', apellido: 'Técnico', telefono: null, empresa: 'Gior', rol: 'Técnico', desde: '2026-01-01', vigente: true, credencial: 'x', especialidades: [], locales: [], foto: null }),
    mi_seguimiento: () => ({ seguir: false }),
    mis_locales: () => [{ id: 'l1', nombre: 'Kentucky Abasto', marca: 'Kentucky', direccion: 'Av. Corrientes 3247', localidad: 'CABA', lat: -34.6, lng: -58.41 }, { id: 'l2', nombre: 'Sbarro Caballito', marca: 'Sbarro', direccion: 'Rivadavia 5000', localidad: 'CABA', lat: -34.62, lng: -58.44 }],
    mis_turnos: () => [],
    mi_cuadrilla: () => null,
    mi_vehiculo: () => null,
    cambiar_estado_ot_app: (a) => {
      const o = est.ots.find((x) => x.id === a.p_ot);
      const hacia = { iniciar: 'en_curso', pausar: 'pausada', reanudar: 'en_curso', finalizar: 'finalizada' }[a.p_estado] ?? a.p_estado;
      (est.historial[o.id] ??= []).push({ id: `h${Date.now()}`, de: o.estado, a: hacia, motivo: a.p_motivo, fecha: new Date().toISOString(), por: 'Tomás Técnico' });
      o.estado = hacia; o.version += 1;
      return null;
    },
    sincronizar_estado_ot: (a) => { rpc.cambiar_estado_ot_app(a); return { estado: 'aplicada' }; },
    epp_tecnicos: () => [],
    finalizar_ot_app: (a) => {
      const o = est.ots.find((x) => x.id === a.p_ot);
      (est.historial[o.id] ??= []).push({ id: `h${Date.now()}`, de: o.estado, a: 'finalizada', motivo: null, fecha: new Date().toISOString(), por: 'Tomás Técnico' });
      o.estado = 'finalizada'; o.version += 1; o.finalizada_en = new Date().toISOString();
      est.llamadas.push({ finalizar: a });
      return { estado: 'aplicada' };
    },
    ficha_ot_app: (a) => {
      const o = est.ots.find((x) => x.id === a.p_ot);
      return { atencion: 'programada', especialidad: 'Pintura', creada_en: iso(-1), iniciada_en: null, finalizada_en: o.finalizada_en, tecnicos: [{ nombre: 'Tomás Técnico', principal: true }], comentarios: [], historial: est.historial[o.id] ?? [], ticket_id: null, mensajes: [], archivos: o.archivos };
    },
    materiales_entregados_ot: () => [],
    pedido_de_ot: () => null,
    guardar_respuesta_formulario: () => 2,
    catalogo_solicitudes: () => ARTICULOS,
    pedir_materiales: (a) => {
      const id = `s${Date.now()}`;
      est.solicitudes.unshift({ id, numero: sigNum(), categoria: a.p_categoria, ot_id: a.p_ot ?? null, estado: 'en_panol', urgente: a.p_urgente, creado_en: new Date().toISOString(), solicitud_items: a.p_items.map((i, n) => ({ id: `${id}-${n}`, descripcion: i.descripcion ?? ARTICULOS.find((x) => x.id === i.articulo_id)?.nombre ?? 'Artículo del pañol', observaciones: i.observaciones, cantidad: i.cantidad, unidad: i.unidad ?? 'u', orden: n })) });
      est.llamadas.push({ pedir: a });
      return id;
    },
    cantidades_de_solicitudes: () => [],
    informe_diario: (a) => ({
      fecha: a.p_fecha, tecnico: 'Tomás Técnico',
      tareas: est.tareas.filter((t) => t.fecha === a.p_fecha),
      ordenes: est.ots.filter((o) => o.programada_para?.slice(0, 10) === a.p_fecha).map((o) => ({ id: o.id, numero: o.numero, titulo: o.titulo, tipo: o.tipo, origen: 'manual', estado: o.estado, local: o.locales.nombre, de_ticket: false, programada_para: o.programada_para, iniciada_en: null, finalizada_en: o.finalizada_en })),
      visitas: [], materiales: [], solicitudes: [], cuadrillas: [],
      problemas: est.problemas.filter((x) => (x.creado_en.slice(0, 10) === a.p_fecha) || a.p_fecha === fecha(0)),
    }),
    problemas_abiertos_del_local: () => [{ id: 'k9', numero: 28, titulo: 'Freidora 2 – no llega a temperatura', equipo_id: 'q2', tipo: 'local', estado: 'abierto', creado_en: iso(-1) }],
    reportar_problema: (a) => {
      const id = `k${Date.now()}`;
      est.problemas.unshift({ id, numero: 31, titulo: a.p_titulo, descripcion: a.p_descripcion, local: 'Kentucky Abasto', equipo: null, urgencia: a.p_urgencia, hace_falta: a.p_hace_falta, estado: 'abierto', motivo: null, ot_numero: null, creado_en: new Date().toISOString(), de_antes: false });
      est.llamadas.push({ problema: a });
      return id;
    },
    entregas_para_confirmar: () => est.entregas,
    confirmar_entrega: (a) => { est.entregas = est.entregas.filter((e) => e.id !== a.p_entrega && e.id !== a.p_id); return null; },
    devoluciones_para_firmar: () => est.devoluciones,
    firmar_devolucion: (a) => { est.devoluciones = est.devoluciones.filter((d) => d.id !== a.p_asignacion); return null; },
    objetar_devolucion: (a) => { est.llamadas.push({ objecion: a }); est.devoluciones = est.devoluciones.filter((d) => d.id !== a.p_asignacion); return null; },
    pedir_mas_dias: (a) => { const h = est.herramientas.find((x) => x.id === a.p_asignacion); if (h) { h.pide_hasta = `${a.p_hasta}T21:00:00Z`; /* la base le pone la hora del plazo (18:00 de Argentina) */ h.pide_motivo = a.p_motivo; } return null; },
    confirmar_lectura_notificacion: () => null,
    reportar_error: (a) => { est.llamadas.push({ error: a }); return null; },
  };
  const tabla = (nombre, url, metodo, cuerpo) => {
    const q = new URL(url).searchParams;
    const id = (q.get('id') ?? '').replace('eq.', '');
    if (nombre === 'empresas') return [{ id: 'e1', nombre: 'Gior', usa_stock: false }];
    if (nombre === 'terminos_aceptaciones') return [{ id: 't1' }];
    if (nombre === 'ordenes_trabajo') return id ? est.ots.filter((o) => o.id === id).map((o) => ({ ...o, local_id: 'l1', ot_equipos: [] })) : est.ots;
    if (nombre === 'ot_formularios') return [{ id: 'v1', formularios: { nombre: 'Trabajo realizado' }, formulario_versiones: { definicion: FORM } }];
    if (nombre === 'solicitudes') {
      const ot = q.get('ot_id')?.replace('eq.', '');
      return ot ? est.solicitudes.filter((s) => s.ot_id === ot).reverse() : est.solicitudes;
    }
    if (nombre === 'notificaciones') {
      if (metodo === 'PATCH') { est.avisos.forEach((a) => { if (!id || a.id === id) a.leida_en = new Date().toISOString(); }); return []; }
      return id ? est.avisos.filter((a) => a.id === id) : est.avisos;
    }
    if (nombre === 'tareas_diarias') {
      if (metodo === 'POST') {
        const t = { id: `t${Date.now()}`, fecha: cuerpo.fecha, local_id: cuerpo.local_id, local: cuerpo.local_id === 'l1' ? 'Kentucky Abasto' : cuerpo.local_id === 'l2' ? 'Sbarro Caballito' : null, lugar: cuerpo.lugar, descripcion: cuerpo.descripcion, version: 1, creado_en: new Date().toISOString(), materiales: cuerpo.materiales, cargada_por: null, con: [] };
        est.tareas.push(t);
        return [{ id: t.id }];
      }
      return est.tareas;
    }
    if (nombre === 'asignaciones_herramienta') return est.herramientas;
    if (nombre === 'equipos') return [{ id: 'q1', codigo: 'FRE-01', nombre: 'Freidora 1' }, { id: 'q2', codigo: 'FRE-02', nombre: 'Freidora 2' }, { id: 'q3', codigo: 'CAM-01', nombre: 'Cámara de frío' }];
    if (nombre === 'locales') return rpc.mis_locales();
    return [];
  };
  return { rpc, tabla };
}

/** Abre la app en una pestaña de 390 × 844 con el técnico ya conectado. */
async function abrir(navegador, carpeta, est = estadoInicial()) {
  const { rpc, tabla } = crear(est);
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, geolocation: { latitude: -34.6037, longitude: -58.4105 }, permissions: ['geolocation'], locale: 'es-AR', timezoneId: 'America/Argentina/Buenos_Aires' });
  const p = await ctx.newPage();
  const faltan = new Set();
  await p.route('**/*', async (r) => {
    const req = r.request();
    const u = req.url();
    if (u.startsWith('https://falso.supabase.test')) {
      if (u.includes('/auth/v1/')) return r.fulfill({ json: SESION });
      if (u.includes('/storage/v1/')) return r.fulfill({ json: { Key: 'x' } });
      const objeto = (req.headers().accept || '').includes('pgrst.object');
      let cuerpo = null;
      try { cuerpo = req.postDataJSON(); } catch { cuerpo = null; }
      let d;
      if (u.includes('/rest/v1/rpc/')) {
        const fn = u.split('/rpc/')[1].split('?')[0];
        if (!rpc[fn]) faltan.add(fn);
        d = rpc[fn] ? rpc[fn](cuerpo ?? {}) : null;
      } else {
        const nombre = u.split('/rest/v1/')[1].split('?')[0];
        d = tabla(nombre, u, req.method(), cuerpo);
      }
      if (objeto && Array.isArray(d)) d = d[0] ?? null;
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
    }
    if (u.startsWith('https://app.local')) {
      let f = path.join(carpeta, decodeURIComponent(new URL(u).pathname));
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(carpeta, 'index.html');
      return r.fulfill({ path: f });
    }
    return r.abort();
  });
  await p.addInitScript((s) => {
    if (!localStorage.getItem('sb-falso-auth-token')) localStorage.setItem('sb-falso-auth-token', JSON.stringify(s));
    localStorage.setItem('gior.empresa', 'e1');
  }, SESION);
  const errores = [];
  p.on('pageerror', (e) => errores.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text().slice(0, 300)); });
  return { p, est, faltan, errores };
}

module.exports = { abrir, estadoInicial, fecha };
