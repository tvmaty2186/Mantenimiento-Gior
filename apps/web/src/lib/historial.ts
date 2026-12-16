/**
 * Historial de cambios (ADR 042): cómo mostrar las filas de public.auditoria a una persona.
 * Lógica pura: la usan el repositorio real y el de demostración.
 */
import { fechaHoraLatina } from '@gior/shared';

export type AccionCambio = 'INSERT' | 'UPDATE' | 'DELETE';
export type Fila = Record<string, unknown>;

/** Nombre de cada tabla para la gente. Las que no están se muestran como "Otro registro". */
export const NOMBRE_TABLA: Record<string, string> = {
  empresas: 'Empresa',
  usuarios: 'Persona',
  membresias: 'Acceso de una persona',
  membresia_locales: 'Locales de una persona',
  roles: 'Rol',
  rol_permisos: 'Permiso de un rol',
  locales: 'Local',
  equipos: 'Equipo',
  areas_gestion: 'Sector',
  formularios: 'Formulario',
  ordenes_trabajo: 'Orden de trabajo',
  tickets: 'Ticket',
  planes_mantenimiento: 'Plan preventivo',
  documentos: 'Documento',
  archivos: 'Archivo',
  conformidades: 'Conformidad',
  respuestas_formulario: 'Respuesta de formulario',
  formulario_versiones: 'Versión de formulario',
  equipo_etiquetas: 'Etiqueta QR',
  equipo_traslados: 'Traslado de equipo',
  ot_comentarios: 'Comentario de una OT',
  ot_tecnicos: 'Técnico de una OT',
  ot_equipos: 'Equipo de una OT',
  ot_formularios: 'Formulario de una OT',
  ot_historial: 'Cambio de estado de una OT',
  ticket_mensajes: 'Mensaje de un ticket',
  solicitud_items: 'Ítem de una solicitud',
  solicitud_historial: 'Cambio de una solicitud',
  stock_movimientos: 'Movimiento de stock',
  entregas_programadas: 'Entrega a un técnico',
  entregas_programadas_items: 'Ítem de una entrega',
  entrega_recepciones: 'Firma de una entrega',
  herramienta_movimientos: 'Movimiento de herramienta',
  tecnico_especialidades: 'Especialidad de un técnico',
  tecnico_locales: 'Local de un técnico',
  invitaciones: 'Invitación',
  config_despacho: 'Configuración del despacho',
  config_seguimiento: 'Configuración del GPS',
  turnos: 'Turno',
  articulos: 'Artículo',
  depositos: 'Depósito',
  sitios: 'Sitio',
  solicitudes: 'Solicitud',
  entregas: 'Entrega',
  herramientas: 'Herramienta',
  asignaciones_herramienta: 'Préstamo o asignación',
  herramientas_declaradas: 'Herramienta declarada',
  auditorias_herramienta: 'Auditoría de herramientas',
  auditoria_respuestas: 'Respuesta de auditoría',
  auditoria_items: 'Herramienta auditada',
  auditoria_programas: 'Auditoría programada',
  config_sistema: 'Marca del sistema',
};

/** Tablas que se registran muy seguido y no aportan al historial (posiciones GPS, avisos, preferencias). */
/** Máximo de cambios que muestra el Historial; si se llega, la pantalla pide achicar las fechas. */
export const LIMITE_HISTORIAL = 1000;

export const TABLAS_OCULTAS = ['ubicaciones_tecnico', 'notificaciones', 'preferencias_avisos', 'preferencias_usuario'] as const;

export const nombreTabla = (tabla: string) => NOMBRE_TABLA[tabla] ?? 'Otro registro';

/** Columnas que cambian solas en cada guardado: no se muestran como cambio. */
const META = new Set(['version', 'actualizado_en', 'actualizado_por', 'creado_en', 'creado_por', 'id', 'empresa_id']);

/** Nombres de columnas comunes para la gente; las demás se muestran con espacios. */
const NOMBRE_CAMPO: Record<string, string> = {
  nombre: 'Nombre',
  apellido: 'Apellido',
  codigo: 'Código',
  descripcion: 'Descripción',
  direccion: 'Dirección',
  telefono: 'Teléfono',
  horario: 'Horario',
  estado: 'Estado',
  activo: 'Activo',
  titulo: 'Título',
  prioridad: 'Prioridad',
  vence_en: 'Vence',
  rol_id: 'Rol',
  local_id: 'Local',
  tecnico_id: 'Técnico',
  usuario_id: 'Persona',
  lat: 'Latitud',
  lng: 'Longitud',
  marca: 'Marca',
  modelo: 'Modelo',
  nro_serie: 'Número de serie',
  notas: 'Notas',
  permiso_codigo: 'Permiso',
  alcance: 'Alcance',
  logo_ruta: 'Logo',
  imagen_ruta: 'Imagen',
};

export const nombreCampo = (c: string) => NOMBRE_CAMPO[c] ?? c.replaceAll('_', ' ');

/** Cómo se llama el registro (para la tabla): nombre, código, título o descripción. */
export function tituloRegistro(antes: Fila | null, despues: Fila | null): string {
  const f = despues ?? antes ?? {};
  const texto = (k: string) => (typeof f[k] === 'string' && (f[k] as string).trim() ? (f[k] as string).trim() : null);
  const nombre = texto('nombre');
  const codigo = texto('codigo');
  if (nombre && codigo) return `${codigo} · ${nombre}`;
  const numero = typeof f.numero === 'number' ? String(f.numero) : null;
  return (nombre ?? codigo ?? texto('titulo') ?? texto('descripcion') ?? texto('permiso_codigo') ?? texto('email') ?? numero ?? '—').slice(0, 120);
}

const igual = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Campos que cambiaron (en un alta o una baja: los que tienen dato). */
export function camposCambiados(accion: AccionCambio, antes: Fila | null, despues: Fila | null): string[] {
  if (accion === 'UPDATE') {
    const claves = new Set([...Object.keys(antes ?? {}), ...Object.keys(despues ?? {})]);
    return [...claves].filter((k) => !META.has(k) && !igual(antes?.[k], despues?.[k]));
  }
  const f = (accion === 'INSERT' ? despues : antes) ?? {};
  return Object.keys(f).filter((k) => !META.has(k) && f[k] !== null && f[k] !== '' && !(Array.isArray(f[k]) && (f[k] as unknown[]).length === 0));
}

/** Valor de un campo como texto corto. */
export function valorLegible(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) {
      const d = new Date(v);
      if (!Number.isNaN(d.getTime())) {
        return fechaHoraLatina(d);
      }
    }
    return v.length > 300 ? `${v.slice(0, 300)}…` : v;
  }
  if (typeof v === 'number') return v.toLocaleString('es-AR');
  const json = JSON.stringify(v);
  return json.length > 300 ? `${json.slice(0, 300)}…` : json;
}
