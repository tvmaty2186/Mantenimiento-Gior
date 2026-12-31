/**
 * Historial de cambios (ADR 042): cómo mostrar las filas de public.auditoria a una persona.
 * Lógica pura: la usan el repositorio real y el de demostración.
 */
import { esCodigoPermiso, fechaHoraLatina, PERMISOS } from '@gior/shared';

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
  solicitud_items: 'Ítem de un pedido',
  solicitud_historial: 'Cambio de un pedido',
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
  solicitudes: 'Pedido',
  entregas: 'Entrega',
  herramientas: 'Herramienta',
  asignaciones_herramienta: 'Préstamo o asignación',
  herramientas_declaradas: 'Herramienta declarada',
  auditorias_herramienta: 'Auditoría de herramientas',
  auditoria_respuestas: 'Respuesta de auditoría',
  auditoria_items: 'Herramienta auditada',
  auditoria_programas: 'Auditoría programada',
  config_sistema: 'Marca del sistema',
  area_solicitud_miembros: 'Persona de un sector de pedidos',
  areas_solicitud: 'Sector de pedidos',
  tipos_solicitud: 'Tipo de pedido',
  dispositivos_push: 'Celular para avisos',
  errores_grupos: 'Error del sistema',
  fichas_turno: 'Fichada de turno',
  legajos: 'Legajo',
  pedidos_ubicacion: 'Pedido de ubicación',
  propuestas_ia: 'Sugerencia de la IA',
  stock_reservas: 'Reserva de stock',
  visitas_local: 'Visita a un local',
  cierres_ot: 'Cierre del técnico en una OT',
  ot_materiales_usados: 'Material usado en una OT',
  cuadrillas: 'Cuadrilla',
  cuadrilla_integrantes: 'Técnico de una cuadrilla',
  tareas_diarias: 'Tarea del informe diario',
  revisiones_informe: 'Revisión del informe diario',
  tarea_participantes: 'Compañero de una tarea',
  vehiculos: 'Vehículo',
  vehiculo_usos: 'Vehículo de un día',
  vehiculo_entregas: 'Entrega de un vehículo',
  vehiculo_eventos: 'Pendiente de un vehículo',
  vehiculo_reglas: 'Cuidado de un vehículo',
  proveedores: 'Proveedor',
  proveedor_especialidades: 'Especialidad de un proveedor',
  ot_proveedores: 'Proveedor de una OT',
  vehiculo_multas: 'Multa de un vehículo',
  marcas_locales: 'Marca de locales',
  tipos_equipo: 'Tipo de equipo',
  membresia_tecnicos: 'Técnico a cargo de una persona',
  fotos_perfil: 'Foto de una persona',
  publicaciones_turnos: 'Publicación de turnos',
  turnos_publicados: 'Turno publicado',
  solicitud_entregas: 'Entrega de un pedido',
  terminos_aceptaciones: 'Términos aceptados',
};

/** Tablas con número propio y cómo se muestra (informe 16/12: la solicitud aparecía como "1"). */
const PREFIJO: Record<string, string> = { ordenes_trabajo: 'OT', tickets: 'TK', solicitudes: 'SOL', entregas: 'ENT' };
export const codigoNumero = (prefijo: string, numero: number) => `${prefijo}-${String(numero).padStart(6, '0')}`;

/** Columnas que apuntan a un registro con número: se buscan para decir de qué es la fila (ej.: "OT-000012"). */
export const REFERENCIAS: Record<string, { tabla: string; prefijo: string }> = {
  ot_id: { tabla: 'ordenes_trabajo', prefijo: 'OT' },
  ticket_id: { tabla: 'tickets', prefijo: 'TK' },
  solicitud_id: { tabla: 'solicitudes', prefijo: 'SOL' },
  entrega_id: { tabla: 'entregas', prefijo: 'ENT' },
};

/** Columnas con la persona de la fila (para "Turno de Matías"). */
const COLUMNAS_PERSONA = ['usuario_id', 'tecnico_id'] as const;

/** Lo que hace falta buscar para describir filas sin nombre propio: personas y registros con número. */
export function idsParaDescribir(filas: Array<{ antes: Fila | null; despues: Fila | null }>) {
  const personas = new Set<string>();
  const referencias = new Map<string, Set<string>>();
  for (const { antes, despues } of filas) {
    const f = despues ?? antes ?? {};
    for (const c of COLUMNAS_PERSONA) if (typeof f[c] === 'string') personas.add(f[c] as string);
    for (const [c, r] of Object.entries(REFERENCIAS)) {
      if (typeof f[c] !== 'string') continue;
      if (!referencias.has(r.tabla)) referencias.set(r.tabla, new Set());
      referencias.get(r.tabla)!.add(f[c] as string);
    }
  }
  return { personas: [...personas], referencias };
}

/** Lo que se buscó para describir filas: nombres de personas y códigos (id → "OT-000012"). */
export interface ContextoRegistro {
  tabla?: string;
  nombres?: Map<string, string>;
  codigos?: Map<string, string>;
}

/** Cambios por página del Historial (ADR 158): traer todos juntos tardaba varios segundos. */
export const POR_PAGINA_HISTORIAL = 50;

/** Tablas que se registran muy seguido y no aportan al historial (posiciones GPS, avisos, si alguien los leyó, celulares
 *  y navegadores que se anotan solos para recibirlos, y preferencias). */
export const TABLAS_OCULTAS = [
  'ubicaciones_tecnico', 'notificaciones', 'notificacion_lecturas', 'dispositivos_push', 'suscripciones_avisos_web', 'preferencias_avisos',
  'preferencias_usuario',
] as const;

export const nombreTabla = (tabla: string) => NOMBRE_TABLA[tabla] ?? 'Otro registro';

/** Columnas que cambian solas en cada guardado: no se muestran como cambio. */
const META = new Set(['version', 'actualizado_en', 'actualizado_por', 'creado_en', 'creado_por', 'id', 'empresa_id']);
/** Columnas internas que no le dicen nada a la gente (informe 16/12: "hash contenido"). */
const INTERNAS = new Set(['hash_contenido', 'hora_servidor', 'busqueda', 'token', 'token_hash', 'clave', 'sha256', 'huella', 'orden', 'push_estado',
  'push_solicitud', 'push_tokens', 'simulada', 'credencial', 'tipo_mime', 'ubicacion_origen', 'ubicacion_precision_m', 'plantilla_origen_id', 'version_publicada']);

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
  foto_archivo_id: 'Foto',
  ot_id: 'OT',
  ticket_id: 'Ticket',
  solicitud_id: 'Pedido',
  entrega_id: 'Entrega',
  area_gestion_id: 'Especialidad',
  equipo_id: 'Equipo',
  formulario_id: 'Formulario',
  deposito_id: 'Depósito',
  articulo_id: 'Artículo',
  herramienta_id: 'Herramienta',
  sitio_id: 'Sitio',
  plan_id: 'Plan',
  unido_a_id: 'Unido al ticket',
  programada_para: 'Programada para',
  iniciada_en: 'Empezó',
  finalizada_en: 'Terminó',
  validada_en: 'Validada',
  resuelto_en: 'Resuelto',
  estado_anterior: 'Estado anterior',
  estado_nuevo: 'Estado nuevo',
  motivo: 'Motivo',
  comentario: 'Comentario',
  texto: 'Texto',
  cantidad: 'Cantidad',
  tipo: 'Tipo',
  tipos: 'Tipos',
  unidad: 'Unidad',
  categoria: 'Categoría',
  email: 'Mail',
  inicio: 'Inicio',
  fin: 'Fin',
  fecha: 'Fecha',
  hora: 'Hora',
  urgencia: 'Urgencia',
  atencion: 'Atención',
  principal: 'Principal',
  firma: 'Firma',
  nombre_firma: 'Quién firmó',
  interno: 'Interno',
  origen: 'Origen',
  numero: 'Número',
  frecuencia: 'Frecuencia',
  cada: 'Cada',
  fecha_inicio: 'Primera fecha',
  anticipacion_dias: 'Anticipación (días)',
  tolerancia_dias: 'Margen (días)',
  generadas: 'OT generadas',
  proxima_fecha: 'Próxima fecha',
  desde_realizada: 'Contar desde que se hizo',
  stock_minimo: 'Stock mínimo',
  proveedor_id: 'Proveedor',
  para_supervisor: 'Lo asigna el coordinador regional',
  quitado_en: 'Se quitó',
  quitado_por: 'Lo quitó',
  ruta: 'Archivo',
  nombre_archivo: 'Nombre del archivo',
  tamano_bytes: 'Tamaño',
  sin_conexion: 'Sin conexión',
  hora_dispositivo: 'Hora del celular',
  precision_m: 'Precisión (m)',
  distancia_local_m: 'Distancia al local (m)',
  revision: 'Revisión',
  respuesta: 'Respuesta',
  valores: 'Respuestas',
  vehiculo_id: 'Vehículo',
  conductor_id: 'Quién maneja',
  conductor: 'Quién maneja',
  item_id: 'Ítem',
  origen_item: 'Ítem de origen',
  hace_falta: 'Qué hace falta',
  reportado_en_ot_id: 'OT donde lo encontró',
  kilometros: 'Kilómetros',
  radio_m: 'Radio (m)',
  razon_social: 'Razón social',
  cuit: 'CUIT',
  nombre_usuario: 'Nombre de usuario',
  seguir_24h: 'Seguir las 24 horas',
  motivo_sin_firma: 'Por qué no firmó el local',
  firma_tecnico: 'Firma del técnico',
  desde_panel: 'Desde el panel',
  devolucion_prevista_en: 'Devolución prevista',
  pide_hasta: 'Pide tenerla hasta',
  pide_motivo: 'Para qué la necesita más días',
  pide_en: 'Cuándo pidió más días',
  prestada_a: 'Prestada a',
  situacion: 'Situación',
  sintomas: 'Qué le pasa',
  distancia_m: 'Distancia (m)',
  distancia_minima_m: 'Distancia mínima (m)',
  intervalo_seg: 'Cada cuántos segundos',
  por_mes: 'Por mes',
  modalidad: 'Modalidad',
  tamano: 'Tamaño',
  terminada_en: 'Terminó',
  pagada_en: 'Pagada',
  aceptado_en: 'Aceptado',
  pedido_en: 'Pedido',
  pedido_por: 'Pedido por',
  respondido_en: 'Respondido',
  publicado_en: 'Publicado',
  publicado_por: 'Publicado por',
  borrador: 'Preguntas',
  definicion: 'Preguntas',
};

/** Nombre del campo para la gente: los conocidos con su nombre; los demás sin "_id" y con mayúscula. */
export const nombreCampo = (c: string) => {
  if (NOMBRE_CAMPO[c]) return NOMBRE_CAMPO[c];
  const t = c.replace(/_id$/, '').replaceAll('_', ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Día o día y hora, para describir una fila (dd/mm/aaaa). */
function fechaDeFila(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const dia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (dia) return `${dia[3]}/${dia[2]}/${dia[1]}`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : fechaHoraLatina(d);
  }
  return null;
}

/** "Administrar vehículos" en vez de "vehiculos.administrar" (ADR 158). */
const nombrePermiso = (codigo: string | null) => (codigo && esCodigoPermiso(codigo) ? PERMISOS[codigo].descripcion : codigo);

/**
 * Cómo se llama el registro (para la tabla): código y título, nombre, código, título o descripción.
 * Si la fila no tiene nombre propio, dice de qué es: la OT o la solicitud, la persona y la fecha
 * (informe 16/12: filas que decían "—").
 */
export function tituloRegistro(antes: Fila | null, despues: Fila | null, c: ContextoRegistro = {}): string {
  const f = despues ?? antes ?? {};
  const texto = (k: string) => (typeof f[k] === 'string' && (f[k] as string).trim() ? (f[k] as string).trim() : null);
  const prefijo = c.tabla ? PREFIJO[c.tabla] : undefined;
  if (prefijo && typeof f.numero === 'number') {
    const t = texto('titulo') ?? texto('nombre');
    return (t ? `${codigoNumero(prefijo, f.numero)} · ${t}` : codigoNumero(prefijo, f.numero)).slice(0, 120);
  }
  const nombre = texto('nombre');
  const codigo = texto('codigo');
  if (nombre && codigo) return `${codigo} · ${nombre}`.slice(0, 120);
  const propio = nombre ?? codigo ?? texto('titulo') ?? texto('descripcion') ?? nombrePermiso(texto('permiso_codigo')) ?? texto('email');
  if (propio) return propio.slice(0, 120);
  const partes: string[] = [];
  for (const col of Object.keys(REFERENCIAS)) {
    const codigoRef = typeof f[col] === 'string' ? c.codigos?.get(f[col] as string) : undefined;
    if (codigoRef) partes.push(codigoRef);
  }
  for (const col of COLUMNAS_PERSONA) {
    const persona = typeof f[col] === 'string' ? c.nombres?.get(f[col] as string) : undefined;
    if (persona) {
      partes.push(persona);
      break;
    }
  }
  const fecha = ['inicio', 'fecha', 'dia', 'programada_para'].map((k) => fechaDeFila(f[k])).find((x) => x);
  if (fecha) partes.push(fecha);
  if (partes.length === 0 && typeof f.numero === 'number') partes.push(String(f.numero));
  if (partes.length === 0 && texto('motivo')) partes.push(texto('motivo')!);
  return partes.length ? partes.join(' · ').slice(0, 120) : '—';
}

const igual = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Campos que cambiaron (en un alta o una baja: los que tienen dato). */
export function camposCambiados(accion: AccionCambio, antes: Fila | null, despues: Fila | null): string[] {
  if (accion === 'UPDATE') {
    const claves = new Set([...Object.keys(antes ?? {}), ...Object.keys(despues ?? {})]);
    return [...claves].filter((k) => !META.has(k) && !INTERNAS.has(k) && !igual(antes?.[k], despues?.[k]));
  }
  const f = (accion === 'INSERT' ? despues : antes) ?? {};
  return Object.keys(f).filter((k) => !META.has(k) && !INTERNAS.has(k) && f[k] !== null && f[k] !== '' && !(Array.isArray(f[k]) && (f[k] as unknown[]).length === 0));
}

/** Valores internos comunes con su nombre para la gente (estados y tipos). */
const VALOR_COMUN: Record<string, string> = {
  en_curso: 'En curso',
  en_revision: 'En revisión',
  en_reparacion: 'En reparación',
  convertido_en_ot: 'Con OT',
  movil_tecnico: 'Móvil del técnico',
  locales_asignados: 'Locales asignados',
  la_tengo: 'La tengo',
  danada: 'Dañada',
  en_panol: 'En pañol',
  panol: 'Pañol',
  agente_ia: 'Agente de IA',
  epp: 'EPP',
  inmediata: 'A la guardia',
  programada: 'En su fecha',
  prestamo: 'Préstamo',
  asignacion: 'Asignación',
  habilitacion: 'Habilitación',
  garantia: 'Garantía',
  deposito: 'Depósito',
  sin_ubicacion: 'Sin ubicación',
  seguimiento: 'Seguimiento',
  accion: 'Acción',
};

/** Valor de un campo como texto corto. */
export function valorLegible(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (typeof v === 'string') {
    if (UUID.test(v)) return 'Otro registro (vinculado)';
    if (VALOR_COMUN[v]) return VALOR_COMUN[v];
    if (esCodigoPermiso(v)) return PERMISOS[v].descripcion;
    // Estados y tipos guardados en minúscula ("asignada", "en_curso"): con mayúscula y espacios.
    if (/^([a-z]{3,}|[a-z]{2,}(_[a-z]+)+)$/.test(v)) return (v.charAt(0).toUpperCase() + v.slice(1)).replaceAll('_', ' ');
    const fecha = fechaDeFila(v);
    if (fecha && /^\d{4}-\d{2}-\d{2}$/.test(v)) return fecha;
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

/**
 * "Qué cambió" en la lista: en un cambio, "Estado: Asignada → En curso" (hasta 3 campos); en un alta o una baja,
 * los nombres de los campos. Sin nombres internos (informe 16/12).
 */
export function resumenCambios(accion: AccionCambio, antes: Fila | null, despues: Fila | null, campos: string[]): string {
  const corto = (v: unknown) => {
    if (typeof v === 'string' && UUID.test(v)) return null;
    const t = valorLegible(v);
    return t.length <= 40 ? t : null;
  };
  const maximo = accion === 'UPDATE' ? 3 : 6;
  const partes = campos.slice(0, maximo).map((k) => {
    if (accion !== 'UPDATE') return nombreCampo(k);
    const a = corto(antes?.[k]);
    const d = corto(despues?.[k]);
    return a !== null && d !== null ? `${nombreCampo(k)}: ${a} → ${d}` : nombreCampo(k);
  });
  if (campos.length > maximo) partes.push(`y ${campos.length - maximo} más`);
  return partes.join(accion === 'UPDATE' ? '; ' : ', ');
}
