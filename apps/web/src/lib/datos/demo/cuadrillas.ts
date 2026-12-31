import 'server-only';
import type { CuadrillasDelDia, DiaConActividad, InformeDiario, VehiculoEnUso } from '@gior/shared';
import type { Repositorio } from '@/lib/datos/tipos';
import { diaDe, sumarDias } from '@/lib/fechas';
import { notificarDemo } from './apoyo/avisos';
import { alcanceCuadrillas } from './apoyo/cuadrillas';
import { nombreDe } from './apoyo/nombres';
import { aCargoDe, alcanceDemo, esTecnico, permisosDe, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { tieneVehiculoDemo } from './apoyo/vehiculos';
import { estado } from './estado';
import type { CuadrillaDemo, UsuarioDemo } from './tipos';

/** Como privado.puede_en_ot(): empresa, local asignado o técnico asignado a la OT. */
/** Informe diario (ADR 144): empresa, técnicos a cargo (locales asignados) o el propio. */
async function puedeVerInforme(empresaId: string, usuarioId: string): Promise<boolean> {
  const u = await usuarioActual();
  const alcance = (await permisosDe(empresaId))['informe_diario.ver'];
  if (!u || !alcance) return false;
  if (alcance === 'empresa' || u.usuarioId === usuarioId) return true;
  return alcance === 'locales_asignados' && aCargoDe(u, empresaId).includes(usuarioId);
}
/** Como privado.va_en_cuadrilla(): técnico que no gestiona cuadrillas ajenas. */
function vaEnCuadrilla(u: UsuarioDemo, empresaId: string): boolean {
  return !u.inactivo?.[empresaId] && esTecnico(u.usuarioId, empresaId) && alcanceDemo(u, empresaId, 'cuadrillas.gestionar') === 'propio';
}
function cerrarDemo(c: CuadrillaDemo, i: CuadrillaDemo['integrantes'][number]) {
  const ahora = new Date().toISOString();
  i.hasta = ahora;
  const quedan = c.integrantes.filter((x) => !x.hasta);
  if (quedan.length >= 2) return;
  for (const x of quedan) x.hasta = ahora;
  c.terminadaEn = ahora;
}
/** Como privado.vehiculo_de(): hoy, el que tiene (o le están dando) alguno de ellos; otro día, el que tuvo. */
function vehiculoDemo(gente: string[], fecha: string): VehiculoEnUso | null {
  const e = estado();
  const suyas = e.entregasVehiculo.filter((x) => gente.includes(x.usuarioId));
  const t =
    fecha >= diaDe(new Date())
      ? (suyas.find((x) => x.estado === 'vigente') ?? suyas.find((x) => x.estado === 'pendiente'))
      : suyas.filter((x) => x.desde && diaDe(x.desde) <= fecha && (!x.hasta || diaDe(x.hasta) >= fecha)).sort((a, b) => b.desde!.localeCompare(a.desde!))[0];
  const v = t && e.vehiculos.find((x) => x.id === t.vehiculoId);
  return v
    ? { id: v.id, nombre: v.nombre, patente: v.patente, modelo: v.modelo, conductorId: t.usuarioId, conductor: nombreDe(t.usuarioId), pendiente: t.estado === 'pendiente', entregaId: t.id }
    : null;
}
function sacarDemo(empresaId: string, usuarioId: string, fecha: string, menos: string | null) {
  for (const c of estado().cuadrillas) {
    if (c.empresaId !== empresaId || c.fecha !== fecha || c.id === menos) continue;
    const i = c.integrantes.find((x) => x.usuarioId === usuarioId && !x.hasta);
    if (i) cerrarDemo(c, i);
  }
}

function armarInformeDemo(empresaId: string, usuarioId: string, fecha: string): InformeDiario {
  const e = estado();
  const nombreLocal = (id: string | null) => (id ? e.locales.get(id)?.nombre ?? null : null);
  const delDia = (iso: string | null | undefined) => !!iso && diaDe(iso) === fecha;
  return {
    fecha,
    tecnico: nombreDe(usuarioId),
    tareas: e.tareasDiarias
      .filter((t) => t.empresaId === empresaId && t.fecha === fecha && (t.usuarioId === usuarioId || t.participantes?.includes(usuarioId)))
      .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn))
      .map((t) => ({ id: t.id, localId: t.localId, local: nombreLocal(t.localId), lugar: t.lugar, descripcion: t.descripcion, version: t.version, creadoEn: t.creadoEn, materiales: t.materiales ?? [],
        cargadaPor: t.usuarioId === usuarioId ? null : nombreDe(t.usuarioId),
        con: [t.usuarioId, ...(t.participantes ?? [])].filter((x) => x !== usuarioId).map(nombreDe).sort((a, b) => a.localeCompare(b, 'es')) })),
    cuadrillas: e.cuadrillas
      .filter((c) => c.empresaId === empresaId && c.fecha === fecha)
      .flatMap((c) => c.integrantes.filter((i) => i.usuarioId === usuarioId && i.estado === 'confirmado').map((i) => ({
        numero: c.numero, desde: i.desde ?? c.creadoEn, hasta: i.hasta,
        con: c.integrantes.filter((x) => x.usuarioId !== usuarioId && x.estado === 'confirmado').map((x) => nombreDe(x.usuarioId)),
      }))),
    ordenes: [...e.ordenes.values()]
      .filter((o) => o.empresaId === empresaId && o.asignados.some((a) => a.id === usuarioId)
        && (delDia(o.programadaPara) || delDia(o.iniciadaEn) || delDia(o.finalizadaEn)))
      .sort((a, b) => (a.iniciadaEn ?? a.programadaPara ?? a.creadoEn).localeCompare(b.iniciadaEn ?? b.programadaPara ?? b.creadoEn))
      .map((o) => ({
        id: o.id, numero: o.numero, titulo: o.titulo, tipo: o.tipo, origen: o.origen ?? 'manual', estado: o.estado,
        local: nombreLocal(o.localId), deTicket: !!o.ticketId, programadaPara: o.programadaPara,
        iniciadaEn: o.iniciadaEn, finalizadaEn: o.finalizadaEn,
      })),
    visitas: e.marcasVisita
      .filter((v) => v.empresaId === empresaId && v.usuarioId === usuarioId && diaDe(v.fecha) === fecha)
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map((v) => ({ tipo: v.tipo, localId: v.localId, local: nombreLocal(v.localId), registradaEn: v.fecha, origen: 'gps' as const })),
    // ADR 150: lo usado en las OT que cerró ese día y en sus tareas propias, y lo que pidió.
    materiales: [
      ...[...e.cierres.entries()]
        .filter(([, c]) => c.empresaId === empresaId && c.tecnicoNombre === nombreDe(usuarioId) && delDia(c.fecha))
        .flatMap(([otId, c]) => {
          const o = e.ordenes.get(otId);
          return c.materiales.map((m) => ({ descripcion: m.descripcion, unidad: m.unidad, cantidad: m.cantidad, otId, otNumero: o?.numero ?? null, tarea: null, local: nombreLocal(o?.localId ?? null), hora: c.fecha }));
        }),
      ...e.tareasDiarias
        .filter((t) => t.empresaId === empresaId && t.usuarioId === usuarioId && t.fecha === fecha)
        .flatMap((t) => (t.materiales ?? []).map((m) => ({ ...m, otId: null, otNumero: null, tarea: t.descripcion, local: nombreLocal(t.localId) ?? t.lugar, hora: t.creadoEn }))),
    ].sort((a, b) => a.hora.localeCompare(b.hora)),
    solicitudes: [...e.solicitudes.values()]
      .filter((x) => x.empresaId === empresaId && (x.solicitanteId === usuarioId || x.paraId === usuarioId)
        && (delDia(x.creadoEn) || e.tareasDiarias.some((t) => t.id === x.tareaId && t.fecha === fecha))
        || (x.empresaId === empresaId && e.tareasDiarias.some((t) => t.id === x.tareaId && t.fecha === fecha && t.participantes?.includes(usuarioId))))
      .sort((a, b) => a.creadoEn.localeCompare(b.creadoEn))
      .map((x) => ({
        id: x.id, numero: x.numero, categoria: x.categoria, estado: x.estado, motivo: x.motivo, urgente: x.urgente, creadoEn: x.creadoEn,
        otNumero: null,
        tareaId: x.tareaId ?? null,
        tarea: e.tareasDiarias.find((t) => t.id === x.tareaId)?.descripcion ?? null,
        detalle: x.items.map((i) => `${String(i.cantidad).replace('.', ',')} ${i.unidad} ${i.descripcion}`).join(', '),
      })),
    // ADR 202: los de ese día y, en el informe de hoy, los de antes sin terminar.
    problemas: [...e.tickets.values()]
      .filter((t) => t.empresaId === empresaId && t.creadoPor === usuarioId && t.haceFalta
        && (delDia(t.creadoEn) || (fecha === diaDe(new Date().toISOString()) && ['abierto', 'en_revision', 'convertido_en_ot'].includes(t.estado))))
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
      .map((t) => ({
        id: t.id, numero: t.numero, titulo: t.titulo, descripcion: t.descripcion, local: nombreLocal(t.localId),
        equipo: t.equipoId ? e.equipos.get(t.equipoId)?.nombre ?? null : null, urgencia: t.urgencia, haceFalta: t.haceFalta!,
        estado: t.estado, motivo: t.motivo, otNumero: t.otId ? e.ordenes.get(t.otId)?.numero ?? null : null,
        creadoEn: t.creadoEn, deAntes: !delDia(t.creadoEn),
      })),
  };
}

/** Cuadrillas e informe diario. */
export const cuadrillasDemo = {
  async informeDiario(empresaId, usuarioId, fecha) {
    // Como public.informe_diario() (ADR 144).
    if (!(await puedeVerInforme(empresaId, usuarioId))) return null;
    return armarInformeDemo(empresaId, usuarioId, fecha);
  },

  async cuadrillasDelDia(empresaId, fecha) {
    const alcance = await alcanceCuadrillas(empresaId);
    if (!alcance) return null;
    const e = estado();
    const delDia = e.cuadrillas.filter((c) => c.empresaId === empresaId && c.fecha === fecha);
    const ocupados = new Set(delDia.flatMap((c) => c.integrantes.filter((i) => !i.hasta).map((i) => i.usuarioId)));
    const salida: CuadrillasDelDia = {
      fecha,
      cuadrillas: delDia
        .filter((c) => c.integrantes.some((i) => alcance(i.usuarioId)) && (!c.terminadaEn || c.integrantes.some((i) => i.estado === 'confirmado')))
        .map((c) => ({
          id: c.id, numero: c.numero, creadoEn: c.creadoEn, desdePanel: c.desdePanel, armadaPor: nombreDe(c.creadoPor), terminadaEn: c.terminadaEn,
          vehiculo: vehiculoDemo(c.integrantes.filter((i) => !i.hasta || (!!c.terminadaEn && i.hasta >= c.terminadaEn)).map((i) => i.usuarioId), c.fecha),
          integrantes: c.integrantes.filter((i) => !i.hasta || i.estado === 'confirmado').map((i) => ({ ...i, nombre: nombreDe(i.usuarioId), gestionable: alcance(i.usuarioId) })),
        })),
      sueltos: e.usuarios
        .filter((x) => vaEnCuadrilla(x, empresaId) && alcance(x.usuarioId) && !ocupados.has(x.usuarioId))
        .map((x) => ({ id: x.usuarioId, nombre: nombreDe(x.usuarioId), vehiculo: vehiculoDemo([x.usuarioId], fecha) }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      vehiculos: e.vehiculos
        .filter((v) => v.empresaId === empresaId && v.activo)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        .map((v) => {
          const t = tieneVehiculoDemo(v.id);
          return { id: v.id, nombre: v.nombre, patente: v.patente, modelo: v.modelo, kilometros: v.kilometros, loTieneId: t?.usuarioId ?? null, loTiene: t ? nombreDe(t.usuarioId) : null };
        }),
    };
    return salida;
  },

  async armarCuadrilla(empresaId, tecnicos, fecha) {
    const alcance = await alcanceCuadrillas(empresaId);
    const u = await usuarioActual();
    const ids = [...new Set(tecnicos)];
    if (!alcance || !u || ids.some((id) => !alcance(id))) return SIN_PERMISO;
    if (ids.length < 2) return { ok: false, codigo: 'validacion', mensaje: 'Elegí con quién va.' };
    if (fecha < diaDe(new Date())) return { ok: false, codigo: 'validacion', mensaje: 'Elegí un día desde hoy hasta 31 días más adelante.' };
    const e = estado();
    for (const id of ids) sacarDemo(empresaId, id, fecha, null);
    const numero = Math.max(0, ...e.cuadrillas.filter((c) => c.empresaId === empresaId && c.fecha === fecha).map((c) => c.numero)) + 1;
    e.cuadrillas.push({
      id: `cua-${crypto.randomUUID()}`, empresaId, fecha, numero, creadoEn: new Date().toISOString(), creadoPor: u.usuarioId, desdePanel: true, terminadaEn: null,
      integrantes: ids.map((id) => ({ id: `cin-${crypto.randomUUID()}`, usuarioId: id, estado: 'invitado', desde: null, hasta: null })),
    });
    for (const id of ids) {
      const con = ids.filter((x) => x !== id).map(nombreDe).join(', ');
      notificarDemo(empresaId, id, 'cuadrilla.invitacion', `Estás en cuadrilla con ${con}`, `La armó ${nombreDe(u.usuarioId)}. Entrá a Inicio y confirmala.`, '');
    }
    return { ok: true };
  },

  async sumarACuadrilla(cuadrillaId, tecnicos) {
    const c = estado().cuadrillas.find((x) => x.id === cuadrillaId);
    const alcance = c ? await alcanceCuadrillas(c.empresaId) : null;
    if (!c || !alcance || tecnicos.some((id) => !alcance(id))) return SIN_PERMISO;
    if (c.terminadaEn) return { ok: false, codigo: 'validacion', mensaje: 'Esa cuadrilla ya terminó.' };
    for (const id of tecnicos) {
      if (c.integrantes.some((i) => i.usuarioId === id && !i.hasta)) continue;
      sacarDemo(c.empresaId, id, c.fecha, c.id);
      c.integrantes.push({ id: `cin-${crypto.randomUUID()}`, usuarioId: id, estado: 'invitado', desde: null, hasta: null });
    }
    return { ok: true };
  },

  async sacarDeCuadrilla(integranteId) {
    const c = estado().cuadrillas.find((x) => x.integrantes.some((i) => i.id === integranteId && !i.hasta));
    const i = c?.integrantes.find((x) => x.id === integranteId);
    const alcance = c ? await alcanceCuadrillas(c.empresaId) : null;
    if (!c || !i || !alcance?.(i.usuarioId)) return SIN_PERMISO;
    cerrarDemo(c, i);
    return { ok: true };
  },

  async terminarCuadrilla(cuadrillaId) {
    const c = estado().cuadrillas.find((x) => x.id === cuadrillaId && !x.terminadaEn);
    const alcance = c ? await alcanceCuadrillas(c.empresaId) : null;
    if (!c || !alcance || c.integrantes.some((i) => !i.hasta && !alcance(i.usuarioId))) return SIN_PERMISO;
    const fin = new Date().toISOString();
    for (const i of c.integrantes) i.hasta ??= fin;
    c.terminadaEn = fin;
    return { ok: true };
  },

  async cuadrillasEnVivo(empresaId) {
    // Como public.cuadrillas_en_vivo().
    const u = await usuarioActual();
    const alcance = (await permisosDe(empresaId))['cuadrillas.ver_en_vivo'];
    if (!u || !alcance) return null;
    const e = estado();
    const hoy = diaDe(new Date());
    const ultimo = <T,>(lista: T[], fecha: (x: T) => string) => lista.reduce<T | null>((a, x) => (!a || fecha(x) > fecha(a) ? x : a), null);
    const pedidos = new Map<string, { localId: string; cantidad: number; desde: string }>();
    for (const t of [...e.tickets.values()].sort((a, b) => a.creadoEn.localeCompare(b.creadoEn))) {
      if (t.empresaId !== empresaId || !['abierto', 'en_revision'].includes(t.estado) || !(await puedeEn(empresaId, 'tickets.ver', t.localId))) continue;
      const p = pedidos.get(t.localId);
      if (p) p.cantidad += 1;
      else pedidos.set(t.localId, { localId: t.localId, cantidad: 1, desde: t.creadoEn });
    }
    return {
      lugares: [
        ...[...e.locales.values()].filter((l) => l.empresaId === empresaId && l.activo && l.lat !== null && l.lng !== null)
          .map((l) => ({ id: l.id, nombre: l.nombre, marca: l.marca, clase: 'local' as const, lat: l.lat!, lng: l.lng!, radioM: l.radioM })),
        ...[...e.sitios.values()].filter((s) => s.empresaId === empresaId && s.activo)
          .map((s) => ({ id: s.id, nombre: s.nombre, marca: null, clase: 'sitio' as const, lat: s.lat, lng: s.lng, radioM: s.radioM })),
      ],
      tecnicos: e.usuarios
        .filter((x) => vaEnCuadrilla(x, empresaId) && (alcance === 'empresa' || aCargoDe(u, empresaId).includes(x.usuarioId)))
        .map((x) => {
          const p = ultimo(e.posiciones.filter((y) => y.empresaId === empresaId && y.usuarioId === x.usuarioId && diaDe(y.registradaEn) === hoy), (y) => y.registradaEn);
          const v = ultimo(e.marcasVisita.filter((y) => y.empresaId === empresaId && y.usuarioId === x.usuarioId && diaDe(y.fecha) === hoy), (y) => y.fecha);
          const o = [...e.ordenes.values()]
            .filter((y) => y.empresaId === empresaId && y.asignados.some((a) => a.id === x.usuarioId)
              && (y.estado === 'en_curso' || (['asignada', 'pausada'].includes(y.estado) && !!y.programadaPara && diaDe(y.programadaPara) === hoy)))
            .sort((a, b) => Number(b.estado === 'en_curso') - Number(a.estado === 'en_curso') || (a.programadaPara ?? '9').localeCompare(b.programadaPara ?? '9') || a.numero - b.numero)[0];
          return {
            id: x.usuarioId, nombre: nombreDe(x.usuarioId),
            posicion: p ? { lat: p.lat, lng: p.lng, registradaEn: p.registradaEn } : null,
            visita: v?.tipo === 'llegada' ? { localId: v.localId, desde: v.fecha } : null,
            orden: o ? { id: o.id, numero: o.numero, titulo: o.titulo, localId: o.localId, enCurso: o.estado === 'en_curso' } : null,
          };
        })
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
      pedidos: [...pedidos.values()],
    };
  },

  async informeDiarioDias(empresaId, usuarioId, desde, hasta) {
    if (!(await puedeVerInforme(empresaId, usuarioId))) return [];
    const dias: DiaConActividad[] = [];
    for (let d = hasta; d >= desde; d = sumarDias(d, -1)) {
      const i = armarInformeDemo(empresaId, usuarioId, d);
      if (i.tareas.length + i.ordenes.length + i.visitas.length > 0) {
        dias.push({ fecha: d, tareas: i.tareas.length, ordenes: i.ordenes.length, visitas: i.visitas.length });
      }
    }
    return dias;
  },
} satisfies Partial<Repositorio>;
