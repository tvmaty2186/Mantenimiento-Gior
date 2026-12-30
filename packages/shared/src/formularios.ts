/**
 * Formularios dinámicos (ADR 005, doc 05 §4).
 * - La definición es un JSON: secciones → campos, con configuración por tipo y una condición opcional.
 * - Este módulo es la ÚNICA fuente de reglas: lo usan el constructor (web), la app y el servidor.
 *   El servidor siempre vuelve a validar la definición al guardar y las respuestas al enviar.
 */
import { z } from 'zod';
import { fechaHoraLatina, valorALatino } from './fechas';

// Sin código armado al vuelo: la política de contenido del panel no lo deja correr (ADR 186).
z.config({ jitless: true });

// ---------------------------------------------------------------------------------------------
// Catálogo de tipos de campo
// ---------------------------------------------------------------------------------------------

export const TIPOS_CAMPO = [
  'texto_corto',
  'texto_largo',
  'numero',
  'fecha',
  'hora',
  'fecha_hora',
  'lista',
  'opcion_unica',
  'opcion_multiple',
  'si_no',
  'checklist',
  'tareas_hechas',
  'escala',
  'medicion',
  'archivo',
  'imagen',
  'firma',
  'ubicacion',
  'qr_equipo',
  'tareas',
  'equipos_local',
] as const;
export type TipoCampo = (typeof TIPOS_CAMPO)[number];

export type GrupoTipo = 'texto' | 'opciones' | 'numeros' | 'fechas' | 'adjuntos' | 'especiales';

/** Nombre visible (≤ 22 caracteres), grupo y descripción corta de cada tipo, para el constructor. */
export const INFO_TIPO_CAMPO: Record<TipoCampo, { nombre: string; grupo: GrupoTipo; descripcion: string }> = {
  texto_corto: { nombre: 'Texto corto', grupo: 'texto', descripcion: 'Una línea: nombre, código, observación breve.' },
  texto_largo: { nombre: 'Texto largo', grupo: 'texto', descripcion: 'Varias líneas: descripción del trabajo.' },
  numero: { nombre: 'Número', grupo: 'numeros', descripcion: 'Cantidad o valor numérico.' },
  medicion: { nombre: 'Medición', grupo: 'numeros', descripcion: 'Valor con unidad y rango aceptable (ej.: °C).' },
  escala: { nombre: 'Escala', grupo: 'numeros', descripcion: 'Puntaje del 1 al 5 o del 1 al 10.' },
  fecha: { nombre: 'Fecha', grupo: 'fechas', descripcion: 'Día, mes y año.' },
  hora: { nombre: 'Hora', grupo: 'fechas', descripcion: 'Hora y minutos.' },
  fecha_hora: { nombre: 'Fecha y hora', grupo: 'fechas', descripcion: 'Día y hora juntos.' },
  lista: { nombre: 'Lista desplegable', grupo: 'opciones', descripcion: 'Elegir una opción de una lista larga.' },
  opcion_unica: { nombre: 'Opción única', grupo: 'opciones', descripcion: 'Elegir una opción entre pocas.' },
  opcion_multiple: { nombre: 'Opción múltiple', grupo: 'opciones', descripcion: 'Elegir varias opciones.' },
  si_no: { nombre: 'Sí / No', grupo: 'opciones', descripcion: 'Pregunta de sí o no.' },
  checklist: { nombre: 'Checklist', grupo: 'opciones', descripcion: 'Lista de ítems: Bien / Mal / No aplica.' },
  tareas_hechas: { nombre: 'Tareas para tildar', grupo: 'opciones', descripcion: 'Tareas numeradas: se tilda cada una cuando está hecha.' },
  archivo: { nombre: 'Archivo', grupo: 'adjuntos', descripcion: 'PDF, Excel, Word u otros documentos.' },
  imagen: { nombre: 'Foto', grupo: 'adjuntos', descripcion: 'Desde la cámara o la galería.' },
  firma: { nombre: 'Firma', grupo: 'especiales', descripcion: 'Firma con el dedo en la pantalla.' },
  ubicacion: { nombre: 'Ubicación GPS', grupo: 'especiales', descripcion: 'Toma la posición del celular.' },
  qr_equipo: { nombre: 'Escanear QR', grupo: 'especiales', descripcion: 'Lee la etiqueta QR del equipo.' },
  tareas: {
    nombre: 'Tareas a programar',
    grupo: 'especiales',
    descripcion: 'Cada tarea se vuelve un ticket del local al enviar.',
  },
  equipos_local: {
    nombre: 'Equipos del local',
    grupo: 'especiales',
    descripcion: 'Elegir equipos del local de la OT (por ejemplo, los que no funcionan).',
  },
};

export const NOMBRE_GRUPO_TIPO: Record<GrupoTipo, string> = {
  texto: 'Texto',
  opciones: 'Opciones',
  numeros: 'Números',
  fechas: 'Fechas',
  adjuntos: 'Archivos y fotos',
  especiales: 'Especiales',
};

/** Extensiones de archivo que se pueden permitir (doc 05: PDF, Excel, Word, etc.). */
export const EXTENSIONES_ARCHIVO = ['pdf', 'xlsx', 'xls', 'csv', 'docx', 'doc', 'txt', 'jpg', 'png', 'dwg'] as const;
export type ExtensionArchivo = (typeof EXTENSIONES_ARCHIVO)[number];

export const LIMITES_FORMULARIO = {
  secciones: 50,
  campos: 300,
  opciones: 100,
  itemsChecklist: 100,
  etiqueta: 120,
  ayuda: 300,
  tituloSeccion: 80,
  textoOpcion: 120,
  tareas: 50,
  equiposElegidos: 50,
  textoTarea: 500,
  detalleEquipo: 300,
} as const;

// ---------------------------------------------------------------------------------------------
// Esquema de la definición
// ---------------------------------------------------------------------------------------------

const id = z.string().regex(/^[a-z0-9_]{1,40}$/, 'Identificador inválido');
const opcion = z.object({
  id,
  texto: z.string().trim().min(1, 'Hay una opción sin texto.').max(LIMITES_FORMULARIO.textoOpcion),
});
const opciones = z
  .array(opcion)
  .min(1, 'Agregá al menos una opción.')
  .max(LIMITES_FORMULARIO.opciones, `Máximo ${LIMITES_FORMULARIO.opciones} opciones.`);
const numeroFinito = z.number().finite();

export const esquemaConfig = {
  texto_corto: z.object({ max_largo: z.number().int().min(1).max(500).default(200) }),
  texto_largo: z.object({ max_largo: z.number().int().min(1).max(5000).default(2000) }),
  numero: z.object({
    min: numeroFinito.optional(),
    max: numeroFinito.optional(),
    decimales: z.number().int().min(0).max(4).default(0),
    unidad: z.string().trim().max(12).optional(),
  }),
  medicion: z.object({
    unidad: z.string().trim().min(1, 'Indicá la unidad (ej.: °C).').max(12),
    min_ok: numeroFinito.optional(),
    max_ok: numeroFinito.optional(),
    decimales: z.number().int().min(0).max(4).default(1),
  }),
  escala: z.object({
    max: z.union([z.literal(5), z.literal(10)]).default(5),
    etiqueta_min: z.string().trim().max(30).optional(),
    etiqueta_max: z.string().trim().max(30).optional(),
  }),
  fecha: z.object({}),
  hora: z.object({}),
  fecha_hora: z.object({}),
  lista: z.object({ opciones }),
  opcion_unica: z.object({ opciones }),
  opcion_multiple: z.object({
    opciones,
    min_selecciones: z.number().int().min(0).optional(),
    max_selecciones: z.number().int().min(1).optional(),
  }),
  si_no: z.object({}),
  checklist: z.object({
    items: z
      .array(opcion)
      .min(1, 'Agregá al menos un ítem.')
      .max(LIMITES_FORMULARIO.itemsChecklist, `Máximo ${LIMITES_FORMULARIO.itemsChecklist} ítems.`),
    permitir_na: z.boolean().default(true),
  }),
  tareas_hechas: z.object({
    items: z
      .array(opcion)
      .min(1, 'Agregá al menos una tarea.')
      .max(LIMITES_FORMULARIO.itemsChecklist, `Máximo ${LIMITES_FORMULARIO.itemsChecklist} tareas.`),
  }),
  archivo: z.object({
    extensiones: z.array(z.enum(EXTENSIONES_ARCHIVO)).min(1, 'Elegí al menos un tipo de archivo.'),
    max_mb: z.number().int().min(1).max(50).default(20),
    max: z.number().int().min(1).max(10).default(3),
  }),
  imagen: z.object({
    max: z.number().int().min(1).max(20).default(5),
    origen: z.array(z.enum(['camara', 'galeria'])).min(1, 'Elegí cámara, galería o ambas.').default(['camara', 'galeria']),
  }),
  firma: z.object({}),
  ubicacion: z.object({}),
  qr_equipo: z.object({}),
  tareas: z.object({ max: z.number().int().min(1).max(LIMITES_FORMULARIO.tareas).default(20) }),
  equipos_local: z.object({
    /** Al enviar, un ticket por equipo elegido (ADR 114). */
    crear_tickets: z.boolean().default(true),
    /** Al enviar, el equipo pasa a "Fuera de servicio" hasta que se valide la OT que lo repara. */
    marcar_fuera_de_servicio: z.boolean().default(true),
  }),
} satisfies Record<TipoCampo, z.ZodType>;

export type ConfigCampo<T extends TipoCampo> = z.infer<(typeof esquemaConfig)[T]>;

export const OPERADORES = ['igual', 'distinto', 'es_alguno_de', 'tiene_valor', 'fuera_de_rango'] as const;
export type Operador = (typeof OPERADORES)[number];

export const esquemaCondicion = z.object({
  campo: id,
  operador: z.enum(OPERADORES),
  /** Para igual/distinto: valor; para es_alguno_de: lista de ids de opción. */
  valor: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional(),
  /** mostrar: el campo aparece solo si se cumple; obligar: siempre visible y obligatorio si se cumple. */
  accion: z.enum(['mostrar', 'obligar']),
});
export type Condicion = z.infer<typeof esquemaCondicion>;

const baseCampo = {
  id,
  etiqueta: z.string().trim().min(1, 'Hay un campo sin pregunta.').max(LIMITES_FORMULARIO.etiqueta),
  ayuda: z.string().trim().max(LIMITES_FORMULARIO.ayuda).optional(),
  obligatorio: z.boolean().default(false),
  condicion: esquemaCondicion.optional(),
};

export const esquemaCampo = z.discriminatedUnion(
  'tipo',
  TIPOS_CAMPO.map((t) => z.object({ ...baseCampo, tipo: z.literal(t), config: esquemaConfig[t] })) as unknown as [z.ZodObject, ...z.ZodObject[]],
);

export type Campo = {
  [T in TipoCampo]: {
    id: string;
    tipo: T;
    etiqueta: string;
    ayuda?: string | undefined;
    obligatorio: boolean;
    condicion?: Condicion | undefined;
    config: ConfigCampo<T>;
  };
}[TipoCampo];

export interface Seccion {
  id: string;
  titulo: string;
  campos: Campo[];
}

export interface DefinicionFormulario {
  version_esquema: 1;
  secciones: Seccion[];
}

export const esquemaDefinicion = z.object({
  version_esquema: z.literal(1).default(1),
  secciones: z
    .array(
      z.object({
        id,
        titulo: z.string().trim().min(1, 'Hay una sección sin título.').max(LIMITES_FORMULARIO.tituloSeccion),
        campos: z.array(esquemaCampo),
      }),
    )
    .min(1, 'El formulario tiene que tener al menos una sección.')
    .max(LIMITES_FORMULARIO.secciones, `Máximo ${LIMITES_FORMULARIO.secciones} secciones.`),
});

/** Tipos que pueden usarse como disparador de una condición. */
export const TIPOS_CONDICIONABLES: readonly TipoCampo[] = [
  'si_no', 'lista', 'opcion_unica', 'opcion_multiple', 'numero', 'medicion', 'escala', 'texto_corto', 'checklist',
];

export const todosLosCampos = (d: DefinicionFormulario) => d.secciones.flatMap((s) => s.campos);

export interface ProblemaDefinicion {
  /** id del campo o sección con el problema (si aplica). */
  ref?: string | undefined;
  mensaje: string;
}

/**
 * Valida la definición completa: esquema + reglas entre campos.
 * Devuelve la definición normalizada (con valores por defecto) o la lista de problemas.
 */
export function validarDefinicion(
  entrada: unknown,
): { ok: true; definicion: DefinicionFormulario } | { ok: false; problemas: ProblemaDefinicion[] } {
  const r = esquemaDefinicion.safeParse(entrada);
  if (!r.success) {
    return {
      ok: false,
      problemas: r.error.issues.map((i) => ({ mensaje: traducirProblemaZod(i), ref: refDeRuta(entrada, i.path) })),
    };
  }
  const definicion = r.data as DefinicionFormulario;
  const problemas: ProblemaDefinicion[] = [];
  const campos = todosLosCampos(definicion);
  if (campos.length > LIMITES_FORMULARIO.campos) {
    problemas.push({ mensaje: `El formulario tiene ${campos.length} campos. El máximo es ${LIMITES_FORMULARIO.campos}.` });
  }

  const ids = new Set<string>();
  for (const s of definicion.secciones) {
    if (ids.has(s.id)) problemas.push({ ref: s.id, mensaje: 'Hay dos secciones con el mismo identificador.' });
    ids.add(s.id);
  }
  const anteriores = new Map<string, Campo>();
  for (const c of campos) {
    if (ids.has(c.id)) problemas.push({ ref: c.id, mensaje: `El campo "${c.etiqueta}" repite un identificador.` });
    ids.add(c.id);

    if ('opciones' in c.config || 'items' in c.config) {
      const lista = 'items' in c.config ? c.config.items : c.config.opciones;
      const que = c.tipo === 'tareas_hechas' ? 'la tarea' : 'la opción';
      const textos = new Set<string>();
      const idsOp = new Set<string>();
      for (const o of lista) {
        const t = o.texto.toLowerCase();
        if (textos.has(t)) problemas.push({ ref: c.id, mensaje: `"${c.etiqueta}": ${que} "${o.texto}" está repetida.` });
        if (idsOp.has(o.id)) problemas.push({ ref: c.id, mensaje: `"${c.etiqueta}": hay opciones con el mismo identificador.` });
        textos.add(t);
        idsOp.add(o.id);
      }
    }
    if (c.tipo === 'numero' && c.config.min !== undefined && c.config.max !== undefined && c.config.min > c.config.max) {
      problemas.push({ ref: c.id, mensaje: `"${c.etiqueta}": el mínimo es mayor que el máximo.` });
    }
    if (c.tipo === 'medicion' && c.config.min_ok !== undefined && c.config.max_ok !== undefined && c.config.min_ok > c.config.max_ok) {
      problemas.push({ ref: c.id, mensaje: `"${c.etiqueta}": el rango aceptable está invertido (mínimo mayor que máximo).` });
    }
    if (c.tipo === 'opcion_multiple') {
      const { min_selecciones: mn, max_selecciones: mx, opciones: ops } = c.config;
      if (mx !== undefined && mx > ops.length) {
        problemas.push({ ref: c.id, mensaje: `"${c.etiqueta}": pide hasta ${mx} opciones pero tiene ${ops.length}.` });
      }
      if (mn !== undefined && mx !== undefined && mn > mx) {
        problemas.push({ ref: c.id, mensaje: `"${c.etiqueta}": el mínimo de opciones es mayor que el máximo.` });
      }
    }
    if (c.condicion) {
      const ref = anteriores.get(c.condicion.campo);
      if (!ref) {
        problemas.push({
          ref: c.id,
          mensaje: `"${c.etiqueta}": la condición tiene que depender de una pregunta anterior del formulario.`,
        });
      } else {
        const p = problemaCondicion(c.condicion, ref);
        if (p) problemas.push({ ref: c.id, mensaje: `"${c.etiqueta}": ${p}` });
      }
    }
    anteriores.set(c.id, c);
  }
  return problemas.length > 0 ? { ok: false, problemas } : { ok: true, definicion };
}

function problemaCondicion(cond: Condicion, ref: Campo): string | null {
  if (!TIPOS_CONDICIONABLES.includes(ref.tipo)) return `una pregunta de tipo ${INFO_TIPO_CAMPO[ref.tipo].nombre} no puede usarse en una condición.`;
  const idsOpciones =
    ref.tipo === 'lista' || ref.tipo === 'opcion_unica' || ref.tipo === 'opcion_multiple'
      ? new Set(ref.config.opciones.map((o) => o.id))
      : null;
  switch (cond.operador) {
    case 'tiene_valor':
      return null;
    case 'fuera_de_rango':
      return ref.tipo === 'medicion' || ref.tipo === 'checklist'
        ? null
        : '"fuera de rango / con fallas" solo se usa con mediciones o checklists.';
    case 'es_alguno_de':
      if (!idsOpciones) return '"es alguna de" solo se usa con preguntas de opciones.';
      if (!Array.isArray(cond.valor) || cond.valor.length === 0) return 'elegí al menos una opción para la condición.';
      return cond.valor.every((v) => idsOpciones.has(v)) ? null : 'la condición usa una opción que ya no existe.';
    case 'igual':
    case 'distinto':
      if (cond.valor === undefined || Array.isArray(cond.valor)) return 'falta el valor de la condición.';
      if (ref.tipo === 'si_no' && typeof cond.valor !== 'boolean') return 'para una pregunta Sí / No elegí Sí o No.';
      if (idsOpciones && (typeof cond.valor !== 'string' || !idsOpciones.has(cond.valor))) {
        return 'la condición usa una opción que ya no existe.';
      }
      if ((ref.tipo === 'numero' || ref.tipo === 'medicion' || ref.tipo === 'escala') && typeof cond.valor !== 'number') {
        return 'el valor de la condición tiene que ser un número.';
      }
      return null;
  }
}

/** Mensajes en inglés que pone zod cuando el esquema no trae uno propio (zod 4). */
const MENSAJE_ZOD_POR_DEFECTO = /^(Invalid|Too (small|big)|Unrecognized|Expected|Required)\b/;

function traducirProblemaZod(i: z.core.$ZodIssue): string {
  if (i.code === 'custom' || (i.message && !MENSAJE_ZOD_POR_DEFECTO.test(i.message))) {
    return i.message;
  }
  if (i.code === 'too_big') return 'Hay un texto o valor más largo/grande de lo permitido.';
  if (i.code === 'too_small') return 'Hay un dato incompleto (texto vacío o valor menor al mínimo).';
  return 'La definición del formulario tiene un dato inválido.';
}

function refDeRuta(entrada: unknown, ruta: readonly PropertyKey[]): string | undefined {
  // Busca el id del campo o sección más cercano en la ruta del error.
  let actual: unknown = entrada;
  let ref: string | undefined;
  for (const paso of ruta) {
    if (actual && typeof actual === 'object') {
      actual = (actual as Record<PropertyKey, unknown>)[paso];
      if (actual && typeof actual === 'object' && 'id' in actual && typeof (actual as { id: unknown }).id === 'string') {
        ref = (actual as { id: string }).id;
      }
    }
  }
  return ref;
}

// ---------------------------------------------------------------------------------------------
// Respuestas: valores, condiciones y validación
// ---------------------------------------------------------------------------------------------

export type EstadoItemChecklist = 'ok' | 'no_ok' | 'na';
export type Adjunto = { adjunto_id: string; nombre?: string };
export const URGENCIAS_TAREA = ['baja', 'media', 'alta', 'urgente'] as const;
export type UrgenciaTarea = (typeof URGENCIAS_TAREA)[number];
export const TEXTO_URGENCIA_TAREA: Record<UrgenciaTarea, string> = { baja: 'Baja', media: 'Media', alta: 'Alta', urgente: 'Urgente' };
/** Tarea relevada (tipo "tareas"): al enviar se vuelve un ticket del local de la OT (ADR 114). */
export type TareaRelevada = { id: string; descripcion: string; especialidad_id: string | null; urgencia: UrgenciaTarea };
/** Equipo elegido (tipo "equipos_local"). `nombre` se guarda para leer la respuesta sin buscar el equipo. */
export type EquipoRelevado = { equipo_id: string; nombre: string; detalle?: string };
export type ValorCampo =
  | string
  | number
  | boolean
  | string[]
  | Record<string, EstadoItemChecklist>
  | Adjunto[]
  | Adjunto
  | { lat: number; lng: number; precision_m?: number }
  | TareaRelevada[]
  | EquipoRelevado[];
export type Valores = Record<string, ValorCampo | null | undefined>;

export const tieneValor = (v: unknown): boolean =>
  v !== null &&
  v !== undefined &&
  v !== '' &&
  !(Array.isArray(v) && v.length === 0) &&
  !(typeof v === 'object' && !Array.isArray(v) && Object.keys(v as object).length === 0);

/** ¿La medición o el checklist tiene algo fuera de lo aceptable? */
export function esNoConforme(campo: Campo, valor: unknown): boolean {
  if (campo.tipo === 'medicion' && typeof valor === 'number') {
    const { min_ok, max_ok } = campo.config;
    return (min_ok !== undefined && valor < min_ok) || (max_ok !== undefined && valor > max_ok);
  }
  if (campo.tipo === 'checklist' && valor && typeof valor === 'object') {
    return Object.values(valor as Record<string, string>).includes('no_ok');
  }
  return false;
}

function cumple(cond: Condicion, ref: Campo, valor: unknown): boolean {
  switch (cond.operador) {
    case 'tiene_valor':
      return tieneValor(valor);
    case 'fuera_de_rango':
      return esNoConforme(ref, valor);
    case 'es_alguno_de': {
      const lista = Array.isArray(cond.valor) ? cond.valor : [];
      return Array.isArray(valor) ? valor.some((v) => lista.includes(String(v))) : lista.includes(String(valor));
    }
    case 'igual':
      return Array.isArray(valor) ? valor.includes(String(cond.valor)) : tieneValor(valor) && valor === cond.valor;
    case 'distinto':
      return tieneValor(valor) && (Array.isArray(valor) ? !valor.includes(String(cond.valor)) : valor !== cond.valor);
  }
}

export interface EstadoCampo {
  visible: boolean;
  obligatorio: boolean;
}

/** Visibilidad y obligatoriedad de cada campo según las respuestas actuales (en orden: no hay ciclos). */
export function evaluarCondiciones(def: DefinicionFormulario, valores: Valores): Map<string, EstadoCampo> {
  const estado = new Map<string, EstadoCampo>();
  const porId = new Map<string, Campo>();
  for (const c of todosLosCampos(def)) {
    porId.set(c.id, c);
    let visible = true;
    let obligatorio = c.obligatorio;
    if (c.condicion) {
      const ref = porId.get(c.condicion.campo);
      const refVisible = ref ? (estado.get(ref.id)?.visible ?? false) : false;
      const ok = !!ref && refVisible && cumple(c.condicion, ref, valores[ref.id]);
      if (c.condicion.accion === 'mostrar') visible = ok;
      else if (ok) obligatorio = true;
    }
    estado.set(c.id, { visible, obligatorio: visible && obligatorio });
  }
  return estado;
}

const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const RE_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const decimalesDe = (n: number) => (Number.isInteger(n) ? 0 : (String(n).split('.')[1]?.length ?? 0));

/** Valida el valor de UN campo (sin contar si es obligatorio). Devuelve un mensaje o null. */
export function validarValor(campo: Campo, v: unknown): string | null {
  const num = () => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  switch (campo.tipo) {
    case 'texto_corto':
    case 'texto_largo':
      if (typeof v !== 'string') return 'Escribí un texto.';
      return v.length > campo.config.max_largo ? `Usá hasta ${campo.config.max_largo} caracteres.` : null;
    case 'numero': {
      const n = num();
      if (n === null) return 'Ingresá un número.';
      const { min, max, decimales } = campo.config;
      if (min !== undefined && n < min) return `El valor mínimo es ${min}.`;
      if (max !== undefined && n > max) return `El valor máximo es ${max}.`;
      if (decimalesDe(n) > decimales) return decimales === 0 ? 'Ingresá un número entero.' : `Usá hasta ${decimales} decimales.`;
      return null;
    }
    case 'medicion': {
      const n = num();
      if (n === null) return 'Ingresá la medición.';
      return decimalesDe(n) > campo.config.decimales ? `Usá hasta ${campo.config.decimales} decimales.` : null;
    }
    case 'escala': {
      const n = num();
      return n === null || !Number.isInteger(n) || n < 1 || n > campo.config.max ? `Elegí un valor del 1 al ${campo.config.max}.` : null;
    }
    case 'fecha':
      return typeof v === 'string' && RE_FECHA.test(v) && !Number.isNaN(Date.parse(v)) ? null : 'Ingresá una fecha válida.';
    case 'hora':
      return typeof v === 'string' && RE_HORA.test(v) ? null : 'Ingresá una hora válida (hh:mm).';
    case 'fecha_hora':
      return typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? null : 'Ingresá una fecha y hora válidas.';
    case 'lista':
    case 'opcion_unica':
      return typeof v === 'string' && campo.config.opciones.some((o) => o.id === v) ? null : 'Elegí una de las opciones.';
    case 'opcion_multiple': {
      if (!Array.isArray(v) || !v.every((x) => campo.config.opciones.some((o) => o.id === x))) return 'Elegí opciones de la lista.';
      if (new Set(v).size !== v.length) return 'Hay opciones repetidas.';
      const { min_selecciones: mn, max_selecciones: mx } = campo.config;
      if (mn !== undefined && v.length < mn) return `Elegí al menos ${mn}.`;
      if (mx !== undefined && v.length > mx) return `Elegí como máximo ${mx}.`;
      return null;
    }
    case 'si_no':
      return typeof v === 'boolean' ? null : 'Elegí Sí o No.';
    case 'checklist': {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return 'Completá el checklist.';
      const permitidos = campo.config.permitir_na ? ['ok', 'no_ok', 'na'] : ['ok', 'no_ok'];
      const entradas = Object.entries(v as Record<string, unknown>);
      if (entradas.some(([k, x]) => !campo.config.items.some((i) => i.id === k) || !permitidos.includes(String(x)))) {
        return 'El checklist tiene un valor inválido.';
      }
      return null;
    }
    case 'tareas_hechas':
      return Array.isArray(v) && new Set(v).size === v.length && v.every((x) => campo.config.items.some((i) => i.id === x))
        ? null
        : 'Tildá las tareas de nuevo.';
    case 'archivo':
    case 'imagen': {
      if (!Array.isArray(v) || !v.every((a) => a && typeof a === 'object' && typeof (a as Adjunto).adjunto_id === 'string')) {
        return 'Adjunto inválido.';
      }
      return v.length > campo.config.max ? `Podés adjuntar hasta ${campo.config.max}.` : null;
    }
    case 'firma':
      return v && typeof v === 'object' && typeof (v as Adjunto).adjunto_id === 'string' ? null : 'Falta la firma.';
    case 'ubicacion': {
      const u = v as { lat?: unknown; lng?: unknown };
      return u && typeof u.lat === 'number' && typeof u.lng === 'number' && Math.abs(u.lat) <= 90 && Math.abs(u.lng) <= 180
        ? null
        : 'Ubicación inválida.';
    }
    case 'qr_equipo':
      return typeof v === 'string' && /^[0-9a-f]{32}$/.test(v) ? null : 'El código escaneado no es de un equipo.';
    case 'tareas':
      return problemaTareas(v, campo.config.max);
    case 'equipos_local':
      return problemaEquipos(v);
  }
}

/** Id de un registro (uuid en la base; el modo demo usa ids legibles). La base controla que exista. */
const RE_ID_REGISTRO = /^[A-Za-z0-9_-]{1,64}$/;
const RE_ID_ITEM = /^[a-z0-9_]{1,40}$/;
const esObjeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

function problemaTareas(v: unknown, max: number): string | null {
  if (!Array.isArray(v)) return 'Cargá las tareas de nuevo.';
  if (v.length > max) return `Podés cargar hasta ${max} tareas.`;
  const ids = new Set<string>();
  for (const t of v) {
    if (!esObjeto(t) || typeof t.id !== 'string' || !RE_ID_ITEM.test(t.id) || ids.has(t.id)) return 'Cargá las tareas de nuevo.';
    ids.add(t.id);
    const d = typeof t.descripcion === 'string' ? t.descripcion.trim() : '';
    if (d.length < 3) return 'Contá qué hay que hacer en cada tarea (al menos 3 letras).';
    if (d.length > LIMITES_FORMULARIO.textoTarea) return `Cada tarea puede tener hasta ${LIMITES_FORMULARIO.textoTarea} caracteres.`;
    if (t.especialidad_id !== null && (typeof t.especialidad_id !== 'string' || !RE_ID_REGISTRO.test(t.especialidad_id))) {
      return 'Hay una tarea con una especialidad inválida.';
    }
    if (!URGENCIAS_TAREA.includes(t.urgencia as UrgenciaTarea)) return 'Elegí la urgencia de cada tarea.';
  }
  return null;
}

function problemaEquipos(v: unknown): string | null {
  if (!Array.isArray(v)) return 'Elegí los equipos de nuevo.';
  if (v.length > LIMITES_FORMULARIO.equiposElegidos) return `Podés elegir hasta ${LIMITES_FORMULARIO.equiposElegidos} equipos.`;
  const ids = new Set<string>();
  for (const e of v) {
    if (!esObjeto(e) || typeof e.equipo_id !== 'string' || !RE_ID_REGISTRO.test(e.equipo_id)) return 'Elegí los equipos de nuevo.';
    if (ids.has(e.equipo_id)) return 'Hay un equipo elegido dos veces.';
    ids.add(e.equipo_id);
    if (typeof e.nombre !== 'string' || e.nombre.length > 120) return 'Elegí los equipos de nuevo.';
    if (e.detalle !== undefined && (typeof e.detalle !== 'string' || e.detalle.length > LIMITES_FORMULARIO.detalleEquipo)) {
      return `El detalle de cada equipo puede tener hasta ${LIMITES_FORMULARIO.detalleEquipo} caracteres.`;
    }
  }
  return null;
}

/** ¿El checklist está completo (todos los ítems respondidos)? */
const checklistIncompleto = (campo: Campo, v: unknown) =>
  campo.tipo === 'checklist' && campo.config.items.some((i) => !(v as Record<string, unknown> | null)?.[i.id]);

/** ¿Quedaron tareas sin tildar? (tipo "tareas_hechas", ADR 170) */
const tareasSinTildar = (campo: Campo, v: unknown) =>
  campo.tipo === 'tareas_hechas' && campo.config.items.some((i) => !(Array.isArray(v) && (v as unknown[]).includes(i.id)));

export interface ResultadoRespuesta {
  ok: boolean;
  /** Errores por id de campo (mensaje para mostrar debajo del campo). */
  errores: Record<string, string>;
  /** Valores limpios: sin campos ocultos ni campos desconocidos. */
  valores: Valores;
  /** Hay mediciones fuera de rango o ítems de checklist con falla (RF-FRM-10). */
  noConforme: boolean;
  /** ids de los campos no conformes. */
  camposNoConformes: string[];
}

/**
 * Valida una respuesta contra la versión del formulario.
 * - `borrador`: solo revisa los valores cargados (se puede guardar incompleto).
 * - `enviar`: además exige los obligatorios visibles, checklists completos y todas las tareas tildadas.
 */
export function validarRespuesta(def: DefinicionFormulario, entrada: Valores, modo: 'borrador' | 'enviar'): ResultadoRespuesta {
  const estado = evaluarCondiciones(def, entrada);
  const errores: Record<string, string> = {};
  const valores: Valores = {};
  const camposNoConformes: string[] = [];
  for (const c of todosLosCampos(def)) {
    const e = estado.get(c.id)!;
    if (!e.visible) continue; // los ocultos se descartan
    const v = entrada[c.id];
    if (!tieneValor(v)) {
      if (modo === 'enviar' && e.obligatorio) errores[c.id] = 'Este dato es obligatorio.';
      continue;
    }
    const problema = validarValor(c, v);
    if (problema) {
      errores[c.id] = problema;
      continue;
    }
    if (modo === 'enviar' && e.obligatorio && checklistIncompleto(c, v)) {
      errores[c.id] = 'Respondé todos los ítems del checklist.';
      continue;
    }
    if (modo === 'enviar' && e.obligatorio && tareasSinTildar(c, v)) {
      errores[c.id] = 'Faltan tareas por tildar.';
      continue;
    }
    valores[c.id] = v;
    if (esNoConforme(c, v)) camposNoConformes.push(c.id);
  }
  return {
    ok: Object.keys(errores).length === 0,
    errores,
    valores,
    noConforme: camposNoConformes.length > 0,
    camposNoConformes,
  };
}

// ---------------------------------------------------------------------------------------------
// Mostrar respuestas (panel, reportes y app usan el mismo texto)
// ---------------------------------------------------------------------------------------------

export const TEXTO_ITEM_CHECKLIST: Record<EstadoItemChecklist, string> = { ok: 'Bien', no_ok: 'Mal', na: 'No aplica' };

const numeroAr = (n: number, decimales?: number) =>
  n.toLocaleString('es-AR', decimales === undefined ? undefined : { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

/**
 * Valor de un campo en texto para leer (una línea por elemento: checklist y opción múltiple dan varias).
 * Devuelve [] si no hay valor.
 */
export function describirValor(campo: Campo, valor: unknown): string[] {
  if (!tieneValor(valor)) return [];
  const opcion = (id: unknown, opciones: Array<{ id: string; texto: string }>) => opciones.find((o) => o.id === id)?.texto ?? String(id);
  switch (campo.tipo) {
    case 'si_no':
      return [valor === true ? 'Sí' : 'No'];
    case 'numero':
      return typeof valor === 'number' ? [`${numeroAr(valor, campo.config.decimales)}${campo.config.unidad ? ` ${campo.config.unidad}` : ''}`] : [];
    case 'medicion':
      return typeof valor === 'number' ? [`${numeroAr(valor, campo.config.decimales)} ${campo.config.unidad}`] : [];
    case 'escala':
      return [`${String(valor)} de ${campo.config.max}`];
    case 'lista':
    case 'opcion_unica':
      return [opcion(valor, campo.config.opciones)];
    case 'opcion_multiple':
      return Array.isArray(valor) ? valor.map((v) => opcion(v, campo.config.opciones)) : [];
    case 'checklist': {
      const v = valor as Record<string, EstadoItemChecklist>;
      return campo.config.items.filter((i) => v[i.id]).map((i) => `${i.texto}: ${TEXTO_ITEM_CHECKLIST[v[i.id]!]}`);
    }
    case 'tareas_hechas':
      return campo.config.items.map((i, n) => `${n + 1}. ${i.texto}: ${Array.isArray(valor) && (valor as unknown[]).includes(i.id) ? 'Hecha' : 'Sin hacer'}`);
    case 'fecha':
      return typeof valor === 'string' ? [valorALatino(valor, 'fecha')] : [];
    case 'fecha_hora':
      return typeof valor === 'string'
        ? [/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor) ? valorALatino(valor, 'fecha_hora') : fechaHoraLatina(valor)]
        : [];
    case 'archivo':
    case 'imagen': {
      const lista = Array.isArray(valor) ? (valor as Adjunto[]) : [valor as Adjunto];
      return [`${lista.length} ${campo.tipo === 'imagen' ? (lista.length === 1 ? 'foto' : 'fotos') : lista.length === 1 ? 'archivo' : 'archivos'}`];
    }
    case 'firma':
      return ['Firmado'];
    case 'ubicacion': {
      const u = valor as { lat: number; lng: number; precision_m?: number };
      return [`${u.lat.toFixed(5)}, ${u.lng.toFixed(5)}${u.precision_m ? ` (±${Math.round(u.precision_m)} m)` : ''}`];
    }
    case 'tareas':
      return (valor as TareaRelevada[]).map((t) => `${t.descripcion.trim()} · Urgencia ${TEXTO_URGENCIA_TAREA[t.urgencia] ?? t.urgencia}`);
    case 'equipos_local':
      return (valor as EquipoRelevado[]).map((e) => (e.detalle?.trim() ? `${e.nombre}: ${e.detalle.trim()}` : e.nombre));
    default:
      return [String(valor)];
  }
}

// ---------------------------------------------------------------------------------------------
// Ayudas para el constructor
// ---------------------------------------------------------------------------------------------

/** Identificador corto y aleatorio para secciones, campos y opciones. */
export function nuevoId(prefijo: 's' | 'c' | 'o' | 't'): string {
  const letras = 'abcdefghijkmnpqrstuvwxyz23456789';
  let r = '';
  const azar = globalThis.crypto?.getRandomValues?.(new Uint32Array(8)) ?? Array.from({ length: 8 }, () => Math.random() * 2 ** 32);
  for (const n of azar) r += letras[n % letras.length];
  return `${prefijo}_${r}`;
}

/** Configuración inicial razonable al agregar un campo de cada tipo. */
export function configInicial(tipo: TipoCampo): Campo['config'] {
  const op = (t: string) => ({ id: nuevoId('o'), texto: t });
  switch (tipo) {
    case 'lista':
    case 'opcion_unica':
      return { opciones: [op('Opción 1'), op('Opción 2')] };
    case 'opcion_multiple':
      return { opciones: [op('Opción 1'), op('Opción 2')] };
    case 'checklist':
      return { items: [op('Ítem 1'), op('Ítem 2')], permitir_na: true };
    case 'tareas_hechas':
      return { items: [op('Tarea 1'), op('Tarea 2')] };
    case 'medicion':
      return { unidad: '°C', decimales: 1 };
    case 'archivo':
      return { extensiones: ['pdf', 'xlsx', 'docx'], max_mb: 20, max: 3 };
    default:
      return esquemaConfig[tipo].parse({}) as Campo['config'];
  }
}

export function nuevoCampo(tipo: TipoCampo, etiqueta = ''): Campo {
  return { id: nuevoId('c'), tipo, etiqueta, obligatorio: false, config: configInicial(tipo) } as Campo;
}

export function definicionInicial(): DefinicionFormulario {
  return { version_esquema: 1, secciones: [{ id: nuevoId('s'), titulo: 'Sección 1', campos: [] }] };
}

/** Copia un campo con identificadores nuevos (también en sus opciones). */
export function duplicarCampo(c: Campo): Campo {
  const copia = structuredClone(c) as Campo;
  copia.id = nuevoId('c');
  copia.etiqueta = `${c.etiqueta} (copia)`.slice(0, LIMITES_FORMULARIO.etiqueta);
  if ('opciones' in copia.config) copia.config.opciones = copia.config.opciones.map((o) => ({ ...o, id: nuevoId('o') }));
  if ('items' in copia.config) copia.config.items = copia.config.items.map((o) => ({ ...o, id: nuevoId('o') }));
  delete copia.condicion; // la condición original puede no tener sentido en la copia
  return copia;
}

type OpcionTexto = { id: string; texto: string };

const opcionesDe = (c: Campo): OpcionTexto[] | null =>
  'opciones' in c.config ? c.config.opciones : 'items' in c.config ? c.config.items : null;

/**
 * Cambia el tipo de una pregunta sin perder lo escrito (ADR 175): conserva el texto, la ayuda, Obligatoria, la condición y,
 * entre tipos parecidos, las opciones y la unidad. `recordadas`: opciones que tenía antes de pasar por un tipo sin opciones.
 * Las condiciones de otras preguntas que dejan de tener sentido con el tipo nuevo se quitan.
 */
export function cambiarTipoCampo(d: DefinicionFormulario, id: string, tipo: TipoCampo, recordadas?: OpcionTexto[]): DefinicionFormulario {
  const actual = todosLosCampos(d).find((c) => c.id === id);
  if (!actual || actual.tipo === tipo) return d;
  const config = configInicial(tipo) as Record<string, unknown>;
  const opciones = opcionesDe(actual) ?? recordadas;
  if (opciones?.length) {
    if ('opciones' in config) config.opciones = opciones.slice(0, LIMITES_FORMULARIO.opciones);
    if ('items' in config) config.items = opciones.slice(0, LIMITES_FORMULARIO.itemsChecklist);
  }
  if ((actual.tipo === 'numero' && tipo === 'medicion') || (actual.tipo === 'medicion' && tipo === 'numero')) {
    if (actual.config.unidad) config.unidad = actual.config.unidad;
    config.decimales = actual.config.decimales;
  }
  const nuevo = { ...actual, tipo, config } as Campo;
  return {
    ...d,
    secciones: d.secciones.map((s) => ({
      ...s,
      campos: s.campos.map((c) => {
        if (c.id === id) return nuevo;
        if (c.condicion?.campo !== id || !problemaCondicion(c.condicion, nuevo)) return c;
        const { condicion: _c, ...resto } = c;
        return resto as Campo;
      }),
    })),
  };
}

/** Lo que se guarda en el borrador cuando todavía no se escribió el texto. Al abrirlo vuelve a quedar vacío. */
export const SIN_TITULO = { pregunta: 'Pregunta sin título', seccion: 'Sección sin título' } as const;

const NOMBRE_OPCION_VACIA = (tipo: TipoCampo) => (tipo === 'checklist' ? 'Ítem' : tipo === 'tareas_hechas' ? 'Tarea' : 'Opción');

/** Texto para una opción que quedó vacía: "Opción 3", o el número siguiente que no esté usado. */
export function textoOpcionVacia(tipo: TipoCampo, lista: OpcionTexto[], i: number): string {
  const usados = new Set(lista.map((o) => o.texto.trim().toLowerCase()));
  let n = i + 1;
  while (usados.has(`${NOMBRE_OPCION_VACIA(tipo)} ${n}`.toLowerCase())) n += 1;
  return `${NOMBRE_OPCION_VACIA(tipo)} ${n}`;
}

/** Completa lo que falta escribir para poder guardar el borrador solo, a medio armar (ADR 175). */
export function completarBorrador(d: DefinicionFormulario): DefinicionFormulario {
  const completar = (tipo: TipoCampo, lista: OpcionTexto[]) => {
    const copia = lista.map((o) => ({ ...o }));
    copia.forEach((o, i) => {
      if (!o.texto.trim()) o.texto = textoOpcionVacia(tipo, copia, i);
    });
    return copia;
  };
  return {
    ...d,
    secciones: d.secciones.map((s) => ({
      ...s,
      titulo: s.titulo.trim() || SIN_TITULO.seccion,
      campos: s.campos.map((c) => {
        const config: Record<string, unknown> = { ...c.config };
        if ('opciones' in c.config) config.opciones = completar(c.tipo, c.config.opciones);
        if ('items' in c.config) config.items = completar(c.tipo, c.config.items);
        return { ...c, etiqueta: c.etiqueta.trim() || SIN_TITULO.pregunta, config } as Campo;
      }),
    })),
  };
}

/** Borrador para seguir editando (o para publicar): lo que se guardó sin escribir vuelve a estar vacío. */
export function abrirBorrador(d: DefinicionFormulario): DefinicionFormulario {
  return {
    ...d,
    secciones: d.secciones.map((s) => ({
      ...s,
      titulo: s.titulo === SIN_TITULO.seccion ? '' : s.titulo,
      campos: s.campos.map((c) => (c.etiqueta === SIN_TITULO.pregunta ? { ...c, etiqueta: '' } : c)),
    })),
  };
}
