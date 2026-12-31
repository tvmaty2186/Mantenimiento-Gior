import 'server-only';
import type { CodigoError, Plan, PrioridadOrden } from '@/lib/datos/tipos';
import { clienteServidor, configSupabase } from '@/lib/supabase/servidor';

interface ErrorPostgres {
  code?: string;
  message: string;
  hint?: string | null;
}

/** Los errores de reglas propias vienen en español; los de Postgres (en inglés) no se muestran. */
const esMensajePropio = (m: string) => /[áéíóúñ¿]|^(No |El |La |Un |Una |Los |Las |Sin |Solo |Ese |Esa )/.test(m);

/** Traduce los errores de la base a mensajes para la persona (los de reglas ya vienen en español). */
export function traducir(error: ErrorPostgres): { ok: false; codigo: CodigoError; mensaje: string } {
  switch (error.code) {
    case '42501':
      return { ok: false, codigo: 'sin_permiso', mensaje: error.message.startsWith('new row') ? 'No tenés permiso para hacer esto.' : error.message };
    case '40001':
      return { ok: false, codigo: 'conflicto', mensaje: 'Otra persona modificó este registro. Recargá la página y volvé a intentar.' };
    case '23514':
      if (error.hint === 'ultimo_administrador') {
        return { ok: false, codigo: 'ultimo_admin', mensaje: 'La empresa tiene que tener al menos un gerente activo.' };
      }
      return {
        ok: false,
        codigo: 'validacion',
        mensaje: esMensajePropio(error.message) ? error.message : 'Revisá los datos: hay un valor fuera de lo permitido.',
      };
    case '23505':
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un registro con ese nombre o código.' };
    case '22023':
      return { ok: false, codigo: 'validacion', mensaje: error.message };
    case 'P0001':
    case 'P0002':
      if (esMensajePropio(error.message)) return { ok: false, codigo: 'validacion', mensaje: error.message };
      console.error('Error de base de datos', error);
      return { ok: false, codigo: 'error', mensaje: 'No se pudo completar la acción. Probá de nuevo en unos minutos.' };
    default:
      console.error('Error de base de datos', error);
      return { ok: false, codigo: 'error', mensaje: 'No se pudo completar la acción. Probá de nuevo en unos minutos.' };
  }
}

/** Nombre y apellido de una persona traída con `usuarios (nombre, apellido)` (en el mapa y las listas se ven los dos). */
export function nombreCompleto(u: { nombre?: string | null; apellido?: string | null } | null | undefined): string | null {
  if (!u) return null;
  return `${u.nombre ?? ''} ${u.apellido ?? ''}`.trim();
}

/** URL pública de una imagen del bucket 'marca' (ADR 039 y 040). */
export function urlMarca(ruta: string | null | undefined): string | null {
  return ruta ? `${configSupabase().url}/storage/v1/object/public/marca/${ruta}` : null;
}

export const COLUMNAS_PLAN =
  'id, titulo, descripcion, local_id, equipo_id, area_gestion_id, formulario_id, prioridad, frecuencia, cada, fecha_inicio, hora, ' +
  'anticipacion_dias, tolerancia_dias, desde_realizada, activo, generadas, proxima_fecha, version, locales (nombre), equipos (nombre), ' +
  'areas_gestion (nombre), formularios (nombre), tecnico_id, usuarios (nombre, apellido)';

export function aPlan(f: any): Plan {
  return {
    id: f.id,
    titulo: f.titulo,
    descripcion: f.descripcion,
    localId: f.local_id,
    localNombre: f.locales?.nombre ?? '',
    equipoId: f.equipo_id,
    equipoNombre: f.equipos?.nombre ?? null,
    areaId: f.area_gestion_id,
    areaNombre: f.areas_gestion?.nombre ?? null,
    formularioId: f.formulario_id,
    formularioNombre: f.formularios?.nombre ?? null,
    tecnicoId: f.tecnico_id ?? null,
    tecnicoNombre: nombreCompleto(f.usuarios),
    prioridad: f.prioridad as PrioridadOrden,
    frecuencia: f.frecuencia,
    cada: f.cada,
    fechaInicio: f.fecha_inicio,
    hora: String(f.hora).slice(0, 5),
    anticipacionDias: f.anticipacion_dias,
    toleranciaDias: f.tolerancia_dias,
    desdeRealizada: f.desde_realizada ?? false,
    activo: f.activo,
    generadas: f.generadas,
    proximaFecha: f.proxima_fecha,
    version: f.version,
  };
}

/** Nombres de personas de la empresa (la tabla de usuarios solo la ve quien tiene usuarios.ver). */
export async function nombres(empresaId: string, ids: Array<string | null | undefined>): Promise<Map<string, string>> {
  const unicos = [...new Set(ids.filter((x): x is string => !!x))];
  if (unicos.length === 0) return new Map();
  const sb = await clienteServidor();
  const { data } = await sb.rpc('nombres_usuarios', { p_empresa: empresaId, p_ids: unicos });
  return new Map(((data ?? []) as Array<{ id: string; nombre: string }>).map((u) => [u.id, u.nombre]));
}
