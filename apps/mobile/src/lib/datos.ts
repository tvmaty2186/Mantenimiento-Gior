import { Platform } from 'react-native';
import { idDispositivo } from './dispositivo';
import { VERSION_TERMINOS, leerSeguimientoPropio, type ConfigSeguimiento, type DefinicionFormulario, type SeguimientoPropio, type Valores } from '@gior/shared';
import type { Posicion } from './ubicacion';
import { supabase } from './supabase';
import { conCache } from './almacen';
import type { AccionGuardada } from '@/utils/cola';
import type { DatosCierre, MaterialEntregado } from '@/utils/cierre';
import { errorServidor } from '@/utils/errores';
import { rangoMes, type OrdenAlmanaque } from '@/utils/almanaque';
import { ESTADOS_ABIERTOS, aOrden, ordenarOrdenes, type AccionOrden, type OrdenApp } from '@/utils/ordenes';

/**
 * Todo lo que la app lee o escribe pasa por acá. Cada consulta va con la sesión del técnico:
 * la base (RLS) decide qué puede ver y hacer; la app no tiene ningún permiso especial.
 */
export interface EmpresaApp {
  id: string;
  nombre: string;
}

export interface DetalleOrden extends OrdenApp {
  equipos: { id: string; codigo: string; nombre: string }[];
  /** Falta en lo guardado por versiones anteriores (ADR 202). */
  localId?: string | null;
  /** Dónde queda el local, para "Cómo llegar". Falta en lo guardado por versiones anteriores. */
  lugar?: { lat: number | null; lng: number | null; direccion: string | null };
}

const COLUMNAS = 'id, numero, titulo, descripcion, estado, prioridad, tipo, programada_para, vence_en, version, locales (nombre, direccion, lat, lng)';

export function fallo(error: { message?: string; code?: string } | null): never {
  throw errorServidor(error);
}

export async function misEmpresas(): Promise<EmpresaApp[]> {
  const { data, error } = await supabase.from('empresas').select('id, nombre').eq('activo', true).order('nombre');
  if (error) fallo(error);
  return data ?? [];
}

export async function aceptoTerminos(empresaId: string, usuarioId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('terminos_aceptaciones')
    .select('id')
    .eq('empresa_id', empresaId)
    .eq('usuario_id', usuarioId)
    .eq('version', VERSION_TERMINOS)
    .limit(1);
  if (error) fallo(error);
  return (data ?? []).length > 0;
}

/** Registra la aceptación: la base pone la fecha y hora del servidor y el usuario de la sesión. */
export async function aceptarTerminos(empresaId: string): Promise<void> {
  const plataforma = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';
  const { error } = await supabase.from('terminos_aceptaciones').insert({
    empresa_id: empresaId,
    version: VERSION_TERMINOS,
    plataforma,
    dispositivo: `${Platform.OS} ${String(Platform.Version ?? '')}`.trim().slice(0, 200),
  });
  // 23505 = ya estaba aceptada (por ejemplo, desde otro celular): no es un error para el técnico.
  if (error && error.code !== '23505') fallo(error);
}

/** OTs abiertas asignadas al técnico de la sesión. */
export async function misOrdenes(empresaId: string, usuarioId: string): Promise<OrdenApp[]> {
  const { data, error } = await supabase
    .from('ordenes_trabajo')
    .select(`${COLUMNAS}, ot_tecnicos!inner (usuario_id)`)
    .eq('empresa_id', empresaId)
    .eq('ot_tecnicos.usuario_id', usuarioId)
    .in('estado', ESTADOS_ABIERTOS)
    .order('id')
    .limit(500);
  if (error) fallo(error);
  return ordenarOrdenes((data ?? []).map(aOrden));
}

/**
 * Almanaque (ADR 146): las OT del técnico de un mes, de cualquier estado: las programadas en el mes y las que
 * terminó en el mes sin fecha programada. Más las abiertas sin fecha, que van aparte.
 */
export async function ordenesDelMes(empresaId: string, usuarioId: string, mes: string): Promise<OrdenAlmanaque[]> {
  const { desde, hasta } = rangoMes(mes);
  const { data, error } = await supabase
    .from('ordenes_trabajo')
    .select(`${COLUMNAS}, finalizada_en, ot_tecnicos!inner (usuario_id)`)
    .eq('empresa_id', empresaId)
    .eq('ot_tecnicos.usuario_id', usuarioId)
    .neq('estado', 'cancelada')
    .or(
      `and(programada_para.gte.${desde},programada_para.lt.${hasta}),` +
        `and(programada_para.is.null,finalizada_en.gte.${desde},finalizada_en.lt.${hasta}),` +
        `and(programada_para.is.null,estado.in.(${ESTADOS_ABIERTOS.join(',')}))`,
    )
    .order('id')
    .limit(500);
  if (error) fallo(error);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (data ?? []).map((f: any) => ({ ...aOrden(f), finalizadaEn: f.finalizada_en ?? null }));
}
export const ordenesDelMesGuardadas = (empresaId: string, usuarioId: string, mes: string) =>
  conCache(`almanaque.${empresaId}.${usuarioId}.${mes}`, () => ordenesDelMes(empresaId, usuarioId, mes));

export async function detalleOrden(id: string): Promise<DetalleOrden | null> {
  const { data, error } = await supabase
    .from('ordenes_trabajo')
    .select(`${COLUMNAS}, local_id, ot_equipos (equipos (id, codigo, nombre))`)
    .eq('id', id)
    .maybeSingle();
  if (error) fallo(error);
  if (!data) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const f = data as any;
  return {
    ...aOrden(f),
    localId: f.local_id ?? null,
    lugar: { lat: f.locales?.lat != null ? Number(f.locales.lat) : null, lng: f.locales?.lng != null ? Number(f.locales.lng) : null, direccion: f.locales?.direccion ?? null },
    equipos: (f.ot_equipos ?? []).map((e: { equipos: { id: string; codigo: string; nombre: string } }) => e.equipos).filter(Boolean),
  };
}

/**
 * Iniciar, pausar o finalizar con el sello de ubicación (ADR 060): la base valida la transición, el permiso, la
 * versión y que venga la posición, y la guarda en el historial de la OT.
 */
export async function cambiarEstado(id: string, estado: AccionOrden, version: number, posicion: Posicion, motivo?: string): Promise<void> {
  const { error } = await supabase.rpc('cambiar_estado_ot_app', {
    p_ot: id,
    p_estado: estado,
    p_motivo: motivo ?? null,
    p_version: version,
    p_lat: posicion.lat,
    p_lng: posicion.lng,
    p_precision: posicion.precisionM,
    p_simulada: posicion.simulada,
  });
  if (error) fallo(error);
}

/** Configuración de seguimiento de la empresa (la base deja leerla a quien ejecuta OTs). */
export async function configSeguimiento(empresaId: string): Promise<ConfigSeguimiento | null> {
  const { data, error } = await supabase
    .from('config_seguimiento')
    .select('activo, intervalo_seg, distancia_m, distancia_minima_m, dias, hora_desde, hora_hasta')
    .eq('empresa_id', empresaId)
    .maybeSingle();
  if (error) fallo(error);
  if (!data) return null;
  return {
    activo: data.activo,
    intervaloSeg: data.intervalo_seg,
    distanciaM: data.distancia_m,
    distanciaMinimaM: data.distancia_minima_m,
    dias: data.dias,
    horaDesde: String(data.hora_desde).slice(0, 5),
    horaHasta: String(data.hora_hasta).slice(0, 5),
  };
}

/** El tilde de 24 horas y los turnos publicados cercanos del técnico conectado (ADR 152). */
export async function miSeguimiento(empresaId: string): Promise<SeguimientoPropio> {
  const { data, error } = await supabase.rpc('mi_seguimiento', { p_empresa: empresaId });
  if (error) fallo(error);
  return leerSeguimientoPropio(data);
}

/** Manda una posición de seguimiento. La base decide si la guarda (horario, mismo lugar). */
export async function enviarPosicion(empresaId: string, p: Posicion, registradaEn: Date): Promise<{ guardada: boolean }> {
  const { data, error } = await supabase.rpc('registrar_ubicacion', {
    p_empresa: empresaId,
    p_lat: p.lat,
    p_lng: p.lng,
    p_precision: p.precisionM,
    p_registrada_en: registradaEn.toISOString(),
    p_origen: 'seguimiento',
    p_simulada: p.simulada,
    p_dispositivo: idDispositivo(),
  });
  if (error) fallo(error);
  return { guardada: (data as { guardada?: boolean } | null)?.guardada === true };
}

/** Registra el celular para recibir avisos push (ADR 061). */
export async function registrarDispositivoPush(empresaId: string, token: string, plataforma: 'android' | 'ios' | 'web') {
  const { error } = await supabase.rpc('registrar_dispositivo_push', { p_empresa: empresaId, p_token: token, p_plataforma: plataforma });
  if (error) fallo(error);
}

/** Al salir, el celular deja de recibir los avisos de esta persona. */
export async function quitarDispositivoPush(token: string) {
  const { error } = await supabase.rpc('quitar_dispositivo_push', { p_token: token });
  if (error) fallo(error);
}

export interface FormularioDeOrden {
  /** id del vínculo ot_formularios (es lo que se completa). */
  id: string;
  nombre: string;
  definicion: DefinicionFormulario;
  respuesta: { estado: 'borrador' | 'enviada'; valores: Valores; version: number } | null;
}

/**
 * Equipos del local de la OT y especialidades, para las preguntas de recorrida (ADR 114). Si la persona no puede
 * verlos (RLS), vuelve la lista vacía y el formulario igual se completa.
 */
export async function datosRelevamiento(otId: string): Promise<{ equipos: { id: string; codigo: string; nombre: string }[]; especialidades: { id: string; nombre: string }[] }> {
  const { data: ot } = await supabase.from('ordenes_trabajo').select('local_id').eq('id', otId).maybeSingle();
  const [equipos, areas] = await Promise.all([
    ot?.local_id
      ? supabase.from('equipos').select('id, codigo, nombre').eq('local_id', ot.local_id).eq('activo', true).neq('estado', 'de_baja').order('nombre')
      : Promise.resolve({ data: [] as { id: string; codigo: string; nombre: string }[] }),
    supabase.from('areas').select('id, nombre').eq('activo', true).order('nombre'),
  ]);
  return {
    equipos: (equipos.data ?? []) as { id: string; codigo: string; nombre: string }[],
    especialidades: (areas.data ?? []) as { id: string; nombre: string }[],
  };
}

/** Formularios de la OT con la versión que se usa y la respuesta guardada (si hay). */
export async function formulariosOrden(otId: string): Promise<FormularioDeOrden[]> {
  const [vinculos, respuestas] = await Promise.all([
    supabase.from('ot_formularios').select('id, formularios (nombre), formulario_versiones (definicion)').eq('ot_id', otId).order('creado_en'),
    supabase.from('respuestas_formulario').select('ot_formulario_id, estado, valores, version').eq('ot_id', otId),
  ]);
  if (vinculos.error) fallo(vinculos.error);
  if (respuestas.error) fallo(respuestas.error);
  const porVinculo = new Map((respuestas.data ?? []).map((r) => [r.ot_formulario_id as string, r]));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (vinculos.data ?? []).map((f: any) => {
    const r = porVinculo.get(f.id);
    return {
      id: f.id,
      nombre: f.formularios?.nombre ?? '',
      definicion: f.formulario_versiones?.definicion ?? { version_esquema: 1, secciones: [] },
      respuesta: r ? { estado: r.estado, valores: (r.valores ?? {}) as Valores, version: r.version as number } : null,
    };
  });
}

/** Guarda el borrador o envía la respuesta (la base controla técnico asignado, OT en curso y versión). */
export async function guardarRespuesta(
  otFormularioId: string,
  datos: { valores: Valores; noConforme: boolean; camposNoConformes: string[] },
  enviar: boolean,
  version: number | null,
): Promise<number> {
  const { data, error } = await supabase.rpc('guardar_respuesta_formulario', {
    p_ot_formulario: otFormularioId,
    p_valores: datos.valores,
    p_no_conforme: datos.noConforme,
    p_campos_no_conformes: datos.camposNoConformes,
    p_enviar: enviar,
    ...(version === null ? {} : { p_version: version }),
  });
  if (error) fallo(error);
  return data as number;
}

// -------------------------------------------------------------------------------------
// Sin señal (ADR 062): lo último que bajó queda en el celular y lo hecho se manda después.
// -------------------------------------------------------------------------------------

export const misOrdenesGuardadas = (empresaId: string, usuarioId: string) =>
  conCache(`ordenes.${empresaId}.${usuarioId}`, () => misOrdenes(empresaId, usuarioId));
export const detalleOrdenGuardado = (id: string) => conCache(`ot.${id}`, () => detalleOrden(id));
export const formulariosOrdenGuardados = (otId: string) => conCache(`formularios.${otId}`, () => formulariosOrden(otId));

/** Manda un cambio de estado hecho sin señal (idempotente: el id de la acción es la operación). */
export async function sincronizarEstado(item: AccionGuardada): Promise<{ estado: 'aplicada' | 'rechazada'; mensaje?: string }> {
  const { data, error } = await supabase.rpc('sincronizar_estado_ot', {
    p_operacion: item.id,
    p_ot: item.otId,
    p_estado: item.estado,
    p_motivo: item.motivo ?? null,
    p_lat: item.posicion.lat,
    p_lng: item.posicion.lng,
    p_precision: item.posicion.precisionM,
    p_simulada: item.posicion.simulada,
    p_hora: item.hora,
  });
  if (error) fallo(error);
  return data as { estado: 'aplicada' | 'rechazada'; mensaje?: string };
}

/**
 * Finaliza con el cierre (ADR 149). Idempotente: el id de la operación es el de la cola; con señal se usa uno nuevo.
 * La base revisa formularios, firmas y materiales; si algo falta devuelve "rechazada" con el motivo.
 */
export async function finalizarConCierre(
  operacion: string,
  otId: string,
  cierre: DatosCierre,
  posicion: { lat: number; lng: number; precisionM: number | null; simulada: boolean },
  hora: string,
): Promise<{ estado: 'aplicada' | 'rechazada'; mensaje?: string }> {
  const { data, error } = await supabase.rpc('finalizar_ot_app', {
    p_operacion: operacion,
    p_ot: otId,
    p_cierre: cierre,
    p_lat: posicion.lat,
    p_lng: posicion.lng,
    p_precision: posicion.precisionM,
    p_simulada: posicion.simulada,
    p_hora: hora,
  });
  if (error) fallo(error);
  return data as { estado: 'aplicada' | 'rechazada'; mensaje?: string };
}

/** Lo entregado al técnico para la OT (entregas firmadas de las solicitudes de la OT). */
async function materialesEntregados(otId: string): Promise<MaterialEntregado[]> {
  const { data, error } = await supabase.rpc('materiales_entregados_ot', { p_ot: otId });
  if (error) fallo(error);
  return ((data ?? []) as { solicitud_item_id: string; descripcion: string; unidad: string; entregado: number }[]).map((m) => ({
    solicitudItemId: m.solicitud_item_id,
    descripcion: m.descripcion,
    unidad: m.unidad,
    entregado: Number(m.entregado),
  }));
}
export const materialesEntregadosGuardados = (otId: string) => conCache(`entregados.${otId}`, () => materialesEntregados(otId));

/** Manda una respuesta guardada sin señal con la versión que tenga ahora la base. Si ya estaba enviada, no hace nada. */
export async function guardarRespuestaCola(
  otFormularioId: string,
  datos: { valores: Valores; noConforme: boolean; camposNoConformes: string[] },
  enviar: boolean,
): Promise<void> {
  const { data, error } = await supabase.from('respuestas_formulario').select('estado, version').eq('ot_formulario_id', otFormularioId).maybeSingle();
  if (error) fallo(error);
  if (data?.estado === 'enviada') return;
  await guardarRespuesta(otFormularioId, datos, enviar, (data?.version as number | undefined) ?? null);
}
