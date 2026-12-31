import 'server-only';
import {
  CONFIG_DESPACHO_INICIAL, CONFIG_SEGUIMIENTO_INICIAL, distanciaMetros, enHorarioTecnico, HORAS_ENTRE_AVISOS,
  mismoLugar, PRECISION_MAXIMA_AVISO,
} from '@gior/shared';
import type { SeguimientoPropio } from '@gior/shared';
import type { AccionConUbicacion, Repositorio } from '@/lib/datos/tipos';
import { diaDe, inicioDia } from '@/lib/fechas';
import { notificarDemo } from './apoyo/avisos';
import { resumenItems } from './apoyo/entregas';
import { nombreDe } from './apoyo/nombres';
import { aCargoDe, CONFLICTO, permisosDe, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { publicadosDemo } from './apoyo/turnos';
import { estado } from './estado';

/** Roles de una empresa nueva, copiados de las plantillas (como public.crear_empresa). */
/** Igual que el disparador `deposito_del_sitio` (ADR 107): el sitio de tipo Depósito o Pañol tiene su depósito. */
function depositoDelSitio(empresaId: string, sitioId: string, antes: { nombre: string; activo: boolean } | null) {
  const e = estado();
  const s = e.sitios.get(sitioId);
  if (!s || !s.tipos.some((t) => t === 'deposito' || t === 'panol')) return;
  const deEmpresa = [...e.depositos.values()].filter((d) => d.empresaId === empresaId);
  const propio = deEmpresa.find((d) => d.sitioId === sitioId);
  if (!propio) {
    const suelto = deEmpresa.find((d) => d.nombre === s.nombre && !d.sitioId && d.tipo !== 'movil_tecnico');
    if (suelto) suelto.sitioId = sitioId;
    else if (!deEmpresa.some((d) => d.nombre === s.nombre)) {
      const id = `dep-${crypto.randomUUID()}`;
      const tipo = deEmpresa.some((d) => d.tipo === 'central' && d.activo) ? 'secundario' : 'central';
      e.depositos.set(id, { id, empresaId, nombre: s.nombre, tipo, tecnicoId: null, sitioId, activo: s.activo, version: 1 });
    }
    return;
  }
  if (!antes) return;
  let cambio = false;
  if (propio.nombre === antes.nombre && s.nombre !== antes.nombre && !deEmpresa.some((d) => d.nombre === s.nombre)) {
    propio.nombre = s.nombre;
    cambio = true;
  }
  if (s.activo !== antes.activo) {
    propio.activo = s.activo;
    cambio = true;
  }
  if (cambio) propio.version += 1;
}

/** Lo publicado (ADR 147). Al arrancar la demo, todo lo cargado ya está publicado. */
/** Lo que la app usa para el seguimiento del técnico (ADR 152), como public.mi_seguimiento(). */
function propioDemo(empresaId: string, usuarioId: string): SeguimientoPropio {
  const u = estado().usuarios.find((x) => x.usuarioId === usuarioId);
  return {
    seguir24h: !!u?.seguir24h?.[empresaId],
    turnos: [...publicadosDemo().values()]
      .filter((t) => t.empresaId === empresaId && t.usuarioId === usuarioId)
      .map((t) => ({ fecha: t.fecha ?? diaDe(t.inicio), inicio: t.inicio, fin: t.fin, tipo: t.tipo })),
  };
}

/** ¿Tiene turnos publicados de 7 días antes a 7 después de hoy, o uno corriendo? (como public.seguimiento_tecnicos). */
function conTurnosDemo(propio: SeguimientoPropio, ahora = new Date()): boolean {
  const hoy = diaDe(ahora.toISOString());
  const dias = (a: string) => Math.abs(Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${hoy}T00:00:00Z`)) / 86_400_000));
  return propio.turnos.some((t) => dias(t.fecha) <= 7 || (Date.parse(t.inicio) <= ahora.getTime() && ahora.getTime() < Date.parse(t.fin)));
}

/** Sitios, ubicaciones y despacho. */
export const seguimientoDemo = {
  async sitios(empresaId) {
    const p = await permisosDe(empresaId);
    if (!p['configuracion.administrar'] && !p['tecnicos.consultar_ubicacion'] && !p['stock.ver'] && !p['entregas.ver']) return [];
    return [...estado().sitios.values()]
      .filter((x) => x.empresaId === empresaId)
      .map(({ empresaId: _e, ...x }) => ({ ...x, tipos: [...x.tipos] }))
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async guardarSitio(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const e = estado();
    if (datos.tipos.length === 0) return { ok: false, codigo: 'validacion', mensaje: 'Elegí al menos un tipo.' };
    if ([...e.sitios.values()].some((x) => x.empresaId === empresaId && x.nombre === datos.nombre && x.id !== id)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un registro con ese nombre o código.' };
    }
    const tipos = [...new Set(datos.tipos)];
    if (id === null) {
      const nuevo = `sit-${crypto.randomUUID()}`;
      e.sitios.set(nuevo, { ...datos, tipos, id: nuevo, empresaId, version: 1 });
      depositoDelSitio(empresaId, nuevo, null);
      return { ok: true, datos: { id: nuevo } };
    }
    const x = e.sitios.get(id);
    if (!x || x.empresaId !== empresaId) return SIN_PERMISO;
    if (x.version !== version) return CONFLICTO;
    const antes = { nombre: x.nombre, activo: x.activo };
    Object.assign(x, datos, { tipos, version: x.version + 1 });
    depositoDelSitio(empresaId, id, antes);
    return { ok: true, datos: { id } };
  },

  async configSeguimiento(empresaId) {
    const c = estado().seguimiento.get(empresaId);
    return c ? { ...c, dias: [...c.dias] } : { ...CONFIG_SEGUIMIENTO_INICIAL, version: null };
  },

  async guardarConfigSeguimiento(empresaId, datos, version) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const actual = estado().seguimiento.get(empresaId);
    if ((actual?.version ?? null) !== version) return CONFLICTO;
    estado().seguimiento.set(empresaId, { ...datos, dias: [...datos.dias].sort(), version: (actual?.version ?? 0) + 1 });
    return { ok: true, datos: undefined };
  },

  async configDespacho(empresaId) {
    const c = estado().despacho.get(empresaId);
    return c ? { ...c } : { ...CONFIG_DESPACHO_INICIAL, version: null };
  },

  async guardarConfigDespacho(empresaId, datos, version) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const actual = estado().despacho.get(empresaId);
    if ((actual?.version ?? null) !== version) return CONFLICTO;
    estado().despacho.set(empresaId, { ...datos, version: (actual?.version ?? 0) + 1 });
    return { ok: true, datos: undefined };
  },

  async posiciones(empresaId, desde, hasta, usuarioId) {
    const u = await usuarioActual();
    const todas = await puedeEn(empresaId, 'tecnicos.consultar_ubicacion');
    return estado().posiciones
      .filter((x) => x.empresaId === empresaId && (todas || x.usuarioId === u?.usuarioId) && (!usuarioId || x.usuarioId === usuarioId))
      .filter((x) => x.registradaEn >= desde && x.registradaEn < hasta)
      .sort((a, b) => a.registradaEn.localeCompare(b.registradaEn))
      .map(({ empresaId: _e, ...x }) => ({ ...x, usuarioNombre: nombreDe(x.usuarioId) }));
  },

  async accionesConUbicacion(empresaId, desde, hasta) {
    if (!(await puedeEn(empresaId, 'tecnicos.consultar_ubicacion'))) return [];
    const e = estado();
    const lista: AccionConUbicacion[] = [];
    for (const o of e.ordenes.values()) {
      if (o.empresaId !== empresaId) continue;
      for (const h of o.historial) {
        if (!h.ubicacion || h.fecha < desde || h.fecha >= hasta) continue;
        lista.push({
          id: h.id, fecha: h.fecha, otId: o.id, otNumero: o.numero, otTitulo: o.titulo,
          localNombre: e.locales.get(o.localId)?.nombre ?? '', estado: h.a, por: h.por, distanciaLocalM: h.ubicacion.distanciaLocalM,
        });
      }
    }
    return lista.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id.localeCompare(b.id));
  },

  async marcasVisita(empresaId, desde, hasta) {
    const u = await usuarioActual();
    if (!u) return [];
    const todas = await puedeEn(empresaId, 'tecnicos.consultar_ubicacion');
    const e = estado();
    return e.marcasVisita
      .filter((x) => x.empresaId === empresaId && (todas || x.usuarioId === u.usuarioId))
      .filter((x) => x.fecha >= desde && x.fecha < hasta)
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map(({ empresaId: _e, ...x }) => ({ ...x, localNombre: e.locales.get(x.localId)?.nombre ?? '', tecnico: nombreDe(x.usuarioId) }));
  },

  async pedidosUbicacion(empresaId, desde) {
    const u = await usuarioActual();
    if (!u) return [];
    const todas = await puedeEn(empresaId, 'tecnicos.consultar_ubicacion');
    return estado()
      .pedidosUbicacion.filter((p) => p.empresaId === empresaId && p.pedidoEn >= desde && (todas || p.usuarioId === u.usuarioId))
      .sort((a, b) => b.pedidoEn.localeCompare(a.pedidoEn))
      .map(({ empresaId: _e, pedidoPorId, ...p }) => ({ ...p, tecnico: nombreDe(p.usuarioId), pedidoPor: nombreDe(pedidoPorId) }));
  },

  async pedirUbicacion(empresaId, usuarioId) {
    // Como public.pedir_ubicacion(). En la demo no se mira el horario y el "celular" responde al instante con su
    // última posición de hoy (si no tiene, queda esperando).
    const u = await usuarioActual();
    const enVivo = (await permisosDe(empresaId))['cuadrillas.ver_en_vivo'];
    if (!u || !((await puedeEn(empresaId, 'tecnicos.consultar_ubicacion')) || enVivo === 'empresa' || (enVivo && aCargoDe(u, empresaId).includes(usuarioId)))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés pedir ubicaciones.' };
    }
    const e = estado();
    if (!e.usuarios.find((x) => x.usuarioId === usuarioId)?.membresias[empresaId]) {
      return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no está activa en la empresa.' };
    }
    const ahora = new Date();
    const previo = e.pedidosUbicacion.find(
      (p) => p.empresaId === empresaId && p.usuarioId === usuarioId && !p.respondidoEn && ahora.getTime() - new Date(p.pedidoEn).getTime() < 120_000,
    );
    if (previo) return { ok: true, datos: { id: previo.id, sinCelular: previo.pushEstado === 'sin_celular', repetido: true } };
    const hoy = inicioDia(diaDe(ahora));
    const ultima = e.posiciones
      .filter((p) => p.empresaId === empresaId && p.usuarioId === usuarioId && p.registradaEn >= hoy)
      .reduce<(typeof e.posiciones)[number] | null>((a, p) => (!a || p.registradaEn > a.registradaEn ? p : a), null);
    const id = `ped-${crypto.randomUUID()}`;
    const momento = ahora.toISOString();
    e.pedidosUbicacion.push({
      id, empresaId, usuarioId, pedidoPorId: u.usuarioId, pedidoEn: momento, pushEstado: ultima ? 'enviado' : 'sin_celular',
      respondidoEn: ultima ? momento : null, lat: ultima?.lat ?? null, lng: ultima?.lng ?? null, precisionM: ultima ? 10 : null,
    });
    if (ultima) {
      e.posiciones.push({
        id: `pos-${crypto.randomUUID()}`, empresaId, usuarioId, lat: ultima.lat, lng: ultima.lng, precisionM: 10, origen: 'consulta',
        simulada: false, sinConexion: false, registradaEn: momento,
      });
    }
    return { ok: true, datos: { id, sinCelular: !ultima, repetido: false } };
  },

  async registrarPosicion(empresaId, d, simularComo) {
    // Como public.registrar_ubicacion(). En la demo, quien administra puede simular la llegada de un técnico.
    const u = await usuarioActual();
    if (!u) return SIN_PERMISO;
    if (simularComo && !(await puedeEn(empresaId, 'tecnicos.consultar_ubicacion'))) return SIN_PERMISO;
    const usuarioId = simularComo ?? u.usuarioId;
    const e = estado();
    if (!e.usuarios.find((x) => x.usuarioId === usuarioId)?.membresias[empresaId]) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No sos parte de la empresa.' };
    }
    const ahora = new Date();
    if (d.origen === 'seguimiento') {
      const config = e.seguimiento.get(empresaId);
      if (!config || !enHorarioTecnico(config, propioDemo(empresaId, usuarioId), ahora)) return { ok: true, datos: { guardada: false, avisos: 0, motivo: 'fuera_de_horario' } };
      // Mismo lugar (ADR 056): no se repite la posición si se movió menos de la distancia mínima.
      const ultima = e.posiciones
        .filter((p) => p.empresaId === empresaId && p.usuarioId === usuarioId && p.origen === 'seguimiento')
        .reduce<(typeof e.posiciones)[number] | null>((a, p) => (!a || p.registradaEn > a.registradaEn ? p : a), null);
      if (mismoLugar(ultima, d, config.distanciaMinimaM, ahora)) return { ok: true, datos: { guardada: false, avisos: 0, motivo: 'mismo_lugar' } };
    }
    e.posiciones.push({
      id: `pos-${crypto.randomUUID()}`, empresaId, usuarioId, lat: d.lat, lng: d.lng, precisionM: d.precisionM, origen: d.origen,
      simulada: d.simulada, sinConexion: false, registradaEn: ahora.toISOString(),
    });
    let avisos = 0;
    if (d.simulada || d.precisionM === null || d.precisionM > PRECISION_MAXIMA_AVISO) return { ok: true, datos: { guardada: true, avisos } };
    const limite = new Date(ahora.getTime() - HORAS_ENTRE_AVISOS * 3600_000).toISOString();
    for (const ent of e.entregas.values()) {
      const sitio = ent.sitioId ? e.sitios.get(ent.sitioId) : undefined;
      if (ent.empresaId !== empresaId || ent.tecnicoId !== usuarioId || ent.estado !== 'pendiente' || !sitio?.activo) continue;
      if (ent.avisadoCercaEn && ent.avisadoCercaEn >= limite) continue;
      if (distanciaMetros(d.lat, d.lng, sitio.lat, sitio.lng) > sitio.radioM) continue;
      const resumen = resumenItems(ent.items);
      notificarDemo(empresaId, usuarioId, 'entrega.cerca', `Estás en ${sitio.nombre}: retirá tu entrega`, `Entrega ${ent.numero}: ${resumen}.`, `/admin/entregas/${ent.id}`);
      if (ent.creadoPor !== usuarioId) {
        notificarDemo(empresaId, ent.creadoPor, 'entrega.cerca', `${nombreDe(usuarioId)} está en ${sitio.nombre}`,
          `No te olvides de darle la entrega ${ent.numero}: ${resumen}.`, `/admin/entregas/${ent.id}`);
      }
      ent.avisadoCercaEn = ahora.toISOString();
      ent.version += 1;
      avisos += 1;
    }
    return { ok: true, datos: { guardada: true, avisos } };
  },

  async seguimientoTecnicos(empresaId) {
    const p = await permisosDe(empresaId);
    if (!(p['tecnicos.ver'] || p['tecnicos.administrar'] || p['configuracion.administrar'])) return {};
    return Object.fromEntries(
      estado()
        .usuarios.filter((x) => x.membresias[empresaId] && !x.inactivo?.[empresaId])
        .map((x) => {
          const propio = propioDemo(empresaId, x.usuarioId);
          return [x.usuarioId, { seguir24h: propio.seguir24h, conTurnos: conTurnosDemo(propio) }];
        }),
    );
  },

  async guardarSeguimiento24h(empresaId, usuarioId, valor) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const u = estado().usuarios.find((x) => x.usuarioId === usuarioId && x.membresias[empresaId]);
    if (!u) return { ok: false, codigo: 'validacion', mensaje: 'Esa persona no es de la empresa.' };
    u.seguir24h = { ...u.seguir24h, [empresaId]: valor };
    return { ok: true };
  },
} satisfies Partial<Repositorio>;
