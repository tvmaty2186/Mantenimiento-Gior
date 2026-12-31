import 'server-only';
import { CONFIG_DESPACHO_INICIAL, CONFIG_SEGUIMIENTO_INICIAL } from '@gior/shared';
import { todas } from '@/lib/datos/paginas';
import type { DatosSitio, EstadoOrden, Repositorio, Sitio } from '@/lib/datos/tipos';
import { clienteServidor } from '@/lib/supabase/servidor';
import { nombreCompleto, nombres, traducir } from './comun';

const COLUMNAS_SITIO = 'id, nombre, tipos, direccion, lat, lng, radio_m, activo, version';
const aSitio = (f: any): Sitio => ({
  id: f.id,
  nombre: f.nombre,
  tipos: f.tipos ?? [],
  direccion: f.direccion,
  lat: Number(f.lat),
  lng: Number(f.lng),
  radioM: f.radio_m,
  activo: f.activo,
  version: f.version,
});
const filaSitio = (d: DatosSitio) => ({
  nombre: d.nombre,
  tipos: d.tipos,
  direccion: d.direccion,
  lat: d.lat,
  lng: d.lng,
  radio_m: d.radioM,
  activo: d.activo,
});

/** Sitios, ubicaciones y despacho. */
export const seguimientoSupabase = {
  async sitios(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('sitios').select(COLUMNAS_SITIO).eq('empresa_id', empresaId).order('activo', { ascending: false }).order('nombre');
    if (error) throw error;
    return (data ?? []).map(aSitio);
  },

  async guardarSitio(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb.from('sitios').insert({ empresa_id: empresaId, ...filaSitio(datos) }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb.from('sitios').update({ ...filaSitio(datos), version }).eq('empresa_id', empresaId).eq('id', id).select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar este sitio.' };
    return { ok: true, datos: { id } };
  },

  async configSeguimiento(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('config_seguimiento')
      .select('activo, intervalo_seg, distancia_m, distancia_minima_m, dias, hora_desde, hora_hasta, version')
      .eq('empresa_id', empresaId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { ...CONFIG_SEGUIMIENTO_INICIAL, version: null };
    return {
      activo: data.activo,
      intervaloSeg: data.intervalo_seg,
      distanciaM: data.distancia_m,
      distanciaMinimaM: data.distancia_minima_m,
      dias: data.dias,
      horaDesde: String(data.hora_desde).slice(0, 5),
      horaHasta: String(data.hora_hasta).slice(0, 5),
      version: data.version,
    };
  },

  async guardarConfigSeguimiento(empresaId, d, version) {
    const sb = await clienteServidor();
    const fila = {
      activo: d.activo,
      intervalo_seg: d.intervaloSeg,
      distancia_m: d.distanciaM,
      distancia_minima_m: d.distanciaMinimaM,
      dias: d.dias,
      hora_desde: d.horaDesde,
      hora_hasta: d.horaHasta,
    };
    const { error } =
      version === null
        ? await sb.from('config_seguimiento').insert({ empresa_id: empresaId, ...fila })
        : await sb.from('config_seguimiento').update({ ...fila, version }).eq('empresa_id', empresaId);
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async configDespacho(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('config_despacho')
      .select('modo, tickets_a_ot, minutos_respuesta, version')
      .eq('empresa_id', empresaId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { ...CONFIG_DESPACHO_INICIAL, version: null };
    return { modo: data.modo, ticketsAOt: data.tickets_a_ot, minutosRespuesta: data.minutos_respuesta, version: data.version };
  },

  async guardarConfigDespacho(empresaId, d, version) {
    const sb = await clienteServidor();
    const fila = { modo: d.modo, tickets_a_ot: d.ticketsAOt, minutos_respuesta: d.minutosRespuesta };
    const { error } =
      version === null
        ? await sb.from('config_despacho').insert({ empresa_id: empresaId, ...fila })
        : await sb.from('config_despacho').update({ ...fila, version }).eq('empresa_id', empresaId);
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async posiciones(empresaId, desde, hasta, usuarioId) {
    const sb = await clienteServidor();
    const data = await todas((a, b) => {
      let q = sb
        .from('ubicaciones_tecnico')
        .select('id, usuario_id, lat, lng, precision_m, origen, simulada, sin_conexion, registrada_en, usuarios (nombre, apellido)')
        .eq('empresa_id', empresaId)
        .gte('registrada_en', desde)
        .lt('registrada_en', hasta);
      if (usuarioId) q = q.eq('usuario_id', usuarioId);
      return q.order('registrada_en').order('id').range(a, b);
    }, 5000);
    return data.map((f: any) => ({
      id: f.id,
      usuarioId: f.usuario_id,
      usuarioNombre: nombreCompleto(f.usuarios) ?? '',
      lat: Number(f.lat),
      lng: Number(f.lng),
      precisionM: f.precision_m === null ? null : Number(f.precision_m),
      origen: f.origen,
      simulada: f.simulada,
      sinConexion: f.sin_conexion,
      registradaEn: f.registrada_en,
    }));
  },

  async accionesConUbicacion(empresaId, desde, hasta) {
    const sb = await clienteServidor();
    const data = await todas(
      (a, b) =>
        sb
          .from('ot_historial')
          .select('id, creado_en, estado_nuevo, creado_por, distancia_local_m, ot_id, ordenes_trabajo (numero, titulo, locales (nombre))')
          .eq('empresa_id', empresaId)
          .not('lat', 'is', null)
          .gte('creado_en', desde)
          .lt('creado_en', hasta)
          .order('creado_en')
          .order('id')
          .range(a, b),
      5000,
    );
    const mapa = await nombres(empresaId, data.map((h: any) => h.creado_por as string | null));
    return data.map((h: any) => ({
      id: h.id,
      fecha: h.creado_en,
      otId: h.ot_id,
      otNumero: Number(h.ordenes_trabajo?.numero ?? 0),
      otTitulo: h.ordenes_trabajo?.titulo ?? '',
      localNombre: h.ordenes_trabajo?.locales?.nombre ?? '',
      estado: h.estado_nuevo as EstadoOrden,
      por: mapa.get(h.creado_por) ?? null,
      distanciaLocalM: h.distancia_local_m === null ? null : Number(h.distancia_local_m),
    }));
  },

  async marcasVisita(empresaId, desde, hasta) {
    const sb = await clienteServidor();
    const data = await todas(
      (a, b) =>
        sb
          .from('visitas_local')
          .select('id, registrada_en, tipo, local_id, usuario_id, distancia_local_m, sin_conexion, locales (nombre), usuarios (nombre, apellido)')
          .eq('empresa_id', empresaId)
          .gte('registrada_en', desde)
          .lt('registrada_en', hasta)
          .order('registrada_en')
          .order('recibida_en')
          .range(a, b),
      5000,
    );
    return data.map((v: any) => ({
      id: v.id,
      fecha: v.registrada_en,
      tipo: v.tipo,
      localId: v.local_id,
      localNombre: v.locales?.nombre ?? '',
      usuarioId: v.usuario_id,
      tecnico: nombreCompleto(v.usuarios) ?? '',
      distanciaLocalM: v.distancia_local_m === null ? null : Number(v.distancia_local_m),
      sinConexion: v.sin_conexion,
    }));
  },

  async pedidosUbicacion(empresaId, desde) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('pedidos_ubicacion')
      .select('id, usuario_id, pedido_por, pedido_en, push_estado, respondido_en, lat, lng, precision_m')
      .eq('empresa_id', empresaId)
      .gte('pedido_en', desde)
      .order('pedido_en', { ascending: false })
      .limit(200);
    if (error) throw error;
    const filas = (data ?? []) as any[];
    const n = await nombres(empresaId, filas.flatMap((f) => [f.usuario_id, f.pedido_por]));
    const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
    return filas.map((f) => ({
      id: f.id,
      usuarioId: f.usuario_id,
      tecnico: n.get(f.usuario_id) ?? '',
      pedidoPor: n.get(f.pedido_por) ?? '',
      pedidoEn: f.pedido_en,
      pushEstado: f.push_estado,
      respondidoEn: f.respondido_en,
      lat: num(f.lat),
      lng: num(f.lng),
      precisionM: num(f.precision_m),
    }));
  },

  async pedirUbicacion(empresaId, usuarioId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('pedir_ubicacion', { p_empresa: empresaId, p_usuario: usuarioId });
    if (error) return traducir(error);
    const r = data as { id: string; push_estado: string; repetido: boolean };
    return { ok: true, datos: { id: r.id, sinCelular: r.push_estado === 'sin_celular', repetido: r.repetido } };
  },

  async registrarPosicion(empresaId, d, simularComo) {
    // Con la base real solo se registra la posición propia (la manda la app del técnico).
    if (simularComo) return { ok: false, codigo: 'sin_permiso', mensaje: 'Solo se puede simular en el modo demo.' };
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('registrar_ubicacion', {
      p_empresa: empresaId,
      p_lat: d.lat,
      p_lng: d.lng,
      p_precision: d.precisionM,
      p_origen: d.origen,
      p_simulada: d.simulada,
    });
    if (error) return traducir(error);
    const r = data as { guardada: boolean; avisos: number; motivo?: string };
    return { ok: true, datos: r };
  },

  async seguimientoTecnicos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('seguimiento_tecnicos', { p_empresa: empresaId });
    if (error) throw error;
    return Object.fromEntries(
      ((data ?? []) as Array<{ usuario_id: string; seguir_24h: boolean; con_turnos: boolean }>).map((f) => [
        f.usuario_id,
        { seguir24h: f.seguir_24h, conTurnos: f.con_turnos },
      ]),
    );
  },

  async guardarSeguimiento24h(empresaId, usuarioId, valor) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('guardar_seguimiento_24h', { p_empresa: empresaId, p_usuario: usuarioId, p_valor: valor });
    if (error) return traducir(error);
    return { ok: true };
  },
} satisfies Partial<Repositorio>;
