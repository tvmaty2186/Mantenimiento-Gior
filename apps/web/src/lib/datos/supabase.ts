import 'server-only';
import { unirRepetidos } from '../avisos-lista';
import { createHash } from 'node:crypto';
import {
  AVISOS_PARA_SABER,
  CONFIG_DESPACHO_INICIAL,
  CONFIG_SEGUIMIENTO_INICIAL,
  type Atencion,
  esCodigoPermiso,
  normalizarCodigoQr,
  TIPOS_ARCHIVO,
  TAMANO_MAXIMO_VIDEO,
  detectarTipoVideo,
  esVideo,
  rutaVideoValida,
  todosLosCampos,
  type Alcance,
  type CodigoPermiso,
  type DefinicionFormulario,
  type Valores,
} from '@gior/shared';
import type { ReporteLocal } from '@gior/shared';
import { leerCuadrillas, leerDias, leerEnVivo, leerEstadoVehiculos, leerHistorialVehiculo, leerInforme, type ReglaVehiculo } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { clienteServidor, configSupabase } from '../supabase/servidor';
import { MARCA_INICIAL } from './marca';
import { marcasDeLocales } from './marcas';
import { ACTOR_BORRADAS, ACTOR_SISTEMA, SIN_MAIL } from './tipos';
import { todas } from './paginas';
import { resumenItems } from './solicitudes';
import { ordenMovimiento, ordenarACargo, reponerEl } from './herramientas';
import { sumarRepuestos } from './repuestos';
import { inicioDia, sumarDias } from '../fechas';
import {
  camposCambiados,
  codigoNumero,
  idsParaDescribir,
  POR_PAGINA_HISTORIAL,
  resumenCambios,
  tituloRegistro,
  TABLAS_OCULTAS,
  type ContextoRegistro,
} from '../historial';
import type {
  AuditoriaResumen,
  CambioResumen,
  RespuestaAuditoriaResumen,
  ACargoTecnico,
  EstadoHerramienta,
  HerramientaResumen,
  DatosSitio,
  EstadoSolicitud,
  Entrega,
  EntregaDeSolicitud,
  EntregaResumen,
  Sitio,
  DatosPlan,
  Plan,
  DatosDocumento,
  Documento,
  Conformidad,
  Articulo,
  DatosArticulo,
  DatosDeposito,
  Deposito,
  FormularioOrden,
  EstadoRespuesta,
  Area,
  TipoEquipo,
  TeniaVehiculo,
  CodigoError,
  DatosEquipo,
  DatosLocal,
  Equipo,
  EstadoEquipo,
  EstadoFormulario,
  UsoFormulario,
  EstadoOrden,
  Formulario,
  Orden,
  PrioridadOrden,
  EstadoUbicacion,
  Local,
  Repositorio,
  Resultado,
  DatosMarca,
  RolConPermisos,
  TipoTurno,
  Turno,
  EstadoTicket,
  MensajeTicket,
  PropuestaIa,
  Ticket,
  CasoError,
  CredencialVerificada,
  GrupoError,
} from './tipos';

interface ErrorPostgres {
  code?: string;
  message: string;
  hint?: string | null;
}

/** Los errores de reglas propias vienen en español; los de Postgres (en inglés) no se muestran. */
const esMensajePropio = (m: string) => /[áéíóúñ¿]|^(No |El |La |Un |Una |Los |Las |Sin |Solo |Ese |Esa )/.test(m);

/** Traduce los errores de la base a mensajes para la persona (los de reglas ya vienen en español). */
function traducir(error: ErrorPostgres): { ok: false; codigo: CodigoError; mensaje: string } {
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
function nombreCompleto(u: { nombre?: string | null; apellido?: string | null } | null | undefined): string | null {
  if (!u) return null;
  return `${u.nombre ?? ''} ${u.apellido ?? ''}`.trim();
}

/** Error de la Edge Function "invitar": el cuerpo trae { error, codigo } en español. */
async function errorDeFuncion(error: unknown): Promise<{ ok: false; codigo: CodigoError; mensaje: string }> {
  const contexto = (error as { context?: Response }).context;
  try {
    const cuerpo = contexto ? await contexto.json() : null;
    if (cuerpo?.error) {
      const codigo: CodigoError = cuerpo.codigo === '42501' ? 'sin_permiso' : cuerpo.codigo === 'mail' ? 'error' : 'validacion';
      const mensaje = cuerpo.codigo === '23505' ? 'Esa persona ya es parte de la empresa.' : String(cuerpo.error);
      return { ok: false, codigo, mensaje };
    }
  } catch {
    // sin cuerpo legible
  }
  console.error('Error en la función invitar', error);
  return { ok: false, codigo: 'error', mensaje: 'No se pudo completar la invitación. Probá de nuevo en unos minutos.' };
}

const COLUMNAS_LOCAL =
  'id, nombre, codigo, direccion, telefono, horario, lat, lng, radio_m, activo, ubicacion_estado, ubicacion_origen, version, imagen_ruta, marca, localidad, razon_social, cuit';
const COLUMNAS_EQUIPO =
  'id, local_id, area_gestion_id, codigo, codigo_qr, nombre, tipo, marca, modelo, nro_serie, fecha_instalacion, ' +
  'garantia_hasta, ubicacion_interna, estado, notas, activo, version, locales (nombre), areas_gestion (nombre)';

const SIN_PERMISO_IMAGEN = { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esta imagen.' } as const;

/** URL pública de una imagen del bucket 'marca' (ADR 039 y 040). */
function urlMarca(ruta: string | null | undefined): string | null {
  return ruta ? `${configSupabase().url}/storage/v1/object/public/marca/${ruta}` : null;
}

/** Logos de las marcas de locales (ADR 113): nombre en minúsculas → ruta en el bucket 'marca'. */
async function logosMarcas(sb: Awaited<ReturnType<typeof clienteServidor>>, empresaId: string): Promise<Map<string, string>> {
  const { data } = await sb.from('marcas_locales').select('nombre, logo_ruta').eq('empresa_id', empresaId).not('logo_ruta', 'is', null);
  return new Map((data ?? []).map((m: { nombre: string; logo_ruta: string }) => [m.nombre.toLowerCase(), m.logo_ruta]));
}

/** Sube el logo de una marca (crea la fila de la marca si todavía no estaba) o lo quita (ADR 113). */
async function guardarLogoMarcaLocal(
  sb: Awaited<ReturnType<typeof clienteServidor>>, empresaId: string, marca: string, imagen: DatosMarca['logo'],
): Promise<Resultado<null>> {
  const nombre = marca.trim().replace(/\s+/g, ' ');
  if (!nombre) return { ok: false, codigo: 'validacion', mensaje: 'Elegí una marca.' };
  const { data: filas, error: e1 } = await sb.from('marcas_locales').select('id, nombre, version').eq('empresa_id', empresaId);
  if (e1) return traducir(e1);
  let fila = (filas ?? []).find((m: { nombre: string }) => m.nombre.toLowerCase() === nombre.toLowerCase()) as
    | { id: string; version: number } | undefined;
  if (!fila) {
    if (!imagen) return { ok: true, datos: null };
    const { data, error } = await sb.from('marcas_locales').insert({ empresa_id: empresaId, nombre }).select('id, version').single();
    if (error) return traducir(error);
    fila = data as { id: string; version: number };
  }
  let ruta: string | null = null;
  if (imagen) {
    ruta = `marca_local/${fila.id}/${crypto.randomUUID()}.${TIPOS_ARCHIVO[imagen.tipoMime]}`;
    const { error } = await sb.storage.from('marca').upload(ruta, imagen.bytes, { contentType: imagen.tipoMime, upsert: false });
    if (error) return { ok: false, codigo: 'sin_permiso', mensaje: 'No se pudo subir la imagen. Revisá tu permiso y volvé a intentar.' };
  }
  const { data, error } = await sb.from('marcas_locales').update({ logo_ruta: ruta, version: fila.version }).eq('id', fila.id).select('id');
  if (error) return traducir(error);
  if (!data || data.length === 0) return SIN_PERMISO_IMAGEN;
  return { ok: true, datos: null };
}

/* eslint-disable @typescript-eslint/no-explicit-any -- filas sin tipos generados todavía (se generan con la cuenta). */
const aLocal = (f: any, cantidadEquipos = 0, logos?: Map<string, string>): Local => ({
  id: f.id,
  logoMarcaUrl: f.marca ? urlMarca(logos?.get(String(f.marca).toLowerCase())) : null,
  imagenUrl: urlMarca(f.imagen_ruta),
  nombre: f.nombre,
  codigo: f.codigo,
  direccion: f.direccion,
  telefono: f.telefono,
  horario: f.horario,
  lat: f.lat === null ? null : Number(f.lat),
  lng: f.lng === null ? null : Number(f.lng),
  radioM: f.radio_m,
  activo: f.activo,
  marca: f.marca ?? null,
  localidad: f.localidad ?? null,
  razonSocial: f.razon_social ?? null,
  cuit: f.cuit ?? null,
  ubicacionEstado: f.ubicacion_estado as EstadoUbicacion,
  ubicacionOrigen: f.ubicacion_origen,
  version: f.version,
  cantidadEquipos,
});

const aEquipo = (f: any): Equipo => ({
  id: f.id,
  localId: f.local_id,
  areaId: f.area_gestion_id,
  codigo: f.codigo,
  codigoQr: f.codigo_qr,
  nombre: f.nombre,
  tipo: f.tipo,
  marca: f.marca,
  modelo: f.modelo,
  nroSerie: f.nro_serie,
  fechaInstalacion: f.fecha_instalacion,
  garantiaHasta: f.garantia_hasta,
  ubicacionInterna: f.ubicacion_interna,
  estado: f.estado as EstadoEquipo,
  notas: f.notas,
  activo: f.activo,
  version: f.version,
  localNombre: f.locales?.nombre ?? '',
  areaNombre: f.areas_gestion?.nombre ?? null,
});
const aFormulario = (f: any): Formulario => ({
  id: f.id,
  nombre: f.nombre,
  descripcion: f.descripcion,
  areaId: f.area_gestion_id,
  areaNombre: f.areas_gestion?.nombre ?? null,
  uso: (f.uso ?? 'general') as UsoFormulario,
  tiposEquipo: (f.tipos_equipo ?? []) as string[],
  estado: f.estado as EstadoFormulario,
  versionPublicada: f.version_publicada,
  cambiosSinPublicar: f.cambios_sin_publicar,
  cantidadCampos: todosLosCampos(f.borrador as DefinicionFormulario).length,
  actualizadoEn: f.actualizado_en,
  version: f.version,
  borrador: f.borrador as DefinicionFormulario,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

const COLUMNAS_ORDEN =
  'id, numero, tipo, local_id, area_gestion_id, prioridad, atencion, titulo, descripcion, estado, programada_para, vence_en, ' +
  'iniciada_en, finalizada_en, validada_en, creado_en, version, plan_id, locales (nombre), areas_gestion (nombre), ' +
  'ot_tecnicos (usuario_id, principal), ot_proveedores (nombre, quitado_en), origen';
const COLUMNAS_ARTICULO = 'id, codigo, nombre, categoria, unidad, marca, descripcion, stock_minimo, reposicion_dias, activo, version, foto_archivo_id';

function aArticulo(f: any, total: number): Articulo {
  return {
    id: f.id,
    codigo: f.codigo,
    nombre: f.nombre,
    categoria: f.categoria,
    unidad: f.unidad,
    marca: f.marca,
    descripcion: f.descripcion,
    stockMinimo: Number(f.stock_minimo),
    reposicionDias: f.reposicion_dias ?? null,
    activo: f.activo,
    stockTotal: total,
    fotoId: f.foto_archivo_id ?? null,
    version: f.version,
  };
}

const filaArticulo = (d: DatosArticulo) => ({
  codigo: d.codigo,
  nombre: d.nombre,
  categoria: d.categoria,
  unidad: d.unidad,
  marca: d.marca,
  descripcion: d.descripcion,
  stock_minimo: d.stockMinimo,
  reposicion_dias: d.reposicionDias,
  activo: d.activo,
});

function aDeposito(f: any): Deposito {
  return {
    id: f.id,
    nombre: f.nombre,
    tipo: f.tipo,
    tecnicoId: f.tecnico_id,
    tecnicoNombre: nombreCompleto(f.usuarios),
    sitioId: f.sitio_id ?? null,
    sitioNombre: f.sitios?.nombre ?? null,
    activo: f.activo,
    version: f.version,
  };
}

const filaDeposito = (d: DatosDeposito) => ({
  nombre: d.nombre,
  tipo: d.tipo,
  tecnico_id: d.tecnicoId,
  sitio_id: d.tipo === 'movil_tecnico' ? null : d.sitioId,
  activo: d.activo,
});

/** Totales por artículo a partir de la vista stock_saldos. */
async function totalesStock(sb: Awaited<ReturnType<typeof clienteServidor>>, empresaId: string) {
  const data = await todas((a, b) =>
    sb.from('stock_saldos').select('articulo_id, deposito_id, cantidad').eq('empresa_id', empresaId).order('articulo_id').order('deposito_id').range(a, b),
  );
  const t = new Map<string, number>();
  for (const f of data) t.set(f.articulo_id, Math.round(((t.get(f.articulo_id) ?? 0) + Number(f.cantidad)) * 100) / 100);
  return t;
}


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

const COLUMNAS_SOLICITUD =
  'id, numero, categoria, solicitante_id, para_usuario_id, local_id, urgente, estado, creado_en, locales (nombre), ' +
  'tipo_id, area_id, tipos_solicitud (nombre), areas_solicitud (nombre), ' +
  'solicitud_items (id, orden, articulo_id, descripcion, observaciones, unidad, cantidad, talle)';

function itemsSolicitud(f: any, reservas: Map<string, number> = new Map(), entregas: EntregaDeSolicitud[] = []) {
  const suma = (itemId: string, estado: EntregaDeSolicitud['estado']) =>
    entregas.filter((e) => e.estado === estado).reduce((t, e) => t + (e.items.find((x) => x.itemId === itemId)?.cantidad ?? 0), 0);
  return [...(f.solicitud_items ?? [])]
    .sort((a: any, b: any) => a.orden - b.orden)
    .map((i: any) => ({
      id: i.id, articuloId: i.articulo_id, descripcion: i.descripcion, observaciones: i.observaciones ?? null, unidad: i.unidad,
      cantidad: Number(i.cantidad), talle: i.talle,
      reservada: reservas.get(i.id) ?? 0, entregada: suma(i.id, 'entregada'), enCamino: suma(i.id, 'pendiente'),
    }));
}

/** Filas de public.entregas_de_solicitud agrupadas por entrega (ADR 129). */
function aEntregasDeSolicitud(filas: any[]): EntregaDeSolicitud[] {
  const m = new Map<string, EntregaDeSolicitud>();
  for (const f of filas) {
    const e: EntregaDeSolicitud = m.get(f.entrega_id) ?? { id: f.entrega_id, numero: Number(f.numero), modo: f.modo, estado: f.estado, esperaFirma: f.espera_firma === true, creadoEn: f.creado_en, items: [] };
    e.items.push({ itemId: f.item_id, cantidad: Number(f.cantidad) });
    m.set(f.entrega_id, e);
  }
  return [...m.values()];
}

function aSolicitudResumen(f: any, n: Map<string, string>) {
  return {
    id: f.id, numero: Number(f.numero), categoria: f.categoria,
    tipoId: f.tipo_id ?? null, tipoNombre: f.tipos_solicitud?.nombre ?? null,
    areaId: f.area_id ?? null, areaNombre: f.areas_solicitud?.nombre ?? null,
    solicitanteId: f.solicitante_id, solicitanteNombre: n.get(f.solicitante_id) ?? '',
    paraId: f.para_usuario_id, paraNombre: n.get(f.para_usuario_id) ?? '',
    localId: f.local_id, localNombre: f.locales?.nombre ?? null,
    urgente: f.urgente, estado: f.estado, resumen: resumenItems(itemsSolicitud(f)), creadoEn: f.creado_en,
  };
}

const COLUMNAS_ENTREGA =
  'id, numero, tecnico_id, modo, sitio_id, nota, estado, avisado_cerca_en, entregada_en, motivo_cancelacion, dada_en, creado_en, creado_por, version, ' +
  'sitios (nombre), entregas_programadas_items (orden, articulo_id, descripcion, observaciones, categoria, cantidad, articulos (nombre, codigo, unidad, categoria))';
function aEntrega(f: any, n: Map<string, string>): Entrega & EntregaResumen {
  const items = [...(f.entregas_programadas_items ?? [])]
    .sort((a: any, b: any) => a.orden - b.orden)
    .map((i: any) => ({
      articuloId: i.articulo_id,
      descripcion: i.descripcion,
      observaciones: i.observaciones ?? null,
      categoria: i.articulos?.categoria ?? i.categoria,
      cantidad: Number(i.cantidad),
      nombre: i.articulos?.nombre ?? i.descripcion ?? '',
      codigo: i.articulos?.codigo ?? null,
      unidad: i.articulos?.unidad ?? 'u',
    }));
  return {
    id: f.id,
    numero: Number(f.numero),
    tecnicoId: f.tecnico_id,
    tecnicoNombre: n.get(f.tecnico_id) ?? '',
    modo: f.modo ?? 'retiro',
    sitioId: f.sitio_id,
    sitioNombre: f.sitios?.nombre ?? '',
    estado: f.estado,
    esperaFirma: f.estado === 'pendiente' && (f.modo === 'en_mano' || !!f.dada_en),
    cantidadItems: items.length,
    avisadoCercaEn: f.avisado_cerca_en,
    creadoEn: f.creado_en,
    creadoPorNombre: n.get(f.creado_por) ?? '',
    nota: f.nota,
    items,
    entregadaEn: f.entregada_en,
    motivoCancelacion: f.motivo_cancelacion,
    recepcion: null,
    version: f.version,
  };
}

const COLUMNAS_CONFORMIDAD =
  'id, firmante_usuario_id, nombre_firmante, cargo, conforme, calificacion, comentario, firma, firma_escrita, estado_ot, ' +
  'hora_servidor, hash_contenido, registrado:usuarios!conformidades_registrado_por_fkey (nombre, apellido)';

function aConformidad(f: any): Conformidad {
  return {
    id: f.id,
    firmanteUsuarioId: f.firmante_usuario_id,
    nombre: f.nombre_firmante,
    cargo: f.cargo,
    conforme: f.conforme,
    calificacion: f.calificacion,
    comentario: f.comentario,
    firma: f.firma,
    firmaEscrita: f.firma_escrita,
    estadoOt: f.estado_ot,
    horaServidor: f.hora_servidor,
    hash: f.hash_contenido,
    registradoPorNombre: nombreCompleto(f.registrado) ?? '',
  };
}

const COLUMNAS_DOCUMENTO =
  'id, nombre, categoria, local_id, equipo_id, vehiculo_id, numero, emitido_en, vence_en, aviso_dias, enlace, notas, activo, ' +
  'actualizado_en, version, locales (nombre), equipos (nombre), vehiculos (nombre)';

function aDocumento(f: any): Documento {
  return {
    id: f.id,
    nombre: f.nombre,
    categoria: f.categoria,
    localId: f.local_id,
    localNombre: f.locales?.nombre ?? null,
    equipoId: f.equipo_id,
    equipoNombre: f.equipos?.nombre ?? null,
    vehiculoId: f.vehiculo_id,
    vehiculoNombre: f.vehiculos?.nombre ?? null,
    numero: f.numero,
    emitidoEn: f.emitido_en,
    venceEn: f.vence_en,
    avisoDias: f.aviso_dias,
    enlace: f.enlace,
    notas: f.notas,
    activo: f.activo,
    actualizadoEn: f.actualizado_en,
    version: f.version,
  };
}

const filaDocumento = (d: DatosDocumento) => ({
  nombre: d.nombre,
  categoria: d.categoria,
  local_id: d.localId,
  equipo_id: d.equipoId,
  vehiculo_id: d.vehiculoId,
  numero: d.numero,
  emitido_en: d.emitidoEn,
  vence_en: d.venceEn,
  aviso_dias: d.avisoDias,
  enlace: d.enlace,
  notas: d.notas,
  activo: d.activo,
});

const COLUMNAS_PLAN =
  'id, titulo, descripcion, local_id, equipo_id, area_gestion_id, formulario_id, prioridad, frecuencia, cada, fecha_inicio, hora, ' +
  'anticipacion_dias, tolerancia_dias, desde_realizada, activo, generadas, proxima_fecha, version, locales (nombre), equipos (nombre), ' +
  'areas_gestion (nombre), formularios (nombre), tecnico_id, usuarios (nombre, apellido)';

function aPlan(f: any): Plan {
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

const filaPlan = (d: DatosPlan) => ({
  titulo: d.titulo,
  descripcion: d.descripcion,
  local_id: d.localId,
  equipo_id: d.equipoId,
  area_gestion_id: d.areaId,
  formulario_id: d.formularioId,
  tecnico_id: d.tecnicoId ?? null,
  prioridad: d.prioridad,
  frecuencia: d.frecuencia,
  cada: d.cada,
  fecha_inicio: d.fechaInicio,
  hora: d.hora,
  anticipacion_dias: d.anticipacionDias,
  tolerancia_dias: d.toleranciaDias,
  desde_realizada: d.desdeRealizada,
  activo: d.activo,
});

/** Estados de una OT que todavía no terminó (para las atrasadas y las sin fecha del almanaque, ADR 127). */
const ESTADOS_ABIERTOS_AGENDA = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];

const COLUMNAS_ORDEN_DETALLE =
  COLUMNAS_ORDEN + ', ticket_id, creado_por, asignacion_automatica, ot_equipos (equipos (id, codigo, nombre)), ot_formularios (formulario_id, formularios (nombre), formulario_versiones (numero))';

/* eslint-disable @typescript-eslint/no-explicit-any -- filas sin tipos generados todavía. */
function aOrden(f: any, nombres: Map<string, string>): Orden {
  const asignados = ((f.ot_tecnicos ?? []) as Array<{ usuario_id: string; principal: boolean }>)
    .map((t) => ({ id: t.usuario_id, principal: t.principal, nombre: nombres.get(t.usuario_id) ?? '' }))
    .sort((a, b) => Number(b.principal) - Number(a.principal));
  return {
    id: f.id,
    numero: Number(f.numero),
    tipo: f.tipo,
    localId: f.local_id,
    localNombre: f.locales?.nombre ?? '',
    areaId: f.area_gestion_id,
    areaNombre: f.areas_gestion?.nombre ?? null,
    prioridad: f.prioridad as PrioridadOrden,
    atencion: (f.atencion ?? 'programada') as Atencion,
    titulo: f.titulo,
    descripcion: f.descripcion,
    estado: f.estado as EstadoOrden,
    programadaPara: f.programada_para,
    venceEn: f.vence_en,
    iniciadaEn: f.iniciada_en,
    finalizadaEn: f.finalizada_en,
    validadaEn: f.validada_en,
    creadoEn: f.creado_en,
    version: f.version,
    asignados,
    tecnicos: asignados.map((a) => a.nombre),
    tecnicoIds: asignados.map((a) => a.id),
    proveedor: ((f.ot_proveedores ?? []) as Array<{ nombre: string; quitado_en: string | null }>).find((p) => !p.quitado_en)?.nombre ?? null,
    ticketId: f.ticket_id ?? null,
    ...(f.origen !== undefined ? { origen: f.origen as string, creadoPor: (f.creado_por ?? null) as string | null } : {}),
    planId: f.plan_id ?? null,
    asignacionAutomatica: f.asignacion_automatica
      ? {
          usuarioId: f.asignacion_automatica.usuario_id,
          cobertura: f.asignacion_automatica.cobertura,
          turno: f.asignacion_automatica.turno ?? null,
          distanciaM: f.asignacion_automatica.distancia_m ?? null,
          carga: Number(f.asignacion_automatica.carga ?? 0),
          en: f.asignacion_automatica.en,
        }
      : null,
    equipos: (f.ot_equipos ?? []).map((e: any) => e.equipos).filter(Boolean),
    formularios: (f.ot_formularios ?? []).map((x: any) => ({
      id: x.formulario_id,
      nombre: x.formularios?.nombre ?? '',
      version: x.formulario_versiones?.numero ?? 0,
    })),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/* eslint-disable @typescript-eslint/no-explicit-any -- filas sin tipos generados todavía. */
const COLUMNAS_HERRAMIENTA =
  'id, codigo, nombre, marca, nro_serie, modalidad, plazo_dias, estado, foto_archivo_id, deposito_id, depositos!herramientas_deposito_id_fkey (nombre), ' +
  'asignaciones_herramienta (id, tecnico_id, modalidad, motivo, entregada_en, confirmada_en, devolucion_prevista_en, version)';

function aHerramientaResumen(f: any, n: Map<string, string>): HerramientaResumen {
  const a = (f.asignaciones_herramienta ?? [])[0];
  return {
    id: f.id, codigo: f.codigo, nombre: f.nombre, marca: f.marca, nroSerie: f.nro_serie, modalidad: f.modalidad, plazoDias: f.plazo_dias,
    estado: f.estado,
    depositoId: f.deposito_id ?? null,
    depositoNombre: f.depositos?.nombre ?? null,
    fotoId: f.foto_archivo_id ?? null,
    tenencia: a
      ? {
          asignacionId: a.id, tecnicoId: a.tecnico_id, tecnicoNombre: n.get(a.tecnico_id) ?? '', modalidad: a.modalidad, motivo: a.motivo,
          desde: a.entregada_en, vence: a.devolucion_prevista_en, confirmada: !!a.confirmada_en, version: a.version,
        }
      : null,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Nombres de personas de la empresa (la tabla de usuarios solo la ve quien tiene usuarios.ver). */
async function nombres(empresaId: string, ids: Array<string | null | undefined>): Promise<Map<string, string>> {
  const unicos = [...new Set(ids.filter((x): x is string => !!x))];
  if (unicos.length === 0) return new Map();
  const sb = await clienteServidor();
  const { data } = await sb.rpc('nombres_usuarios', { p_empresa: empresaId, p_ids: unicos });
  return new Map(((data ?? []) as Array<{ id: string; nombre: string }>).map((u) => [u.id, u.nombre]));
}

interface FilaAuditoria {
  id: string;
  creado_en: string;
  accion: 'INSERT' | 'UPDATE' | 'DELETE';
  tabla: string;
  registro_id: string | null;
  actor_id: string | null;
  actor_tipo: string;
  datos_antes: Record<string, unknown> | null;
  datos_despues: Record<string, unknown> | null;
}

function aCambio(x: FilaAuditoria, n: Map<string, string>, codigos: Map<string, string>): CambioResumen {
  const campos = camposCambiados(x.accion, x.datos_antes, x.datos_despues);
  const c: ContextoRegistro = { tabla: x.tabla, nombres: n, codigos };
  return {
    id: x.id, creadoEn: x.creado_en, accion: x.accion, tabla: x.tabla, registroId: x.registro_id, actorId: x.actor_id,
    actorNombre: x.actor_id ? n.get(x.actor_id) ?? null : null, actorTipo: x.actor_tipo,
    titulo: tituloRegistro(x.datos_antes, x.datos_despues, c), campos,
    resumen: resumenCambios(x.accion, x.datos_antes, x.datos_despues, campos),
  };
}

/** Nombres de personas y códigos (OT-000012) para describir filas del historial que no tienen nombre propio. */
async function contextoHistorial(empresaId: string, filas: FilaAuditoria[]) {
  const sb = await clienteServidor();
  const { personas, referencias } = idsParaDescribir(filas.map((x) => ({ antes: x.datos_antes, despues: x.datos_despues })));
  const n = await nombres(empresaId, [...filas.map((x) => x.actor_id), ...personas]);
  const codigos = new Map<string, string>();
  const prefijos: Record<string, string> = { ordenes_trabajo: 'OT', tickets: 'TK', solicitudes: 'SOL', entregas: 'ENT' };
  for (const [tabla, ids] of referencias) {
    const lista = [...ids];
    for (let i = 0; i < lista.length; i += 150) {
      const { data } = await sb.from(tabla).select('id, numero').eq('empresa_id', empresaId).in('id', lista.slice(i, i + 150));
      for (const r of (data ?? []) as Array<{ id: string; numero: number }>) codigos.set(r.id, codigoNumero(prefijos[tabla]!, r.numero));
    }
  }
  return { n, codigos };
}

/* eslint-disable @typescript-eslint/no-explicit-any -- filas sin tipos generados todavía. */
const COLUMNAS_RESPUESTA =
  'id, auditoria_id, tecnico_id, tipo, estado, enviada_en, auditorias_herramienta (mensaje, vence_en), auditoria_items (id, revision)';

function aAuditoria(a: any, n: Map<string, string>): AuditoriaResumen {
  const r = (a.auditoria_respuestas ?? []) as Array<{ estado: string }>;
  return {
    id: a.id, tipo: a.tipo, mensaje: a.mensaje, origen: a.origen, venceEn: a.vence_en, creadoEn: a.creado_en,
    creadoPorNombre: a.creado_por ? n.get(a.creado_por) ?? null : null, total: r.length,
    enviadas: r.filter((x) => x.estado !== 'pendiente').length, revisadas: r.filter((x) => x.estado === 'revisada').length,
  };
}

function aRespuestaResumen(r: any, n: Map<string, string>): RespuestaAuditoriaResumen {
  const items = (r.auditoria_items ?? []) as Array<{ revision: string | null }>;
  return {
    id: r.id, auditoriaId: r.auditoria_id, tipo: r.tipo, mensaje: r.auditorias_herramienta?.mensaje ?? null,
    tecnicoId: r.tecnico_id, tecnicoNombre: n.get(r.tecnico_id) ?? '', estado: r.estado, venceEn: r.auditorias_herramienta?.vence_en,
    enviadaEn: r.enviada_en, cantidadItems: items.length, observados: items.filter((i) => i.revision === 'observada').length,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const filaOrden = (d: {
  titulo: string; descripcion: string | null; prioridad: PrioridadOrden; areaId: string | null;
  programadaPara: string | null; venceEn: string | null; atencion?: Atencion;
}) => ({
  ...(d.atencion ? { atencion: d.atencion } : {}),
  titulo: d.titulo,
  descripcion: d.descripcion,
  prioridad: d.prioridad,
  area_gestion_id: d.areaId,
  programada_para: d.programadaPara,
  vence_en: d.venceEn,
});

const COLUMNAS_FORMULARIO =
  'id, nombre, descripcion, area_gestion_id, uso, tipos_equipo, estado, version_publicada, cambios_sin_publicar, borrador, actualizado_en, version, ' +
  'areas_gestion (nombre)';

const filaLocal = (d: DatosLocal) => ({
  nombre: d.nombre,
  codigo: d.codigo,
  direccion: d.direccion,
  telefono: d.telefono,
  horario: d.horario,
  lat: d.lat,
  lng: d.lng,
  radio_m: d.radioM,
  activo: d.activo,
  marca: d.marca,
  localidad: d.localidad,
  razon_social: d.razonSocial,
  cuit: d.cuit,
});

const filaEquipo = (d: DatosEquipo) => ({
  area_gestion_id: d.areaId,
  codigo: d.codigo,
  nombre: d.nombre,
  tipo: d.tipo,
  marca: d.marca,
  modelo: d.modelo,
  nro_serie: d.nroSerie,
  fecha_instalacion: d.fechaInstalacion,
  garantia_hasta: d.garantiaHasta,
  ubicacion_interna: d.ubicacionInterna,
  estado: d.estado,
  notas: d.notas,
  activo: d.activo,
});

const COLUMNAS_TURNO = 'id, usuario_id, tipo, inicio, fin, area_gestion_id, nota, version, ficha_id, fecha, areas_gestion(nombre)';

type ClienteSb = Awaited<ReturnType<typeof clienteServidor>>;

async function conNombres(sb: ClienteSb, empresaId: string, filas: Array<Record<string, unknown>>): Promise<Turno[]> {
  const ids = [...new Set(filas.map((f) => f.usuario_id as string))];
  const { data } = ids.length
    ? await sb.rpc('nombres_usuarios', { p_empresa: empresaId, p_ids: ids })
    : { data: [] as Array<{ id: string; nombre: string }> };
  const nombre = new Map(((data ?? []) as Array<{ id: string; nombre: string }>).map((p) => [p.id, p.nombre]));
  return filas.map((f) => ({
    id: f.id as string,
    usuarioId: f.usuario_id as string,
    usuarioNombre: nombre.get(f.usuario_id as string) ?? '',
    tipo: f.tipo as TipoTurno,
    inicio: f.inicio as string,
    fin: f.fin as string,
    areaId: (f.area_gestion_id as string | null) ?? null,
    areaNombre: ((f.areas_gestion as { nombre: string } | null) ?? null)?.nombre ?? null,
    nota: (f.nota as string | null) ?? null,
    version: f.version as number,
    fichaId: (f.ficha_id as string | null) ?? null,
    fecha: (f.fecha as string | null) ?? null,
  }));
}

const COLUMNAS_TICKET =
  'id, numero, local_id, equipo_id, area_gestion_id, titulo, descripcion, urgencia, atencion, estado, ot_id, unido_a_id, motivo, ' +
  'resuelto_en, version, creado_en, creado_por, locales (nombre), equipos (nombre), areas_gestion (nombre), ' +
  'sintomas, peligros, funciona, afecta_venta, desde, horario, horario_detalle, contacto_nombre, contacto_telefono, ' +
  'ot:ordenes_trabajo!tickets_ot_id_fkey (numero)';

/* eslint-disable @typescript-eslint/no-explicit-any -- filas sin tipos generados todavía. */
function aTicket(f: any, nombresPorId: Map<string, string>, numeros: Map<string, number>): Ticket {
  return {
    id: f.id,
    numero: Number(f.numero),
    localId: f.local_id,
    localNombre: f.locales?.nombre ?? '',
    equipoId: f.equipo_id,
    equipoNombre: f.equipos?.nombre ?? null,
    areaId: f.area_gestion_id,
    areaNombre: f.areas_gestion?.nombre ?? null,
    titulo: f.titulo,
    descripcion: f.descripcion,
    urgencia: f.urgencia as PrioridadOrden,
    atencion: (f.atencion ?? 'programada') as Atencion,
    estado: f.estado as EstadoTicket,
    creadoEn: f.creado_en,
    creadoPor: f.creado_por,
    creadoPorNombre: nombresPorId.get(f.creado_por) ?? '',
    otId: f.ot_id,
    otNumero: f.ot?.numero != null ? Number(f.ot.numero) : null,
    motivo: f.motivo,
    unidoAId: f.unido_a_id,
    unidoANumero: f.unido_a_id ? (numeros.get(f.unido_a_id) ?? null) : null,
    resueltoEn: f.resuelto_en,
    version: f.version,
    reporte: aReporte(f),
  };
}

/** Lo que contó el local (ADR 131); null en los pedidos viejos o armados desde el panel. */
function aReporte(f: any): ReporteLocal | null {
  const sintomas = (f.sintomas ?? []) as ReporteLocal['sintomas'];
  const peligros = (f.peligros ?? []) as ReporteLocal['peligros'];
  if (!sintomas.length && !peligros.length && !f.funciona && !f.afecta_venta && !f.horario && !f.contacto_nombre && !f.contacto_telefono) return null;
  return {
    sintomas, peligros, funciona: f.funciona ?? null, afectaVenta: f.afecta_venta ?? null, desde: f.desde ?? null,
    horario: f.horario ?? null, horarioDetalle: f.horario_detalle ?? null, contactoNombre: f.contacto_nombre ?? null,
    contactoTelefono: f.contacto_telefono ?? null,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Número de los tickets a los que se unieron otros. Va en una consulta aparte: la API de la base no arma
 * relaciones de una tabla consigo misma (tickets → tickets) y la consulta entera fallaba (PGRST200).
 */
async function numerosDeTickets(
  sb: Awaited<ReturnType<typeof clienteServidor>>,
  empresaId: string,
  filas: Array<Record<string, unknown>>,
): Promise<Map<string, number>> {
  const numeros = new Map<string, number>();
  for (const f of filas) numeros.set(f.id as string, Number(f.numero));
  const faltan = [...new Set(filas.map((f) => f.unido_a_id as string | null).filter((x): x is string => !!x && !numeros.has(x)))];
  for (let i = 0; i < faltan.length; i += 200) {
    const { data, error } = await sb.from('tickets').select('id, numero').eq('empresa_id', empresaId).in('id', faltan.slice(i, i + 200));
    if (error) throw error;
    for (const t of data ?? []) numeros.set(t.id as string, Number(t.numero));
  }
  return numeros;
}

export const repositorioSupabase: Repositorio = {
  modo: 'supabase',

  async ingresar(email, contrasena): Promise<Resultado> {
    const sb = await clienteServidor();
    // Sin "@": es el nombre de usuario (ADR 093). La base devuelve el mail solo si la
    // contraseña es correcta y corta después de varios intentos (ADR 102).
    let mail = email.trim();
    if (!mail.includes('@')) {
      const { data, error: eu } = await sb.rpc('ingresar_con_usuario', { p_usuario: mail, p_contrasena: contrasena });
      if (eu?.code === '53400') return { ok: false, codigo: 'credenciales', mensaje: eu.message };
      mail = typeof data === 'string' ? data : `${mail}@usuario-inexistente.invalid`;
    }
    const { error } = await sb.auth.signInWithPassword({ email: mail, password: contrasena });
    if (error) return { ok: false, codigo: 'credenciales', mensaje: textos.mensajes.credencialesInvalidas };
    return { ok: true };
  },

  async salir() {
    const sb = await clienteServidor();
    await sb.auth.signOut();
  },

  async sesion() {
    const sb = await clienteServidor();
    // getClaims verifica la firma del token en el servidor (claves asimétricas, JWKS en memoria) sin ir a Auth
    // en cada pantalla: antes getUser sumaba un viaje por navegación (lentitud al tocar botones, 16/12/2026).
    const { data } = await sb.auth.getClaims();
    const id = data?.claims?.sub;
    if (!id) return null;
    const email = typeof data.claims.email === 'string' ? data.claims.email : '';
    const { data: perfil } = await sb.from('usuarios').select('nombre, apellido, activo, es_superadmin').eq('id', id).single();
    if (perfil && !perfil.activo) return null;
    const nombre = perfil ? `${perfil.nombre} ${perfil.apellido}`.trim() : '';
    return {
      usuarioId: id, email, nombre: nombre || email,
      esSuperadmin: perfil?.es_superadmin === true,
    };
  },

  async empresas() {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('empresas').select('id, nombre, logo_ruta, usa_stock').eq('activo', true).order('nombre');
    if (error) throw error;
    return (data ?? []).map((e) => ({
      id: e.id as string, nombre: e.nombre as string, logoUrl: urlMarca(e.logo_ruta as string | null), usaStock: e.usa_stock === true,
    }));
  },

  async guardarUsoStock(empresaId, usaStock) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('empresas').update({ usa_stock: usaStock }).eq('id', empresaId).select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esto.' };
    return { ok: true, datos: undefined };
  },

  async misPermisos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('mis_permisos', { p_empresa: empresaId });
    if (error) throw error;
    return ((data ?? []) as Array<{ permiso: string; alcance: Alcance }>)
      .filter((f) => esCodigoPermiso(f.permiso))
      .map((f) => ({ permiso: f.permiso as CodigoPermiso, alcance: f.alcance }));
  },

  async roles(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('roles')
      .select('id, nombre, descripcion, activo, version, rol_permisos (permiso_codigo, alcance)')
      .eq('empresa_id', empresaId)
      .order('nombre');
    if (error) throw error;
    return (data ?? []).map(
      (r): RolConPermisos => ({
        id: r.id,
        nombre: r.nombre,
        descripcion: r.descripcion,
        activo: r.activo,
        version: r.version,
        permisos: Object.fromEntries(
          (r.rol_permisos as Array<{ permiso_codigo: string; alcance: Alcance }>)
            .filter((p) => esCodigoPermiso(p.permiso_codigo))
            .map((p) => [p.permiso_codigo, p.alcance]),
        ),
      }),
    );
  },

  async guardarPermisosRol(rolId, permisos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_permisos_rol', { p_rol: rolId, p_permisos: permisos, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async crearRol(empresaId, nombre, descripcion, copiarDe) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('roles')
      .insert({ empresa_id: empresaId, nombre, descripcion })
      .select('id, version')
      .single();
    if (error) return traducir(error);
    if (copiarDe) {
      const { data: origen } = await sb.from('rol_permisos').select('permiso_codigo, alcance').eq('rol_id', copiarDe);
      const lista = (origen ?? []).map((p) => ({ permiso: p.permiso_codigo, alcance: p.alcance }));
      const r = await sb.rpc('guardar_permisos_rol', { p_rol: data.id, p_permisos: lista, p_version: data.version });
      if (r.error) return traducir(r.error);
    }
    return { ok: true };
  },

  async locales(empresaId) {
    const sb = await clienteServidor();
    const [data, equipos, logos] = await Promise.all([
      todas((a, b) => sb.from('locales').select(COLUMNAS_LOCAL).eq('empresa_id', empresaId).order('nombre').order('id').range(a, b)),
      todas((a, b) => sb.from('equipos').select('id, local_id').eq('empresa_id', empresaId).eq('activo', true).order('id').range(a, b)),
      logosMarcas(sb, empresaId),
    ]);
    const cuenta = new Map<string, number>();
    for (const e of equipos) cuenta.set(e.local_id, (cuenta.get(e.local_id) ?? 0) + 1);
    return data.map((f) => aLocal(f, cuenta.get(f.id) ?? 0, logos));
  },

  async marcasLocales(empresaId) {
    const sb = await clienteServidor();
    const [locales, logos] = await Promise.all([
      todas((a, b) => sb.from('locales').select('id, marca').eq('empresa_id', empresaId).eq('activo', true).order('id').range(a, b)),
      logosMarcas(sb, empresaId),
    ]);
    return marcasDeLocales(locales.map((l: any) => l.marca), (n) => urlMarca(logos.get(n.toLowerCase())));
  },

  async local(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('locales').select(COLUMNAS_LOCAL).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (!data) return null;
    const [{ count }, logos] = await Promise.all([
      sb.from('equipos').select('id', { count: 'exact', head: true }).eq('local_id', id).eq('activo', true),
      logosMarcas(sb, empresaId),
    ]);
    return aLocal(data, count ?? 0, logos);
  },

  async guardarLocal(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb.from('locales').insert({ empresa_id: empresaId, ...filaLocal(datos) }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb
      .from('locales')
      .update({ ...filaLocal(datos), version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar este local.' };
    return { ok: true, datos: { id } };
  },

  async validarUbicacion(empresaId, id, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('locales')
      .update({ ubicacion_estado: 'validada', version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para validar esta ubicación.' };
    return { ok: true };
  },

  async areas(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('areas_gestion').select('id, nombre, color, activo, version').eq('empresa_id', empresaId).order('nombre');
    if (error) throw error;
    return (data ?? []) as Area[];
  },

  async crearArea(empresaId, nombre, color) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('areas_gestion').insert({ empresa_id: empresaId, nombre, color }).select('id').single();
    if (error) return traducir(error);
    return { ok: true, datos: { id: data.id as string } };
  },

  async guardarArea(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('areas_gestion')
      .update({ nombre: datos.nombre, color: datos.color, activo: datos.activo, version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true };
  },

  async tiposEquipo(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('tipos_equipo').select('id, nombre, activo, version').eq('empresa_id', empresaId).order('nombre');
    if (error) throw error;
    return ((data ?? []) as TipoEquipo[]).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async crearTipoEquipo(empresaId, nombre) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('tipos_equipo').insert({ empresa_id: empresaId, nombre }).select('id').single();
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya existe un tipo de equipo con ese nombre.' } : traducir(error);
    return { ok: true, datos: { id: data.id as string } };
  },

  async guardarTipoEquipo(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('tipos_equipo')
      .update({ nombre: datos.nombre, activo: datos.activo, version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id');
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya existe un tipo de equipo con ese nombre.' } : traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true };
  },

  async equipos(empresaId, localId) {
    const sb = await clienteServidor();
    const data = await todas((a, b) => {
      let consulta = sb.from('equipos').select(COLUMNAS_EQUIPO).eq('empresa_id', empresaId);
      if (localId) consulta = consulta.eq('local_id', localId);
      return consulta.order('codigo').order('id').range(a, b);
    });
    return data.map(aEquipo);
  },

  async equipo(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('equipos').select(COLUMNAS_EQUIPO).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    return data ? aEquipo(data) : null;
  },

  async guardarEquipo(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb
        .from('equipos')
        .insert({ empresa_id: empresaId, local_id: datos.localId, ...filaEquipo(datos) })
        .select('id')
        .single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const fila = filaEquipo(datos);
    const { data, error } = await sb
      .from('equipos')
      .update({ ...fila, codigo: fila.codigo ?? undefined, version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar este equipo.' };
    return { ok: true, datos: { id } };
  },

  async trasladarEquipo(_empresaId, id, localDestino, motivo, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('trasladar_equipo', {
      p_equipo: id,
      p_local_destino: localDestino,
      p_motivo: motivo,
      p_version: version,
    });
    if (error) return traducir(error);
    return { ok: true };
  },

  async traslados(empresaId, equipoId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('equipo_traslados')
      .select('id, creado_en, motivo, origen:locales!local_origen_id (nombre), destino:locales!local_destino_id (nombre), creado_por')
      .eq('empresa_id', empresaId)
      .eq('equipo_id', equipoId)
      .order('creado_en', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((t) => ({
      id: t.id as string,
      fecha: t.creado_en as string,
      motivo: t.motivo as string | null,
      origen: (t.origen as unknown as { nombre: string } | null)?.nombre ?? '',
      destino: (t.destino as unknown as { nombre: string } | null)?.nombre ?? '',
      por: null,
    }));
  },

  // Un solo INSERT con todas las filas: si una falla, no se guarda ninguna.
  async importarLocales(empresaId, filas) {
    const sb = await clienteServidor();
    const { error } = await sb.from('locales').insert(filas.map((d) => ({ empresa_id: empresaId, ...filaLocal(d) })));
    if (error) return traducir(error);
    return { ok: true, datos: { cantidad: filas.length } };
  },

  async importarEquipos(empresaId, filas) {
    const sb = await clienteServidor();
    const { error } = await sb
      .from('equipos')
      .insert(filas.map((d) => ({ empresa_id: empresaId, local_id: d.localId, ...filaEquipo(d) })));
    if (error) return traducir(error);
    return { ok: true, datos: { cantidad: filas.length } };
  },

  async importarArticulos(empresaId, filas) {
    const sb = await clienteServidor();
    const { error } = await sb.from('articulos').insert(filas.map((d) => ({ empresa_id: empresaId, ...filaArticulo(d) })));
    if (error) return traducir(error);
    return { ok: true, datos: { cantidad: filas.length } };
  },

  async asignarQrEquipo(_empresaId, id, codigo, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('asignar_qr_equipo', { p_equipo: id, p_codigo: codigo, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async equipoPorQr(codigoQr) {
    const codigo = normalizarCodigoQr(codigoQr);
    if (!codigo) return null;
    const sb = await clienteServidor();
    const { data } = await sb.from('equipos').select('id, empresa_id').eq('codigo_qr', codigo).maybeSingle();
    return data ? { id: data.id as string, empresaId: data.empresa_id as string } : null;
  },

  async formularios(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('formularios').select(COLUMNAS_FORMULARIO).eq('empresa_id', empresaId).order('nombre');
    if (error) throw error;
    return (data ?? []).map((f) => {
      const { borrador: _b, ...resumen } = aFormulario(f);
      return resumen;
    });
  },

  async formulario(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('formularios').select(COLUMNAS_FORMULARIO).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    return data ? aFormulario(data) : null;
  },

  async crearFormulario(empresaId, datos, definicion) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('formularios')
      .insert({
        empresa_id: empresaId,
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        area_gestion_id: datos.areaId,
        uso: datos.uso ?? 'general',
        tipos_equipo: datos.uso === 'equipo' ? (datos.tiposEquipo ?? []) : [],
        borrador: definicion,
      })
      .select('id')
      .single();
    if (error) return traducir(error);
    return { ok: true, datos: { id: data.id as string } };
  },

  async guardarFormulario(empresaId, id, datos, definicion, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('formularios')
      .update({
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        area_gestion_id: datos.areaId,
        uso: datos.uso ?? 'general',
        tipos_equipo: datos.uso === 'equipo' ? (datos.tiposEquipo ?? []) : [],
        borrador: definicion,
        version,
      })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('version')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar este formulario.' };
    return { ok: true, datos: { version: data.version as number } };
  },

  async publicarFormulario(_empresaId, id, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('publicar_formulario', { p_formulario: id, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { numero: data as number } };
  },

  async archivarFormulario(_empresaId, id, version, archivar) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('archivar_formulario', { p_formulario: id, p_version: version, p_archivar: archivar });
    if (error) return traducir(error);
    return { ok: true };
  },

  async versionesFormulario(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('formulario_versiones')
      .select('numero, publicada_en, definicion')
      .eq('empresa_id', empresaId)
      .eq('formulario_id', id)
      .order('numero', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((v) => ({
      numero: v.numero as number,
      publicadaEn: v.publicada_en as string,
      cantidadCampos: todosLosCampos(v.definicion as DefinicionFormulario).length,
    }));
  },

  async ordenes(empresaId, filtro = {}) {
    const sb = await clienteServidor();
    let ids: string[] | null = null;
    if (filtro.equipoId) {
      const { data } = await sb.from('ot_equipos').select('ot_id').eq('empresa_id', empresaId).eq('equipo_id', filtro.equipoId);
      ids = (data ?? []).map((x) => x.ot_id as string);
      if (ids.length === 0) return [];
    }
    const filas = await todas((a, b) => {
      let consulta = sb.from('ordenes_trabajo').select(COLUMNAS_ORDEN).eq('empresa_id', empresaId);
      if (filtro.estados) consulta = consulta.in('estado', [...filtro.estados]);
      if (filtro.tipo) consulta = consulta.eq('tipo', filtro.tipo);
      if (filtro.programadasDesde) consulta = consulta.gte('programada_para', filtro.programadasDesde);
      if (filtro.programadasHasta) consulta = consulta.lt('programada_para', filtro.programadasHasta);
      if (filtro.localId) consulta = consulta.eq('local_id', filtro.localId);
      if (filtro.planId) consulta = consulta.eq('plan_id', filtro.planId);
      if (filtro.creadasDesde) consulta = consulta.gte('creado_en', filtro.creadasDesde);
      if (filtro.creadasHasta) consulta = consulta.lt('creado_en', filtro.creadasHasta);
      if (ids) consulta = consulta.in('id', ids);
      return consulta.order('numero', { ascending: false }).range(a, b);
    });
    const mapa = await nombres(
      empresaId,
      filas.flatMap((f) => ((f as { ot_tecnicos?: Array<{ usuario_id: string }> }).ot_tecnicos ?? []).map((t) => t.usuario_id)),
    );
    return filas.map((f) => {
      const { equipos: _e, formularios: _f, asignados: _a, validadaEn: _v, ...r } = aOrden(f, mapa);
      return r;
    });
  },

  async ultimasRecorridas(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('ultimas_recorridas', { p_empresa: empresaId });
    if (error) throw error;
    return (data ?? {}) as Record<string, string>;
  },

  async ultimasTerminadas(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('ultimas_terminadas', { p_empresa: empresaId });
    if (error) throw error;
    return (data ?? {}) as Record<string, string>;
  },

  async ordenesAgenda(empresaId, desde, hasta) {
    const sb = await clienteServidor();
    const columnas = COLUMNAS_ORDEN + ', ot_equipos (equipos (id, codigo, nombre, tipo))';
    const base = () => sb.from('ordenes_trabajo').select(columnas).eq('empresa_id', empresaId);
    // Tres consultas chicas en vez de traer todas las OT de la empresa (ADR 127).
    const [enRango, atrasadas, sinFecha] = await Promise.all([
      todas((a, b) => base().gte('programada_para', desde).lt('programada_para', hasta).order('programada_para').order('id').range(a, b)),
      todas((a, b) => base().lt('programada_para', desde).in('estado', ESTADOS_ABIERTOS_AGENDA).order('programada_para').order('id').range(a, b)),
      todas((a, b) => base().is('programada_para', null).in('estado', ESTADOS_ABIERTOS_AGENDA).order('numero').order('id').range(a, b)),
    ]);
    const filas = [...enRango, ...atrasadas, ...sinFecha];
    const mapa = await nombres(
      empresaId,
      filas.flatMap((f) => ((f as { ot_tecnicos?: Array<{ usuario_id: string }> }).ot_tecnicos ?? []).map((t) => t.usuario_id)),
    );
    return filas.map((f: any) => {
      const { equipos: _e, formularios: _f, asignados: _a, validadaEn: _v, ...r } = aOrden(f, mapa);
      const equipos = ((f.ot_equipos ?? []) as Array<{ equipos: { id: string; codigo: string; nombre: string; tipo: string | null } | null }>)
        .flatMap((x) => (x.equipos ? [{ id: x.equipos.id, codigo: x.equipos.codigo, nombre: x.equipos.nombre, tipo: x.equipos.tipo ?? null }] : []));
      return { ...r, equipos };
    });
  },

  async orden(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('ordenes_trabajo').select(COLUMNAS_ORDEN_DETALLE).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (!data) return null;
    const mapa = await nombres(empresaId, ((data as { ot_tecnicos?: Array<{ usuario_id: string }> }).ot_tecnicos ?? []).map((t) => t.usuario_id));
    return aOrden(data, mapa);
  },

  async crearOrden(empresaId, localId, datos, equipos, formularios) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('crear_orden_trabajo', {
      p_empresa: empresaId,
      p_local: localId,
      p_titulo: datos.titulo,
      p_descripcion: datos.descripcion,
      p_prioridad: datos.prioridad,
      p_area: datos.areaId,
      p_programada: datos.programadaPara,
      p_vence: datos.venceEn,
      p_equipos: equipos,
      p_formularios: formularios,
      p_atencion: datos.atencion ?? 'programada',
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async guardarOrden(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('ordenes_trabajo')
      .update({ ...filaOrden(datos), version })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('version')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar esta OT.' };
    return { ok: true, datos: { version: data.version as number } };
  },

  async asignarTecnicos(_empresaId, id, tecnicos, principal, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('asignar_tecnicos_ot', {
      p_ot: id, p_tecnicos: tecnicos, p_principal: principal, p_version: version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async proveedores(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('proveedores')
      .select('id, nombre, telefono, notas, para_supervisor, activo, version, proveedor_especialidades (area_gestion_id)')
      .eq('empresa_id', empresaId)
      .order('nombre');
    if (error) throw error;
    return (data ?? []).map((p) => ({
      id: p.id as string,
      nombre: p.nombre as string,
      telefono: p.telefono as string,
      notas: (p.notas ?? null) as string | null,
      especialidades: ((p.proveedor_especialidades ?? []) as Array<{ area_gestion_id: string }>).map((x) => x.area_gestion_id),
      paraSupervisor: p.para_supervisor as boolean,
      activo: p.activo as boolean,
      version: p.version as number,
    }));
  },

  async guardarProveedor(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_proveedor', {
      p_empresa: empresaId, p_id: id, p_nombre: datos.nombre, p_telefono: datos.telefono, p_notas: datos.notas,
      p_especialidades: datos.especialidades, p_para_supervisor: datos.paraSupervisor, p_activo: datos.activo, p_version: version,
    });
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya hay un proveedor con ese nombre.' } : traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async proveedoresOrden(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('ot_proveedores')
      .select('id, proveedor_id, nombre, motivo, creado_en, quitado_en')
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId)
      .order('creado_en', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((p) => ({
      id: p.id as string,
      proveedorId: p.proveedor_id as string,
      nombre: p.nombre as string,
      motivo: (p.motivo ?? null) as string | null,
      desde: p.creado_en as string,
      hasta: (p.quitado_en ?? null) as string | null,
    }));
  },

  async asignarProveedor(_empresaId, ordenId, proveedorId, motivo, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('asignar_proveedor_ot', { p_ot: ordenId, p_proveedor: proveedorId, p_motivo: motivo, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async terminarProveedor(_empresaId, ordenId, comentario, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('terminar_proveedor_ot', { p_ot: ordenId, p_comentario: comentario, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async cambiarEstadoOrden(_empresaId, id, estado, motivo, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('cambiar_estado_ot', { p_ot: id, p_estado: estado, p_motivo: motivo, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async historialOrden(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('ot_historial')
      .select('id, creado_en, estado_anterior, estado_nuevo, motivo, creado_por, lat, lng, precision_m, distancia_local_m, sin_conexion, hora_dispositivo')
      .eq('empresa_id', empresaId)
      .eq('ot_id', id)
      .order('creado_en', { ascending: false });
    if (error) throw error;
    const mapa = await nombres(empresaId, (data ?? []).map((h) => h.creado_por as string | null));
    return (data ?? []).map((h) => ({
      id: h.id as string,
      fecha: h.creado_en as string,
      de: h.estado_anterior as EstadoOrden | null,
      a: h.estado_nuevo as EstadoOrden,
      motivo: h.motivo as string | null,
      por: mapa.get(h.creado_por as string) ?? null,
      ubicacion:
        h.lat === null || h.lat === undefined
          ? null
          : {
              lat: Number(h.lat),
              lng: Number(h.lng),
              precisionM: h.precision_m === null ? null : Number(h.precision_m),
              distanciaLocalM: h.distancia_local_m === null ? null : Number(h.distancia_local_m),
            },
      horaCelular: h.sin_conexion ? ((h.hora_dispositivo as string | null) ?? null) : null,
    }));
  },

  async comentariosOrden(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('ot_comentarios')
      .select('id, creado_en, texto, interno, creado_por')
      .eq('empresa_id', empresaId)
      .eq('ot_id', id)
      .order('creado_en');
    if (error) throw error;
    const mapa = await nombres(empresaId, (data ?? []).map((c) => c.creado_por as string | null));
    return (data ?? []).map((c) => ({
      id: c.id as string,
      fecha: c.creado_en as string,
      texto: c.texto as string,
      interno: c.interno as boolean,
      por: mapa.get(c.creado_por as string) ?? null,
    }));
  },

  async comentarOrden(empresaId, id, texto, interno) {
    const sb = await clienteServidor();
    const { error } = await sb.from('ot_comentarios').insert({ empresa_id: empresaId, ot_id: id, texto, interno });
    if (error) return traducir(error);
    return { ok: true };
  },

  async articulos(empresaId) {
    const sb = await clienteServidor();
    const [data, totales] = await Promise.all([
      todas((a, b) =>
        sb.from('articulos').select(COLUMNAS_ARTICULO).eq('empresa_id', empresaId).order('activo', { ascending: false }).order('nombre').order('id').range(a, b),
      ),
      totalesStock(sb, empresaId),
    ]);
    return data.map((f) => aArticulo(f, totales.get(f.id) ?? 0));
  },

  async articulo(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('articulos').select(COLUMNAS_ARTICULO).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const totales = await totalesStock(sb, empresaId);
    return aArticulo(data, totales.get(id) ?? 0);
  },

  async guardarArticulo(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb.from('articulos').insert({ empresa_id: empresaId, ...filaArticulo(datos) }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb
      .from('articulos')
      .update({ ...filaArticulo(datos), version })
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar este artículo.' };
    return { ok: true, datos: { id } };
  },

  async depositos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('depositos')
      .select('id, nombre, tipo, tecnico_id, sitio_id, activo, version, usuarios (nombre, apellido), sitios (nombre)')
      .eq('empresa_id', empresaId)
      .order('activo', { ascending: false })
      .order('nombre');
    if (error) throw error;
    return (data ?? []).map(aDeposito);
  },

  async guardarDeposito(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb.from('depositos').insert({ empresa_id: empresaId, ...filaDeposito(datos) }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb
      .from('depositos')
      .update({ ...filaDeposito(datos), version })
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar este depósito.' };
    return { ok: true, datos: { id } };
  },

  async saldosStock(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('stock_saldos').select('articulo_id, deposito_id, cantidad').eq('empresa_id', empresaId);
    if (error) throw error;
    return (data ?? []).map((f) => ({ articuloId: f.articulo_id, depositoId: f.deposito_id, cantidad: Number(f.cantidad) }));
  },

  async movimientosStock(empresaId, filtro = {}) {
    const sb = await clienteServidor();
    let q = sb
      .from('stock_movimientos')
      .select('id, grupo_id, articulo_id, deposito_id, tipo, cantidad, motivo, creado_en, ot_id, articulos (nombre, unidad), depositos (nombre), usuarios (nombre, apellido), ordenes_trabajo (numero)')
      .eq('empresa_id', empresaId);
    if (filtro.articuloId) q = q.eq('articulo_id', filtro.articuloId);
    if (filtro.otId) q = q.eq('ot_id', filtro.otId);
    const { data, error } = await q.order('creado_en', { ascending: false }).limit(200);
    if (error) throw error;
    return (data ?? []).map((f: any) => ({
      id: f.id,
      grupoId: f.grupo_id,
      articuloId: f.articulo_id,
      articuloNombre: f.articulos?.nombre ?? '',
      unidad: f.articulos?.unidad ?? '',
      depositoId: f.deposito_id,
      depositoNombre: f.depositos?.nombre ?? '',
      tipo: f.tipo,
      cantidad: Number(f.cantidad),
      motivo: f.motivo,
      registradoPorNombre: nombreCompleto(f.usuarios) ?? '',
      creadoEn: f.creado_en,
      otId: f.ot_id ?? null,
      otNumero: f.ordenes_trabajo?.numero ?? null,
    }));
  },

  async repuestosUsados(empresaId, desdeIso, hastaIso) {
    const sb = await clienteServidor();
    const filas = await todas((a, b) =>
      sb
        .from('stock_movimientos')
        .select('id, articulo_id, cantidad, ot_id, articulos (nombre, unidad), ordenes_trabajo (local_id, locales (nombre))')
        .eq('empresa_id', empresaId)
        .eq('tipo', 'egreso')
        .not('ot_id', 'is', null)
        .gte('creado_en', desdeIso)
        .lt('creado_en', hastaIso)
        .order('id')
        .range(a, b),
    );
    return sumarRepuestos(
      filas.map((f: any) => ({
        localId: f.ordenes_trabajo?.local_id ?? '',
        localNombre: f.ordenes_trabajo?.locales?.nombre ?? '',
        articuloId: f.articulo_id,
        articuloNombre: f.articulos?.nombre ?? '',
        unidad: f.articulos?.unidad ?? '',
        cantidad: -Number(f.cantidad),
        otId: f.ot_id,
      })),
    );
  },

  async moverStock(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('mover_stock', {
      p_empresa: empresaId,
      p_tipo: d.tipo,
      p_articulo: d.articuloId,
      p_deposito: d.depositoId,
      p_cantidad: d.cantidad,
      p_destino: d.destinoId,
      p_motivo: d.motivo,
      p_ot: d.tipo === 'egreso' ? (d.otId ?? null) : null,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { grupoId: (data as string | null) ?? null } };
  },

  async moverStockVarios(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('mover_stock_varios', {
      p_empresa: empresaId, p_tipo: d.tipo, p_deposito: d.depositoId, p_destino: d.destinoId, p_motivo: d.motivo,
      p_ot: d.tipo === 'egreso' ? (d.otId ?? null) : null,
      p_renglones: d.renglones.map((r) => ({ articulo_id: r.articuloId, cantidad: r.cantidad })),
    });
    if (error) return traducir(error);
    return { ok: true, datos: { hechos: (data as number | null) ?? 0 } };
  },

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

  async entregas(empresaId) {
    const sb = await clienteServidor();
    const data = await todas((a, b) =>
      sb.from('entregas_programadas').select(COLUMNAS_ENTREGA).eq('empresa_id', empresaId).order('numero', { ascending: false }).range(a, b),
    );
    const filas = data as any[];
    const n = await nombres(empresaId, filas.flatMap((f) => [f.tecnico_id, f.creado_por]));
    return filas.map((f) => {
      const { nota: _n, items: _i, entregadaEn: _e, motivoCancelacion: _m, recepcion: _r, version: _v, ...resumen } = aEntrega(f, n);
      return resumen;
    });
  },

  async entrega(empresaId, id) {
    const sb = await clienteServidor();
    const [{ data, error }, rec] = await Promise.all([
      sb.from('entregas_programadas').select(COLUMNAS_ENTREGA).eq('empresa_id', empresaId).eq('id', id).maybeSingle(),
      sb.from('entrega_recepciones').select('nombre_recibe, firma, firma_escrita, hora_servidor, entregado_por, hash_contenido').eq('entrega_id', id).maybeSingle(),
    ]);
    if (error) throw error;
    if (!data) return null;
    const f = data as any;
    const r = rec.data as any;
    const n = await nombres(empresaId, [f.tecnico_id, f.creado_por, r?.entregado_por]);
    return {
      ...aEntrega(f, n),
      recepcion: r
        ? {
            nombreRecibe: r.nombre_recibe,
            firma: r.firma,
            firmaEscrita: r.firma_escrita,
            horaServidor: r.hora_servidor,
            entregadoPorNombre: n.get(r.entregado_por) ?? '',
            hash: r.hash_contenido,
          }
        : null,
    };
  },

  async guardarEntrega(empresaId, id, d, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_entrega_programada', {
      p_empresa: empresaId,
      p_id: id,
      p_tecnico: d.tecnicoId,
      p_sitio: d.sitioId,
      p_nota: d.nota,
      p_items: d.items.map((i) => ({ articulo_id: i.articuloId, descripcion: i.descripcion, observaciones: i.observaciones, categoria: i.categoria, cantidad: i.cantidad })),
      p_version: version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async cancelarEntrega(_empresaId, id, motivo, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cancelar_entrega_programada', { p_entrega: id, p_motivo: motivo, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async registrarEntregaEnMano(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('registrar_entrega_en_mano', {
      p_empresa: empresaId,
      p_tecnico: d.tecnicoId,
      p_deposito: d.depositoId,
      p_nota: d.nota,
      p_items: d.items.map((i) => ({ articulo_id: i.articuloId, descripcion: i.descripcion, observaciones: i.observaciones, categoria: i.categoria, cantidad: i.cantidad })),
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async confirmarEntrega(_empresaId, id, firma) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('confirmar_entrega', { p_entrega: id, p_firma: firma });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async rechazarEntrega(_empresaId, id, motivo) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('rechazar_entrega', { p_entrega: id, p_motivo: motivo });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async avisosSinLeer(empresaId) {
    const sb = await clienteServidor();
    // RLS ya limita a los avisos del usuario. Un aviso por hecho, como en la lista (ADR 182).
    const { data, error } = await sb
      .from('notificaciones')
      .select('id, tipo, entidad_id, creado_en')
      .eq('empresa_id', empresaId)
      .is('leida_en', null)
      .limit(500);
    if (error) throw error;
    return unirRepetidos(
      (data ?? []).map((f: any) => ({
        id: f.id, tipo: f.tipo, titulo: '', cuerpo: null, enlace: null, entidadId: f.entidad_id ?? null, leida: false, creadoEn: f.creado_en,
      })),
    ).length;
  },

  async notificaciones(empresaId, grupo) {
    const sb = await clienteServidor();
    let q = sb
      .from('notificaciones')
      .select('id, tipo, titulo, cuerpo, enlace, entidad_id, leida_en, creado_en')
      .eq('empresa_id', empresaId)
      .order('creado_en', { ascending: false })
      .limit(100);
    if (grupo === 'saber') q = q.in('tipo', AVISOS_PARA_SABER);
    if (grupo === 'hacer') q = q.not('tipo', 'in', `(${AVISOS_PARA_SABER.join(',')})`);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map((f: any) => ({
      id: f.id,
      tipo: f.tipo,
      titulo: f.titulo,
      cuerpo: f.cuerpo,
      enlace: f.enlace,
      entidadId: f.entidad_id ?? null,
      leida: f.leida_en !== null,
      creadoEn: f.creado_en,
    }));
  },

  async leerNotificaciones(empresaId, ids, grupo) {
    const sb = await clienteServidor();
    // La política solo deja tocar las propias. version no se manda: no hace falta bloqueo optimista para "leída".
    let q = sb.from('notificaciones').update({ leida_en: new Date().toISOString() }).eq('empresa_id', empresaId).is('leida_en', null);
    if (ids) q = q.in('id', ids);
    if (grupo === 'saber') q = q.in('tipo', AVISOS_PARA_SABER);
    if (grupo === 'hacer') q = q.not('tipo', 'in', `(${AVISOS_PARA_SABER.join(',')})`);
    const { error } = await q;
    if (error) throw error;
  },

  async solicitud(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('solicitudes')
      .select(`${COLUMNAS_SOLICITUD}, motivo, ot_id, entrega_id, version, tareas_diarias (id, fecha, descripcion, usuario_id), solicitud_historial (estado, comentario, usuario_id, creado_en)`)
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const f = data as any;
    const hist = [...(f.solicitud_historial ?? [])].sort((a: any, b: any) => a.creado_en.localeCompare(b.creado_en));
    const n = await nombres(empresaId, [f.solicitante_id, f.para_usuario_id, ...hist.map((h: any) => h.usuario_id)]);
    const { data: res } = await sb.from('stock_reservas').select('item_id, cantidad').eq('solicitud_id', id).is('liberada_en', null);
    const reservas = new Map<string, number>();
    for (const r of (res ?? []) as any[]) reservas.set(r.item_id, (reservas.get(r.item_id) ?? 0) + Number(r.cantidad));
    const { data: ents, error: errEnt } = await sb.rpc('entregas_de_solicitud', { p_solicitud: id });
    if (errEnt) throw errEnt;
    const entregas = aEntregasDeSolicitud((ents ?? []) as any[]);
    const { data: herr } = await sb
      .from('asignaciones_herramienta')
      .select('id, herramienta_id, modalidad, devolucion_prevista_en, confirmada_en, devuelta_en, entregada_en, herramientas (codigo, nombre)')
      .eq('solicitud_id', id)
      .is('rechazada_en', null)
      .order('entregada_en');
    return {
      ...aSolicitudResumen(f, n),
      motivo: f.motivo,
      otId: f.ot_id,
      tarea: f.tareas_diarias
        ? { id: f.tareas_diarias.id, fecha: f.tareas_diarias.fecha, descripcion: f.tareas_diarias.descripcion, usuarioId: f.tareas_diarias.usuario_id }
        : null,
      entregaId: f.entrega_id,
      items: itemsSolicitud(f, reservas, entregas),
      entregas,
      herramientas: ((herr ?? []) as any[]).map((a) => ({
        asignacionId: a.id, herramientaId: a.herramienta_id, codigo: a.herramientas?.codigo ?? '', nombre: a.herramientas?.nombre ?? '',
        modalidad: a.modalidad, vence: a.devolucion_prevista_en, confirmada: !!a.confirmada_en, devuelta: !!a.devuelta_en,
      })),
      historial: hist.map((h: any) => ({ estado: h.estado, comentario: h.comentario, usuarioNombre: n.get(h.usuario_id) ?? '', creadoEn: h.creado_en })),
      version: f.version,
    };
  },

  async puedoAprobarSolicitud(_empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('puedo_aprobar_solicitud', { p_solicitud: id });
    if (error) throw error;
    return data === true;
  },

  async catalogoSolicitudes(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('catalogo_solicitudes', { p_empresa: empresaId });
    if (error) throw error;
    return ((data ?? []) as any[]).map((a) => ({ id: a.id, codigo: a.codigo, nombre: a.nombre, categoria: a.categoria, unidad: a.unidad, fotoId: a.foto_archivo_id ?? null }));
  },

  async crearSolicitud(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('crear_solicitud_v2', {
      p_empresa: empresaId, p_tipo: d.tipoId, p_para: d.paraId, p_local: d.localId, p_ot: null,
      p_urgente: d.urgente, p_motivo: d.motivo,
      p_items: d.items.map((i) => ({ articulo_id: i.articuloId, descripcion: i.descripcion, observaciones: i.observaciones, cantidad: i.cantidad, talle: i.talle })),
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async cambiarEstadoSolicitud(_empresaId, id, accion, comentario, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('cambiar_estado_solicitud', { p_solicitud: id, p_accion: accion, p_comentario: comentario, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { estado: data as EstadoSolicitud } };
  },

  async prepararEntregaSolicitud(_empresaId, id, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('entregar_solicitud', {
      p_solicitud: id, p_items: d.items ? d.items.map((i) => ({ item_id: i.itemId, cantidad: i.cantidad })) : null,
      p_modo: d.modo, p_sitio: d.sitioId, p_deposito: d.depositoId, p_nota: d.nota, p_version: d.version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { entregaId: data as string } };
  },

  async informeDiario(empresaId, usuarioId, fecha) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('informe_diario', { p_empresa: empresaId, p_usuario: usuarioId, p_fecha: fecha });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    return leerInforme(data);
  },

  async revisionesInforme(empresaId, fecha) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('revisiones_informe')
      .select('tecnico_id, fecha, comentario, creado_en, por:usuarios!revisiones_informe_creado_por_fkey (nombre, apellido)')
      .eq('empresa_id', empresaId)
      .eq('fecha', fecha);
    if (error) throw error;
    type Fila = { tecnico_id: string; fecha: string; comentario: string | null; creado_en: string; por: { nombre: string; apellido: string | null } | null };
    return ((data ?? []) as unknown as Fila[]).map((r) => ({
      tecnicoId: r.tecnico_id,
      fecha: r.fecha,
      comentario: r.comentario,
      creadoEn: r.creado_en,
      porNombre: r.por ? `${r.por.nombre} ${r.por.apellido ?? ''}`.trim() : '',
    }));
  },

  async revisarInforme(empresaId, tecnicoId, fecha, comentario) {
    const sb = await clienteServidor();
    const { error } = await sb.from('revisiones_informe').insert({ empresa_id: empresaId, tecnico_id: tecnicoId, fecha, comentario: comentario?.trim() || null });
    if (error?.code === '23505') return { ok: false, codigo: 'conflicto', mensaje: 'Ese informe ya estaba revisado.' };
    return error ? traducir(error) : { ok: true };
  },

  async cuadrillasDelDia(empresaId, fecha) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('cuadrillas_del_dia', { p_empresa: empresaId, p_fecha: fecha });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    return leerCuadrillas(data);
  },

  async armarCuadrilla(empresaId, tecnicos, fecha) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('armar_cuadrilla', { p_empresa: empresaId, p_tecnicos: tecnicos, p_fecha: fecha });
    return error ? traducir(error) : { ok: true };
  },

  async sumarACuadrilla(cuadrillaId, tecnicos) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('sumar_a_cuadrilla', { p_cuadrilla: cuadrillaId, p_tecnicos: tecnicos });
    return error ? traducir(error) : { ok: true };
  },

  async sacarDeCuadrilla(integranteId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('salir_de_cuadrilla', { p_integrante: integranteId });
    return error ? traducir(error) : { ok: true };
  },

  async terminarCuadrilla(cuadrillaId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('terminar_cuadrilla', { p_cuadrilla: cuadrillaId });
    return error ? traducir(error) : { ok: true };
  },

  async cuadrillasEnVivo(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('cuadrillas_en_vivo', { p_empresa: empresaId });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    return leerEnVivo(data);
  },

  async estadoVehiculos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('estado_vehiculos', { p_empresa: empresaId });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    return leerEstadoVehiculos(data);
  },

  async historialVehiculo(empresaId, vehiculoId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('historial_vehiculo', { p_empresa: empresaId, p_vehiculo: vehiculoId });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    return leerHistorialVehiculo(data);
  },

  async guardarVehiculo(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = id
      ? await sb.from('vehiculos').update({ ...datos, version: version ?? 0 }).eq('id', id).eq('empresa_id', empresaId).select('id')
      : await sb.from('vehiculos').insert({ ...datos, empresa_id: empresaId }).select('id');
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya hay un vehículo con ese nombre o patente.' } : traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true, datos: { id: data[0]!.id as string } };
  },

  async entregarVehiculo(empresaId, vehiculoId, usuarioId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('entregar_vehiculo', { p_empresa: empresaId, p_vehiculo: vehiculoId, p_a: usuarioId });
    return error ? traducir(error) : { ok: true };
  },

  async cancelarEntregaVehiculo(entregaId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cancelar_entrega_vehiculo', { p_entrega: entregaId });
    return error ? traducir(error) : { ok: true };
  },

  async quienTeniaVehiculo(empresaId, vehiculoId, fecha, hora) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('quien_tenia_vehiculo', { p_empresa: empresaId, p_vehiculo: vehiculoId, p_fecha: fecha, p_hora: hora });
    if (error) {
      if (error.code === '42501') return [];
      throw error;
    }
    return (data ?? []) as TeniaVehiculo[];
  },

  async reglasVehiculo(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('vehiculo_reglas')
      .select('id, vehiculoId:vehiculo_id, titulo, tipo, valor, avisoAntes:aviso_antes, activo, version')
      .eq('empresa_id', empresaId)
      .order('activo', { ascending: false })
      .order('creado_en');
    if (error) throw error;
    return (data ?? []) as ReglaVehiculo[];
  },

  async guardarReglaVehiculo(empresaId, id, d, version) {
    const sb = await clienteServidor();
    const fila = { vehiculo_id: d.vehiculoId, titulo: d.titulo, tipo: d.tipo, valor: d.valor, aviso_antes: d.avisoAntes, activo: d.activo };
    const { data, error } = id
      ? await sb.from('vehiculo_reglas').update({ ...fila, version: version ?? 0 }).eq('id', id).eq('empresa_id', empresaId).select('id')
      : await sb.from('vehiculo_reglas').insert({ ...fila, empresa_id: empresaId }).select('id');
    if (error) return traducir(error);
    return data?.length ? { ok: true } : { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
  },

  async crearEventoVehiculo(empresaId, vehiculoId, d) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('crear_evento_vehiculo', { p_empresa: empresaId, p_vehiculo: vehiculoId, p_titulo: d.titulo, p_detalle: d.detalle, p_vence_el: d.venceEl });
    return error ? traducir(error) : { ok: true };
  },

  async cerrarEventoVehiculo(eventoId, hecho) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cerrar_evento_vehiculo', { p_evento: eventoId, p_hecho: hecho });
    return error ? traducir(error) : { ok: true };
  },

  async guardarMultaVehiculo(empresaId, id, d, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('guardar_multa_vehiculo', {
      p_empresa: empresaId, p_id: id, p_vehiculo: d.vehiculoId, p_usuario: d.usuarioId, p_fecha: d.fecha, p_hora: d.hora, p_motivo: d.motivo,
      p_lugar: d.lugar, p_acta: d.acta, p_importe: d.importe, p_vence_el: d.venceEl, p_pagada_en: d.pagadaEn, p_anulada: d.anulada, p_version: version,
    });
    if (error?.code === '23505') return { ok: false, codigo: 'validacion', mensaje: 'Ya cargaste una multa con ese número de acta.' };
    return error ? traducir(error) : { ok: true };
  },

  async informeDiarioDias(empresaId, usuarioId, desde, hasta) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('informe_diario_dias', { p_empresa: empresaId, p_usuario: usuarioId, p_desde: desde, p_hasta: hasta });
    if (error) {
      if (error.code === '42501') return [];
      throw error;
    }
    return leerDias(data);
  },

  async pedidos(empresaId, cerrados) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('pedidos', { p_empresa: empresaId, p_cerrados: cerrados });
    if (error) throw error;
    return ((data ?? []) as any[]).map((p) => ({
      clase: p.clase, id: p.id, numero: Number(p.numero), estado: p.estado, version: Number(p.version), categoria: p.categoria ?? null,
      tipoNombre: p.tipo ?? null, urgente: p.urgente === true, motivo: p.motivo ?? null, creadoEn: p.creado_en, paraId: p.para_id, paraNombre: p.para ?? '',
      localNombre: p.local ?? null, solicitanteId: p.solicitante_id ?? null, puedoAprobar: p.puedo_aprobar === true,
      items: ((p.items ?? []) as any[]).map((i) => ({
        id: i.id, articuloId: i.articulo_id ?? null, descripcion: i.descripcion, observaciones: i.observaciones ?? null, unidad: i.unidad, talle: i.talle ?? null,
        fotoId: i.foto_id ?? null, cantidad: Number(i.cantidad), entregada: Number(i.entregada), enCamino: Number(i.en_camino),
        stock: i.stock === null || i.stock === undefined ? null : Number(i.stock),
      })),
      pendientes: ((p.pendientes ?? []) as any[]).map((e) => ({
        id: e.id, version: Number(e.version), modo: e.modo, dada: e.modo === 'en_mano' || e.dada === true, sitioNombre: e.sitio ?? null, creadoEn: e.creado_en,
      })),
    }));
  },

  async tiposSolicitud(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('tipos_solicitud')
      .select('id, nombre, categoria, requiere_aprobacion, requiere_local, area_id, activo, version')
      .eq('empresa_id', empresaId)
      .order('orden')
      .order('nombre');
    if (error) throw error;
    return ((data ?? []) as any[]).map((t) => ({
      id: t.id, nombre: t.nombre, categoria: t.categoria, requiereAprobacion: t.requiere_aprobacion,
      requiereLocal: t.requiere_local, areaId: t.area_id, activo: t.activo, version: t.version,
    }));
  },

  async areasSolicitud(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('areas_solicitud')
      .select('id, nombre, funcion, activo, version, area_solicitud_miembros (usuario_id)')
      .eq('empresa_id', empresaId)
      .order('nombre');
    if (error) throw error;
    return ((data ?? []) as any[]).map((a) => ({
      id: a.id, nombre: a.nombre, funcion: a.funcion, activo: a.activo, version: a.version,
      miembros: ((a.area_solicitud_miembros ?? []) as any[]).map((m) => m.usuario_id),
    }));
  },

  async guardarTipoSolicitud(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_tipo_solicitud', {
      p_empresa: empresaId, p_id: d.id, p_nombre: d.nombre, p_categoria: d.categoria,
      p_requiere_aprobacion: d.requiereAprobacion, p_requiere_local: d.requiereLocal, p_area: d.areaId,
      p_activo: d.activo, p_version: d.version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async guardarAreaSolicitud(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_area_solicitud', {
      p_empresa: empresaId, p_id: d.id, p_nombre: d.nombre, p_funcion: d.funcion, p_activo: d.activo,
      p_miembros: d.miembros, p_version: d.version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async entregarHerramientaSolicitud(_empresaId, id, d) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('entregar_herramienta_solicitud', {
      p_solicitud: id, p_herramienta: d.herramientaId, p_modalidad: d.modalidad, p_vence: d.vence,
      p_version: d.version,
    });
    if (error) return traducir(error);
    const { data } = await sb.from('solicitudes').select('estado').eq('id', id).maybeSingle();
    return { ok: true, datos: { estado: ((data as any)?.estado ?? 'en_panol') as EstadoSolicitud } };
  },

  async herramientas(empresaId) {
    const sb = await clienteServidor();
    const filas = (await todas((a, b) =>
      sb
        .from('herramientas')
        .select(COLUMNAS_HERRAMIENTA)
        .eq('empresa_id', empresaId)
        .is('asignaciones_herramienta.devuelta_en', null)
        .order('codigo')
        .order('id')
        .range(a, b),
    )) as any[];
    const n = await nombres(empresaId, filas.flatMap((f) => (f.asignaciones_herramienta ?? []).map((a: any) => a.tecnico_id)));
    return filas.map((f) => aHerramientaResumen(f, n));
  },

  async herramienta(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('herramientas')
      .select(`${COLUMNAS_HERRAMIENTA}, notas, version, foto:archivos!herramientas_foto_archivo_id_fkey (entidad, creado_en), herramienta_movimientos (tipo, estado, deposito_id, depositos!herramienta_movimientos_deposito_id_fkey (nombre), tecnico_id, nombre_firma, firma, firma_escrita, comentario, vence_en, usuario_id, hora_servidor, hash_contenido, asignacion_id, asignacion:asignaciones_herramienta!herramienta_movimientos_asignacion_id_fkey (confirmada_en, devuelta_en, estado_devolucion, devolucion_firmada_en, devolucion_objetada_en, rechazada_en))`)
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .is('asignaciones_herramienta.devuelta_en', null)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const f = data as any;
    const { data: aud } = await sb
      .from('auditoria_items')
      .select('estado, situacion, respondido_en')
      .eq('empresa_id', empresaId)
      .eq('herramienta_id', id)
      .not('respondido_en', 'is', null)
      .order('respondido_en', { ascending: false })
      .limit(1);
    const ultAud = (aud as any[] | null)?.[0];
    const movs = [...(f.herramienta_movimientos ?? [])].sort((a: any, b: any) => b.hora_servidor.localeCompare(a.hora_servidor) || ordenMovimiento(b.tipo) - ordenMovimiento(a.tipo));
    const ultimaDevolucion = new Map<string, any>();
    for (const m of movs) if (m.tipo === 'devolucion' && !ultimaDevolucion.has(m.asignacion_id)) ultimaDevolucion.set(m.asignacion_id, m);
    const n = await nombres(empresaId, [
      ...(f.asignaciones_herramienta ?? []).map((a: any) => a.tecnico_id), ...movs.flatMap((m: any) => [m.tecnico_id, m.usuario_id]),
    ]);
    return {
      ...aHerramientaResumen(f, n),
      notas: f.notas,
      version: f.version,
      fotoOrigen: f.foto ? { auditoria: f.foto.entidad === 'auditoria_item', fecha: f.foto.creado_en } : null,
      historial: movs.map((m: any) => ({
        tipo: m.tipo, estado: m.estado, depositoNombre: m.depositos?.nombre ?? null, tecnicoNombre: m.tecnico_id ? n.get(m.tecnico_id) ?? '' : null, nombreFirma: m.nombre_firma,
        firma: m.firma, firmaEscrita: m.firma_escrita, comentario: m.comentario, venceEn: m.vence_en,
        usuarioNombre: n.get(m.usuario_id) ?? '', horaServidor: m.hora_servidor, hash: m.hash_contenido,
        // Solo la última devolución de cada asignación (si se deshizo, la anterior ya no espera firma – ADR 184).
        esperaFirma: m.tipo === 'devolucion' && ultimaDevolucion.get(m.asignacion_id) === m && !!m.asignacion?.confirmada_en && !!m.asignacion.devuelta_en
          && m.asignacion.estado_devolucion !== 'no_devuelta' && !m.asignacion.devolucion_firmada_en && !m.asignacion.devolucion_objetada_en,
      })),
      devolucionDeshacible: (() => {
        // Como public.deshacer_devolucion(): la última devolución, sin respuesta del técnico, de las últimas 24 h y sin nada después.
        const ult = movs.find((m: any) => m.tipo === 'devolucion');
        const a = ult?.asignacion;
        if (!ult || !a?.devuelta_en || a.rechazada_en || a.devolucion_firmada_en || a.devolucion_objetada_en) return null;
        if (Date.now() - new Date(a.devuelta_en).getTime() > 24 * 3_600_000) return null;
        if (movs.some((m: any) => m.hora_servidor >= a.devuelta_en && m.asignacion_id !== ult.asignacion_id)) return null;
        if ((f.asignaciones_herramienta ?? []).length > 0) return null;
        return { asignacionId: ult.asignacion_id, tecnicoNombre: ult.tecnico_id ? n.get(ult.tecnico_id) ?? '' : '', como: a.estado_devolucion };
      })(),
      ultimaAuditoria: ultAud ? { estado: ultAud.estado, situacion: ultAud.situacion, fecha: ultAud.respondido_en } : null,
    };
  },

  async guardarHerramienta(empresaId, id, d, version) {
    const sb = await clienteServidor();
    const fila = { codigo: d.codigo, nombre: d.nombre, marca: d.marca, nro_serie: d.nroSerie, notas: d.notas };
    if (id === null) {
      const { data, error } = await sb.from('herramientas').insert({ empresa_id: empresaId, ...fila, deposito_id: d.depositoId }).select('id').single();
      if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya hay una herramienta con ese código.' } : traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb.from('herramientas').update({ ...fila, version }).eq('empresa_id', empresaId).eq('id', id).select('id');
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: 'Ya hay una herramienta con ese código.' } : traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar herramientas.' };
    return { ok: true, datos: { id } };
  },

  async entregarHerramienta(_empresaId, id, d) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('entregar_herramienta', {
      p_herramienta: id, p_tecnico: d.tecnicoId, p_modalidad: d.modalidad, p_vence: d.vence, p_motivo: d.motivo, p_ot: null, p_local: null,
    });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async devolverHerramienta(_empresaId, asignacionId, d) {
    const sb = await clienteServidor();
    const { data, error } = d.firma
      ? await sb.rpc('devolver_herramienta_firmada', { p_asignacion: asignacionId, p_estado: d.estado, p_nota: d.nota, p_firma: d.firma })
      : await sb.rpc('devolver_herramienta', { p_asignacion: asignacionId, p_estado: d.estado, p_nota: d.nota });
    if (error) return traducir(error);
    return { ok: true, datos: { estado: data as EstadoHerramienta } };
  },

  async entregarHerramientas(_empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('entregar_herramientas', {
      p_tecnico: d.tecnicoId, p_herramientas: d.herramientaIds, p_modalidad: d.modalidad, p_vence: d.vence, p_motivo: d.motivo,
      p_firma: d.firma,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { cantidad: ((data as string[] | null) ?? []).length } };
  },

  async deshacerDevolucion(_empresaId, asignacionId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('deshacer_devolucion', { p_asignacion: asignacionId });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async extenderPrestamo(_empresaId, asignacionId, vence, motivo) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('extender_prestamo', { p_asignacion: asignacionId, p_vence: vence, p_motivo: motivo });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async cambiarEstadoHerramienta(_empresaId, id, estado, comentario, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cambiar_estado_herramienta', { p_herramienta: id, p_estado: estado, p_comentario: comentario, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async moverHerramienta(_empresaId, id, depositoId, comentario, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('mover_herramienta', { p_herramienta: id, p_deposito: depositoId, p_comentario: comentario, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async aCargo(empresaId) {
    const sb = await clienteServidor();
    const [herr, recib] = await Promise.all([
      sb
        .from('asignaciones_herramienta')
        .select('herramientas!inner (id, codigo, nombre, marca, nro_serie, modalidad, plazo_dias, estado, deposito_id, depositos!herramientas_deposito_id_fkey (nombre)), id, tecnico_id, modalidad, motivo, entregada_en, confirmada_en, devolucion_prevista_en, version')
        .eq('empresa_id', empresaId)
        .is('devuelta_en', null)
        .limit(2000),
      sb
        .from('entregas_programadas_items')
        .select('descripcion, categoria, cantidad, articulos (nombre, unidad, reposicion_dias), entregas_programadas!inner (id, tecnico_id, estado, entregada_en)')
        .eq('empresa_id', empresaId)
        .in('categoria', ['epp', 'ropa'])
        .eq('entregas_programadas.estado', 'entregada')
        .limit(2000),
    ]);
    if (herr.error) throw herr.error;
    if (recib.error) throw recib.error;
    const asig = (herr.data ?? []) as any[];
    const items = (recib.data ?? []) as any[];
    const n = await nombres(empresaId, [...asig.map((a) => a.tecnico_id), ...items.map((i) => i.entregas_programadas.tecnico_id)]);
    const porTecnico = new Map<string, ACargoTecnico>();
    const de = (id: string) => {
      if (!porTecnico.has(id)) porTecnico.set(id, { tecnicoId: id, tecnicoNombre: n.get(id) ?? '', herramientas: [], recibido: [] });
      return porTecnico.get(id)!;
    };
    for (const a of asig) {
      de(a.tecnico_id).herramientas.push(aHerramientaResumen({ ...a.herramientas, asignaciones_herramienta: [a] }, n));
    }
    for (const i of items) {
      const e = i.entregas_programadas;
      de(e.tecnico_id).recibido.push({
        nombre: i.articulos?.nombre ?? i.descripcion ?? '', categoria: i.categoria, cantidad: Number(i.cantidad),
        unidad: i.articulos?.unidad ?? 'u', fecha: e.entregada_en, entregaId: e.id,
        reponerEl: reponerEl(e.entregada_en, i.articulos?.reposicion_dias ?? null),
      });
    }
    return ordenarACargo([...porTecnico.values()]);
  },

  async empresasGior() {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('empresas_gior');
    if (error) {
      if (error.code === '42501') return [];
      throw error;
    }
    return (data ?? []).map((f: any) => ({
      id: f.id, nombre: f.nombre, cuit: f.cuit, activo: f.activo, creadoEn: f.creado_en, personas: f.personas,
      administradores: f.administradores ?? [], invitados: f.invitados ?? [], version: f.version,
    }));
  },

  async altaEmpresa(d, administrador, urlBienvenida) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('alta_empresa', { p_nombre: d.nombre, p_cuit: d.cuit });
    if (error) return error.code === '23505' ? { ok: false, codigo: 'validacion', mensaje: error.message } : traducir(error);
    const { empresa, rol_administrador: rol } = data as { empresa: string; rol_administrador: string };
    if (!administrador) return { ok: true, datos: { id: empresa, invitacion: 'sin_invitar' } };
    const inv = await repositorioSupabase.invitarUsuario(
      empresa, { email: administrador.email, nombre: administrador.nombre, rolId: rol, locales: [] }, urlBienvenida,
    );
    if (!inv.ok) return { ok: true, datos: { id: empresa, invitacion: 'sin_invitar', aviso: inv.mensaje } };
    return { ok: true, datos: { id: empresa, invitacion: inv.datos.resultado === 'agregado' ? 'agregado' : 'invitado' } };
  },

  async rolAdministrador(empresaId) {
    const sb = await clienteServidor();
    // Por la plantilla y no por el nombre, que se puede cambiar (ADR 166).
    const { data: plantilla } = await sb.from('roles').select('id').eq('clave', 'administrador').maybeSingle();
    if (!plantilla) return null;
    const { data } = await sb.from('roles').select('id').eq('empresa_id', empresaId).eq('plantilla_origen_id', plantilla.id).eq('activo', true).maybeSingle();
    return (data?.id as string | undefined) ?? null;
  },

  async guardarEmpresa(id, d, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('empresas')
      .update({ nombre: d.nombre, cuit: d.cuit, activo: d.activo, version })
      .eq('id', id)
      .select('id')
      .maybeSingle();
    if (error) return traducir(error);
    if (!data) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para modificar esta empresa.' };
    return { ok: true };
  },

  async usuariosEmpresa(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('usuarios_empresa', { p_empresa: empresaId });
    if (error) {
      if (error.code === '42501') return [];
      throw error;
    }
    return (data ?? []).map((f: any) => ({
      membresiaId: f.membresia_id, usuarioId: f.usuario_id, nombre: f.nombre, apellido: f.apellido, email: f.email ?? '',
      rolId: f.rol_id, rolNombre: f.rol_nombre, locales: f.locales ?? [], activo: f.activo, ultimoIngreso: f.ultimo_ingreso,
      version: f.version, nombreUsuario: f.nombre_usuario ?? null, telefono: f.telefono ?? null, gestionable: !!f.gestionable,
      tecnicos: f.tecnicos ?? [],
    }));
  },

  async rolesAsignables(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('roles_asignables', { p_empresa: empresaId });
    if (error) {
      if (error.code === '42501') return [];
      throw error;
    }
    return (data ?? []).map((f: any) => ({ id: f.id, nombre: f.nombre, usaLocales: f.usa_locales }));
  },

  async invitacionesPendientes(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('invitaciones')
      .select('id, email, nombre, creado_en, version, roles (nombre)')
      .eq('empresa_id', empresaId)
      .eq('estado', 'pendiente')
      .order('creado_en', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((f: any) => ({
      id: f.id, email: f.email, nombre: f.nombre, rolNombre: f.roles?.nombre ?? '', creadoEn: f.creado_en, version: f.version,
    }));
  },

  async invitarUsuario(empresaId, d, urlBienvenida) {
    const sb = await clienteServidor();
    const { data, error } = await sb.functions.invoke('invitar', {
      body: {
        empresa: empresaId, email: d.email, nombre: d.nombre, apellido: d.apellido, telefono: d.telefono,
        nombreUsuario: d.nombreUsuario, canal: d.canal, rol: d.rolId, locales: d.locales, redirigirA: urlBienvenida,
        ...(d.canal === 'contrasena' ? { contrasena: d.contrasena } : {}),
      },
    });
    if (error) return errorDeFuncion(error);
    return {
      ok: true,
      datos: {
        resultado: data?.resultado === 'agregado' ? 'agregado' : data?.resultado === 'creado' ? 'creado' : 'invitado',
        usuarioId: typeof data?.usuarioId === 'string' ? data.usuarioId : null,
        ...(typeof data?.enlace === 'string' ? { enlace: data.enlace } : {}),
      },
    };
  },

  async ponerContrasena(empresaId, usuarioId, contrasena) {
    const sb = await clienteServidor();
    const { error } = await sb.functions.invoke('invitar', {
      body: { accion: 'contrasena', empresa: empresaId, usuario: usuarioId, contrasena },
    });
    if (error) return errorDeFuncion(error);
    return { ok: true };
  },

  async cambiarMail(empresaId, usuarioId, email) {
    const sb = await clienteServidor();
    const { error } = await sb.functions.invoke('invitar', { body: { accion: 'mail', empresa: empresaId, usuario: usuarioId, email } });
    if (error) return errorDeFuncion(error);
    return { ok: true };
  },

  async eliminarUsuario(empresaId, usuarioId) {
    const sb = await clienteServidor();
    const { error } = await sb.functions.invoke('invitar', { body: { accion: 'eliminar', empresa: empresaId, usuario: usuarioId } });
    if (error) return errorDeFuncion(error);
    return { ok: true };
  },

  async reenviarInvitacion(empresaId, usuarioId, urlBienvenida, canal = 'mail') {
    const sb = await clienteServidor();
    const { data, error } = await sb.functions.invoke('invitar', {
      body: { accion: 'reenviar', canal, empresa: empresaId, usuario: usuarioId, redirigirA: urlBienvenida },
    });
    if (error) return errorDeFuncion(error);
    return { ok: true, datos: typeof data?.enlace === 'string' ? { enlace: data.enlace } : {} };
  },

  async legajo(empresaId, usuarioId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('legajo', { p_empresa: empresaId, p_usuario: usuarioId });
    if (error) {
      if (error.code === '42501') return null;
      throw error;
    }
    if (!data) return null;
    const f = data as Record<string, any>;
    const t = (v: unknown) => (typeof v === 'string' ? v : '');
    let fotoUrl: string | null = null;
    if (f.foto) {
      const { data: firmada } = await sb.storage.from('fotos-perfil').createSignedUrl(f.foto, 3600);
      fotoUrl = firmada?.signedUrl ?? null;
    }
    const email = t(f.email);
    return {
      usuarioId: f.usuario_id, nombre: t(f.nombre), apellido: t(f.apellido), telefono: t(f.telefono),
      email: email.endsWith(SIN_MAIL) ? '' : email, nombreUsuario: t(f.nombre_usuario), rol: t(f.rol), activo: !!f.activo,
      ultimoIngreso: f.ultimo_ingreso ?? null, sector: t(f.sector), vehiculo: t(f.vehiculo),
      talleRemera: t(f.talle_remera), tallePantalon: t(f.talle_pantalon), talleCalzado: t(f.talle_calzado),
      talleCampera: t(f.talle_campera), especialidades: f.especialidades ?? [], fotoUrl, version: Number(f.version ?? 0),
    };
  },

  async guardarLegajo(empresaId, usuarioId, d, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_legajo', {
      p_empresa: empresaId, p_usuario: usuarioId, p_version: version,
      p_datos: {
        nombre: d.nombre, apellido: d.apellido, telefono: d.telefono, nombre_usuario: d.nombreUsuario,
        sector: d.sector, vehiculo: d.vehiculo, talle_remera: d.talleRemera, talle_pantalon: d.tallePantalon,
        talle_calzado: d.talleCalzado, talle_campera: d.talleCampera,
      },
    });
    if (error) return traducir(error);
    return { ok: true, datos: { version: Number(data) } };
  },

  async guardarFotoLegajo(empresaId, usuarioId, foto) {
    const sb = await clienteServidor();
    const bytes = new Uint8Array(await foto.arrayBuffer());
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const ruta = `${empresaId}/${usuarioId}/${crypto.randomUUID()}.jpg`;
    const { error: e1 } = await sb.storage.from('fotos-perfil').upload(ruta, bytes, { contentType: 'image/jpeg' });
    if (e1) return { ok: false, codigo: 'error', mensaje: 'No se pudo subir la foto. Probá con otra (JPG de menos de 1 MB).' };
    const { error } = await sb.rpc('guardar_foto_legajo', { p_empresa: empresaId, p_usuario: usuarioId, p_ruta: ruta, p_sha256: sha256 });
    if (error) return traducir(error);
    return { ok: true };
  },

  async proponerNombreUsuario(nombre, apellido) {
    const sb = await clienteServidor();
    const { data } = await sb.rpc('proponer_nombre_usuario', { p_nombre: nombre, p_apellido: apellido });
    return typeof data === 'string' ? data : '';
  },

  async sectoresLegajo(empresaId) {
    const sb = await clienteServidor();
    const { data } = await sb.rpc('sectores_legajo', { p_empresa: empresaId });
    return ((data ?? []) as unknown[]).map(String);
  },

  async cancelarInvitacion(_empresaId, id, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cancelar_invitacion', { p_invitacion: id, p_version: version });
    if (error) return traducir(error);
    return { ok: true };
  },

  async guardarMembresia(_empresaId, membresiaId, d, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_membresia', {
      p_membresia: membresiaId, p_rol: d.rolId, p_locales: d.locales, p_activo: d.activo, p_version: version,
      ...(d.tecnicos ? { p_tecnicos: d.tecnicos } : {}),
    });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async cambiarContrasena(actual, nueva) {
    const sb = await clienteServidor();
    const { data } = await sb.auth.getUser();
    const email = data.user?.email;
    if (!email) return { ok: false, codigo: 'credenciales', mensaje: 'Volvé a ingresar y probá de nuevo.' };
    // Se confirma la actual antes de cambiarla: con la sesión abierta sola no alcanza.
    const v = await sb.auth.signInWithPassword({ email, password: actual });
    if (v.error) return { ok: false, codigo: 'validacion', mensaje: 'La contraseña actual no es correcta.' };
    const { error } = await sb.auth.updateUser({ password: nueva });
    if (error) {
      return { ok: false, codigo: 'validacion', mensaje: error.code === 'weak_password' ? 'La contraseña es muy débil: usá al menos 8 caracteres.' : 'No pudimos guardar la contraseña. Probá de nuevo.' };
    }
    return { ok: true };
  },

  async definirContrasena(accessToken, refreshToken, contrasena) {
    const sb = await clienteServidor();
    const s = await sb.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    if (s.error) return { ok: false, codigo: 'credenciales', mensaje: 'El enlace venció o ya se usó. Pedí que te inviten de nuevo.' };
    const { error } = await sb.auth.updateUser({ password: contrasena });
    if (error) {
      return { ok: false, codigo: 'validacion', mensaje: error.code === 'weak_password' ? 'La contraseña es muy débil: usá al menos 8 caracteres.' : 'No pudimos guardar la contraseña. Probá de nuevo.' };
    }
    return { ok: true };
  },

  async preferenciasAvisos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('preferencias_avisos').select('tipo, activo').eq('empresa_id', empresaId);
    if (error) throw error;
    return Object.fromEntries((data ?? []).map((f: { tipo: string; activo: boolean }) => [f.tipo, f.activo]));
  },

  async guardarPreferenciasAvisos(empresaId, valores) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('guardar_preferencias_avisos', { p_empresa: empresaId, p_valores: valores });
    if (error) return traducir(error);
    return { ok: true, datos: undefined };
  },

  async conformidades(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('conformidades')
      .select(COLUMNAS_CONFORMIDAD)
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId)
      .order('hora_servidor', { ascending: false });
    if (error) throw error;
    return (data ?? []).map(aConformidad);
  },

  async cierreOrden(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('cierres_ot')
      .select(
        'id, comentario, firma_tecnico, motivo_sin_firma, creado_en, tecnico:usuarios!cierres_ot_tecnico_id_fkey (nombre, apellido), ' +
          'ot_materiales_usados (descripcion, unidad, cantidad, solicitud_item_id, orden)',
      )
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId)
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const f = data as any;
    return {
      tecnicoNombre: nombreCompleto(f.tecnico) ?? '',
      fecha: f.creado_en,
      comentario: f.comentario,
      firmaTecnico: f.firma_tecnico,
      motivoSinFirma: f.motivo_sin_firma,
      materiales: ((f.ot_materiales_usados ?? []) as any[])
        .sort((a, b) => a.orden - b.orden)
        .map((m) => ({ descripcion: m.descripcion, unidad: m.unidad, cantidad: Number(m.cantidad), deLoEntregado: !!m.solicitud_item_id })),
    };
  },

  async otParaConformidad(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('ot_para_conformidad', { p_ot: ordenId });
    if (error) throw error;
    const f = (data as any[] | null)?.[0];
    if (!f) return null;
    return { numero: f.numero, titulo: f.titulo, estado: f.estado, puedeFirmar: f.puede_firmar };
  },

  async visitaDelPedido(empresaId, ticketId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('visita_del_pedido', { p_ticket: ticketId });
    if (error) throw error;
    const f = (data as any[] | null)?.[0];
    if (!f) return null;
    return {
      otNumero: Number(f.ot_numero),
      estado: f.estado,
      programadaPara: f.programada_para,
      iniciadaEn: f.iniciada_en,
      finalizadaEn: f.finalizada_en,
      tecnicos: (f.tecnicos as string[] | null)?.filter(Boolean) ?? [],
    };
  },

  async contactosDelPedido(_empresaId, ticketId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('contactos_del_pedido', { p_ticket: ticketId });
    if (error) throw error;
    return ((data as any[] | null) ?? []).map((f) => ({ id: f.usuario_id, nombre: f.nombre || 'Sin nombre', telefono: f.telefono, referente: !!f.referente }));
  },

  async tecnicosDelLocal(_empresaId, localId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('tecnicos_del_local', { p_local: localId });
    if (error) throw error;
    return ((data as any[] | null) ?? []).map((f) => ({
      id: f.usuario_id,
      nombre: f.nombre || 'Sin nombre',
      telefono: f.telefono ?? null,
      referente: !!f.referente,
      especialidades: (f.especialidades as string[] | null) ?? [],
      estado: f.estado,
      turno: f.turno ?? null,
      horario: f.horario ?? null,
      desde: f.desde ?? null,
    }));
  },

  async proximasVisitasLocal(_empresaId, localId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('proximas_visitas_local', { p_local: localId });
    if (error) throw error;
    return ((data as any[] | null) ?? []).map((f) => ({
      otId: f.ot_id,
      otNumero: Number(f.ot_numero),
      titulo: f.titulo,
      tipo: f.tipo,
      estado: f.estado,
      programadaPara: f.programada_para ?? null,
      iniciadaEn: f.iniciada_en ?? null,
      tecnicos: (f.tecnicos as string[] | null)?.filter(Boolean) ?? [],
    }));
  },

  async clavePublicaAvisosWeb() {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('clave_publica_avisos_web');
    if (error) return null;
    return typeof data === 'string' && data ? data : null;
  },

  async registrarSuscripcionWeb(empresaId, s) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('registrar_suscripcion_web', { p_empresa: empresaId, p_endpoint: s.endpoint, p_p256dh: s.p256dh, p_auth: s.auth });
    if (error) return traducir(error);
    return { ok: true };
  },

  async quitarSuscripcionWeb(endpoint) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('quitar_suscripcion_web', { p_endpoint: endpoint });
    if (error) return traducir(error);
    return { ok: true };
  },

  async firmarConformidad(empresaId, ordenId, datos) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('firmar_conformidad', {
      p_ot: ordenId,
      p_nombre: datos.nombre,
      p_cargo: datos.cargo,
      p_conforme: datos.conforme,
      p_calificacion: datos.calificacion,
      p_comentario: datos.comentario,
      p_firma: datos.firmaEscrita ? null : datos.firma,
      p_firma_escrita: datos.firmaEscrita,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async documentos(empresaId, filtro = {}) {
    const sb = await clienteServidor();
    let q = sb.from('documentos').select(COLUMNAS_DOCUMENTO).eq('empresa_id', empresaId);
    if (filtro.localId) q = q.eq('local_id', filtro.localId);
    if (filtro.equipoId) q = q.eq('equipo_id', filtro.equipoId);
    if (filtro.vehiculoId) q = q.eq('vehiculo_id', filtro.vehiculoId);
    const { data, error } = await q.order('vence_en', { nullsFirst: false }).order('nombre');
    if (error) throw error;
    return (data ?? []).map(aDocumento);
  },

  async documento(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('documentos').select(COLUMNAS_DOCUMENTO).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? aDocumento(data) : null;
  },

  async guardarDocumento(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb
        .from('documentos')
        .insert({ empresa_id: empresaId, ...filaDocumento(datos) })
        .select('id')
        .single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb
      .from('documentos')
      .update({ ...filaDocumento(datos), version })
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar este documento.' };
    return { ok: true, datos: { id } };
  },

  async historial(empresaId, f) {
    const sb = await clienteServidor();
    // "Personas borradas" (informe 16/12): quien hizo el cambio ya no es parte de la empresa.
    let actuales: string[] = [];
    if (f.actorId === ACTOR_BORRADAS) {
      const { data, error } = await sb.rpc('personal_empresa', { p_empresa: empresaId });
      if (error) throw error;
      actuales = ((data ?? []) as Array<{ id: string }>).map((p) => p.id);
    }
    // Una página, y una fila más para saber si hay otra (ADR 158).
    const primera = ((f.pagina ?? 1) - 1) * POR_PAGINA_HISTORIAL;
    let q = sb
      .from('auditoria')
      .select('id, creado_en, accion, tabla, registro_id, actor_id, actor_tipo, datos_antes, datos_despues')
      .eq('empresa_id', empresaId)
      .gte('creado_en', inicioDia(f.desde))
      .lt('creado_en', inicioDia(sumarDias(f.hasta, 1)))
      .not('tabla', 'in', `(${TABLAS_OCULTAS.join(',')})`)
      .order('creado_en', { ascending: false })
      .order('id', { ascending: false })
      .range(primera, primera + POR_PAGINA_HISTORIAL);
    if (f.tabla) q = q.eq('tabla', f.tabla);
    if (f.actorId === ACTOR_SISTEMA) q = q.is('actor_id', null);
    else if (f.actorId === ACTOR_BORRADAS) {
      q = q.not('actor_id', 'is', null);
      if (actuales.length) q = q.not('actor_id', 'in', `(${actuales.join(',')})`);
    } else if (f.actorId) q = q.eq('actor_id', f.actorId);
    const { data, error } = await q;
    if (error) throw error;
    const filas = (data ?? []) as FilaAuditoria[];
    const { n, codigos } = await contextoHistorial(empresaId, filas);
    return filas.map((x) => aCambio(x, n, codigos));
  },

  async cambio(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('auditoria')
      .select('id, creado_en, accion, tabla, registro_id, actor_id, actor_tipo, datos_antes, datos_despues')
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const x = data as FilaAuditoria;
    const { n, codigos } = await contextoHistorial(empresaId, [x]);
    return { ...aCambio(x, n, codigos), antes: x.datos_antes, despues: x.datos_despues };
  },

  async tecnicosAuditoria(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('tecnicos_auditoria', { p_empresa: empresaId });
    if (error) throw error;
    return (data ?? []) as Array<{ id: string; nombre: string }>;
  },

  async auditorias(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('auditorias_herramienta')
      .select('id, tipo, mensaje, origen, vence_en, creado_en, creado_por, auditoria_respuestas (estado)')
      .eq('empresa_id', empresaId)
      .order('creado_en', { ascending: false })
      .limit(200);
    if (error) throw error;
    const n = await nombres(empresaId, (data ?? []).map((a) => a.creado_por as string | null));
    return (data ?? []).map((a: any) => aAuditoria(a, n));
  },

  async auditoria(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('auditorias_herramienta')
      .select('id, tipo, mensaje, origen, vence_en, creado_en, creado_por, auditoria_respuestas (estado)')
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const { data: resp, error: e2 } = await sb.from('auditoria_respuestas').select(COLUMNAS_RESPUESTA).eq('auditoria_id', id);
    if (e2) throw e2;
    const n = await nombres(empresaId, [data.creado_por as string | null, ...(resp ?? []).map((r: any) => r.tecnico_id)]);
    return {
      auditoria: aAuditoria(data, n),
      respuestas: (resp ?? []).map((r: any) => aRespuestaResumen(r, n)).sort((a, b) => a.tecnicoNombre.localeCompare(b.tecnicoNombre)),
    };
  },

  async misAuditorias(empresaId) {
    const sb = await clienteServidor();
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return [];
    const { data, error } = await sb
      .from('auditoria_respuestas')
      .select(COLUMNAS_RESPUESTA)
      .eq('empresa_id', empresaId)
      .eq('tecnico_id', u.user.id);
    if (error) throw error;
    const n = await nombres(empresaId, [u.user.id]);
    return (data ?? []).map((r: any) => aRespuestaResumen(r, n)).sort((a, b) => b.venceEn.localeCompare(a.venceEn));
  },

  async respuestaAuditoria(empresaId, id) {
    const sb = await clienteServidor();
    const { data: r, error } = await sb
      .from('auditoria_respuestas')
      .select(`${COLUMNAS_RESPUESTA}, lat, lng, precision_m, revisada_en`)
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!r) return null;
    const { data: items, error: e2 } = await sb.from('auditoria_items').select('*').eq('respuesta_id', id).order('es_nueva').order('descripcion');
    if (e2) throw e2;
    const filas = (items ?? []) as any[];
    // Foto anterior: la última aceptada de la misma herramienta del pañol, o la de lo declarado.
    const herr = filas.map((i) => i.herramienta_id).filter(Boolean);
    const decl = filas.map((i) => i.declarada_id).filter(Boolean);
    const anteriores = new Map<string, string>();
    if (herr.length > 0) {
      const { data: prev } = await sb
        .from('auditoria_items')
        .select('herramienta_id, foto_archivo_id, respondido_en')
        .in('herramienta_id', herr)
        .eq('revision', 'aceptada')
        .neq('respuesta_id', id)
        .not('foto_archivo_id', 'is', null)
        .order('respondido_en', { ascending: false });
      for (const x of prev ?? []) if (!anteriores.has(`h:${x.herramienta_id}`)) anteriores.set(`h:${x.herramienta_id}`, x.foto_archivo_id as string);
    }
    if (decl.length > 0) {
      const { data: prev } = await sb.from('herramientas_declaradas').select('id, foto_archivo_id').in('id', decl);
      for (const x of prev ?? []) if (x.foto_archivo_id) anteriores.set(`d:${x.id}`, x.foto_archivo_id as string);
    }
    const n = await nombres(empresaId, [(r as any).tecnico_id, ...filas.map((i) => i.prestada_a)]);
    return {
      ...aRespuestaResumen(r, n),
      lat: (r as any).lat === null ? null : Number((r as any).lat),
      lng: (r as any).lng === null ? null : Number((r as any).lng),
      precisionM: (r as any).precision_m === null ? null : Number((r as any).precision_m),
      revisadaEn: (r as any).revisada_en,
      items: filas.map((i) => ({
        id: i.id, descripcion: i.descripcion, esNueva: i.es_nueva, herramientaId: i.herramienta_id, declaradaId: i.declarada_id,
        modalidad: i.modalidad, estado: i.estado, situacion: i.situacion, prestadaA: i.prestada_a,
        prestadaANombre: i.prestada_a ? n.get(i.prestada_a) ?? null : null, confirmacionPrestamo: i.confirmacion_prestamo,
        fotoId: i.foto_archivo_id,
        fotoAnteriorId: anteriores.get(i.herramienta_id ? `h:${i.herramienta_id}` : `d:${i.declarada_id}`) ?? null,
        respondidoEn: i.respondido_en, lat: i.lat === null ? null : Number(i.lat), lng: i.lng === null ? null : Number(i.lng),
        revision: i.revision, notaRevision: i.nota_revision, version: i.version,
      })),
    };
  },

  async prestamosPorConfirmar(empresaId) {
    const sb = await clienteServidor();
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return [];
    const { data, error } = await sb
      .from('auditoria_items')
      .select('id, descripcion, foto_archivo_id, respondido_en, auditoria_respuestas (tecnico_id, estado)')
      .eq('empresa_id', empresaId)
      .eq('prestada_a', u.user.id)
      .eq('confirmacion_prestamo', 'pendiente');
    if (error) throw error;
    const filas = ((data ?? []) as any[]).filter((i) => i.auditoria_respuestas?.estado !== 'pendiente');
    const n = await nombres(empresaId, filas.map((i) => i.auditoria_respuestas?.tecnico_id));
    return filas.map((i) => ({
      itemId: i.id, descripcion: i.descripcion, deNombre: n.get(i.auditoria_respuestas?.tecnico_id) ?? '', fotoId: i.foto_archivo_id,
      respondidoEn: i.respondido_en,
    }));
  },

  async crearAuditoria(empresaId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('crear_auditoria', {
      p_empresa: empresaId, p_tecnicos: d.tecnicos, p_vence: d.venceEn, p_mensaje: d.mensaje,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async agregarItemAuditoria(_empresaId, respuestaId, descripcion, modalidad) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('agregar_item_auditoria', { p_respuesta: respuestaId, p_descripcion: descripcion, p_modalidad: modalidad });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async quitarItemAuditoria(_empresaId, itemId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('quitar_item_auditoria', { p_item: itemId });
    if (error) return traducir(error);
    return { ok: true, datos: null };
  },

  async responderItemAuditoria(_empresaId, itemId, d, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('responder_item_auditoria', {
      p_item: itemId, p_estado: d.estado, p_situacion: d.situacion, p_prestada_a: d.prestadaA, p_foto: d.fotoId,
      p_lat: d.lat, p_lng: d.lng, p_version: version,
    });
    if (error) return traducir(error);
    return { ok: true, datos: null };
  },

  async enviarAuditoria(_empresaId, respuestaId, u) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('enviar_auditoria', {
      p_respuesta: respuestaId, p_lat: u?.lat ?? null, p_lng: u?.lng ?? null, p_precision: u?.precision ?? null,
    });
    if (error) return traducir(error);
    return { ok: true, datos: null };
  },

  async confirmarPrestamoAuditoria(_empresaId, itemId, laTengo) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('confirmar_prestamo_auditoria', { p_item: itemId, p_la_tengo: laTengo });
    if (error) return traducir(error);
    return { ok: true, datos: null };
  },

  async revisarItemAuditoria(_empresaId, itemId, resultado, nota, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('revisar_item_auditoria', { p_item: itemId, p_resultado: resultado, p_nota: nota, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: null };
  },

  async programasAuditoria(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('auditoria_programas').select('*').eq('empresa_id', empresaId).order('nombre');
    if (error) throw error;
    return ((data ?? []) as any[]).map((p) => ({
      id: p.id, nombre: p.nombre, tecnicos: p.tecnicos ?? [], porMes: p.por_mes, horaDesde: p.hora_desde, horaHasta: p.hora_hasta,
      plazoHoras: p.plazo_horas, activo: p.activo, proximaEn: p.proxima_en, version: p.version,
    }));
  },

  async guardarProgramaAuditoria(empresaId, id, d, version) {
    const sb = await clienteServidor();
    const fila = {
      nombre: d.nombre, tecnicos: d.tecnicos, por_mes: d.porMes, hora_desde: d.horaDesde, hora_hasta: d.horaHasta,
      plazo_horas: d.plazoHoras, activo: d.activo,
    };
    if (id === null) {
      const { data, error } = await sb.from('auditoria_programas').insert({ empresa_id: empresaId, ...fila }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb.from('auditoria_programas').update({ ...fila, version }).eq('empresa_id', empresaId).eq('id', id).select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar esta auditoría programada.' };
    return { ok: true, datos: { id } };
  },

  async verificarCredencial(codigo) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(codigo)) return null;
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('verificar_credencial', { p_codigo: codigo }).maybeSingle();
    if (error) throw error;
    return (data as CredencialVerificada | null) ?? null;
  },

  async marca() {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('marca_sistema').maybeSingle();
    if (error || !data) return { nombre: MARCA_INICIAL, logoUrl: null, version: 0 };
    const m = data as { nombre: string; logo_ruta: string | null; version: number };
    return {
      nombre: m.nombre,
      logoUrl: urlMarca(m.logo_ruta),
      version: m.version,
    };
  },

  async guardarMarca(datos, version) {
    const sb = await clienteServidor();
    const { data: actual } = await sb.rpc('marca_sistema').maybeSingle();
    let ruta = datos.quitarLogo ? null : ((actual as { logo_ruta: string | null } | null)?.logo_ruta ?? null);
    if (datos.logo) {
      ruta = `sistema/${crypto.randomUUID()}.${TIPOS_ARCHIVO[datos.logo.tipoMime]}`;
      const { error } = await sb.storage.from('marca').upload(ruta, datos.logo.bytes, { contentType: datos.logo.tipoMime, upsert: false });
      if (error) return { ok: false, codigo: 'sin_permiso', mensaje: 'No se pudo subir el logo. Volvé a intentar.' };
    }
    const { data, error } = await sb.rpc('guardar_marca', { p_nombre: datos.nombre, p_logo_ruta: ruta, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async guardarImagen(destino, imagen) {
    const sb = await clienteServidor();
    if (destino.tipo === 'marca_local') return guardarLogoMarcaLocal(sb, destino.empresaId, destino.marca, imagen);
    const id = destino.tipo === 'empresa' ? destino.empresaId : destino.localId;
    let ruta: string | null = null;
    if (imagen) {
      ruta = `${destino.tipo}/${id}/${crypto.randomUUID()}.${TIPOS_ARCHIVO[imagen.tipoMime]}`;
      const { error } = await sb.storage.from('marca').upload(ruta, imagen.bytes, { contentType: imagen.tipoMime, upsert: false });
      if (error) return { ok: false, codigo: 'sin_permiso', mensaje: 'No se pudo subir la imagen. Revisá tu permiso y volvé a intentar.' };
    }
    const { data, error } =
      destino.tipo === 'empresa'
        ? await sb.from('empresas').update({ logo_ruta: ruta }).eq('id', id).select('id')
        : await sb.from('locales').update({ imagen_ruta: ruta }).eq('empresa_id', destino.empresaId).eq('id', id).select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return SIN_PERMISO_IMAGEN;
    return { ok: true, datos: null };
  },

  async logoMarca() {
    return null;
  },

  async archivos(empresaId, entidad, entidadId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('archivos')
      .select('id, nombre, tipo_mime, tamano, sha256, subido_por, creado_en')
      .eq('empresa_id', empresaId)
      .eq('entidad', entidad)
      .eq('entidad_id', entidadId)
      .order('creado_en', { ascending: false });
    if (error) throw error;
    const n = await nombres(empresaId, (data ?? []).map((a) => a.subido_por as string));
    return (data ?? []).map((a) => ({
      id: a.id as string, nombre: a.nombre as string, tipoMime: a.tipo_mime as string, tamano: a.tamano as number,
      sha256: a.sha256 as string, subidoPorNombre: n.get(a.subido_por as string) ?? null, creadoEn: a.creado_en as string,
    }));
  },

  async subirArchivo(empresaId, entidad, entidadId, archivo) {
    const sb = await clienteServidor();
    // Primero el archivo (la política de Storage mira la ruta), después el registro (que exige el archivo subido).
    const ruta = `${empresaId}/${entidad}/${entidadId}/${crypto.randomUUID()}.${TIPOS_ARCHIVO[archivo.tipoMime]}`;
    const { error: errorSubida } = await sb.storage
      .from('archivos')
      .upload(ruta, archivo.bytes, { contentType: archivo.tipoMime, upsert: false });
    if (errorSubida) return { ok: false, codigo: 'sin_permiso', mensaje: 'No se pudo subir el archivo. Revisá tu permiso y volvé a intentar.' };
    const { data, error } = await sb
      .from('archivos')
      .insert({
        empresa_id: empresaId, entidad, entidad_id: entidadId, ruta, nombre: archivo.nombre,
        tipo_mime: archivo.tipoMime, tamano: archivo.bytes.byteLength, sha256: archivo.sha256,
      })
      .select('id')
      .single();
    if (error) return traducir(error);
    return { ok: true, datos: { id: data.id as string } };
  },

  async abrirArchivo(empresaId, id) {
    const sb = await clienteServidor();
    const { data } = await sb.from('archivos').select('ruta, nombre, tipo_mime').eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (!data) return null;
    // URL firmada de 60 segundos: alcanza para abrirlo y no sirve para compartirlo. Un video se pide por partes
    // mientras se mira (y se adelanta), así que dura 15 minutos (ADR 135).
    const segundos = esVideo(data.tipo_mime as string) ? 15 * 60 : 60;
    const { data: firmada, error } = await sb.storage.from('archivos').createSignedUrl(data.ruta as string, segundos);
    if (error || !firmada) return null;
    return { tipo: 'url', url: firmada.signedUrl };
  },

  async registrarVideo(empresaId, ticketId, video) {
    if (!rutaVideoValida(video.ruta, empresaId, ticketId, video.tipoMime) || video.tamano < 1 || video.tamano > TAMANO_MAXIMO_VIDEO) {
      return { ok: false, codigo: 'validacion', mensaje: textos.mensajes.videoNoPermitido };
    }
    const sb = await clienteServidor();
    // La base solo lo registra si el archivo ya está en Storage y lo subió la misma persona (privado.archivo_subido).
    const { data, error } = await sb
      .from('archivos')
      .insert({
        empresa_id: empresaId, entidad: 'ticket', entidad_id: ticketId, ruta: video.ruta, nombre: video.nombre,
        tipo_mime: video.tipoMime, tamano: video.tamano, sha256: video.sha256,
      })
      .select('id')
      .single();
    if (error) return traducir(error);
    const id = data.id as string;
    // Revisar lo que quedó en Storage: los primeros bytes dicen el tipo real y Content-Range el tamaño total.
    let bien = false;
    const { data: firmada } = await sb.storage.from('archivos').createSignedUrl(video.ruta, 60);
    if (firmada) {
      try {
        const r = await fetch(firmada.signedUrl, { headers: { Range: 'bytes=0-63' }, cache: 'no-store' });
        const total = Number(/\/(\d+)$/.exec(r.headers.get('content-range') ?? '')?.[1] ?? r.headers.get('content-length'));
        const inicio = new Uint8Array(await r.arrayBuffer());
        bien = r.ok && detectarTipoVideo(inicio) === video.tipoMime && total === video.tamano;
      } catch {
        bien = false;
      }
    }
    if (!bien) {
      await sb.rpc('quitar_archivo', { p_archivo: id });
      return { ok: false, codigo: 'validacion', mensaje: textos.mensajes.videoNoPermitido };
    }
    return { ok: true, datos: { id } };
  },

  async quitarFoto(_empresaId, entidad, id) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('quitar_foto', { p_entidad: entidad, p_id: id });
    if (error) return traducir(error);
    return { ok: true };
  },

  async quitarArchivo(_empresaId, id) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('quitar_archivo', { p_archivo: id });
    if (error) return traducir(error);
    return { ok: true };
  },

  async eliminarSinUso(_empresaId, tipo, id) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('eliminar_sin_uso', { p_tipo: tipo, p_id: id });
    if (error) return traducir(error);
    return { ok: true };
  },

  async planes(empresaId) {
    const sb = await clienteServidor();
    const data = await todas((a, b) =>
      sb
        .from('planes_mantenimiento')
        .select(COLUMNAS_PLAN)
        .eq('empresa_id', empresaId)
        .order('activo', { ascending: false })
        .order('proxima_fecha')
        .order('id')
        .range(a, b),
    );
    return data.map(aPlan);
  },

  async usosFormulario(empresaId, formularioId) {
    const sb = await clienteServidor();
    const [planes, ordenes] = await Promise.all([
      todas((a, b) =>
        sb.from('planes_mantenimiento').select(COLUMNAS_PLAN).eq('empresa_id', empresaId).eq('formulario_id', formularioId).order('id').range(a, b),
      ),
      sb
        .from('ot_formularios')
        .select('ordenes_trabajo!inner (id, numero, titulo, estado, locales (nombre))')
        .eq('empresa_id', empresaId)
        .eq('formulario_id', formularioId)
        .in('ordenes_trabajo.estado', ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'])
        .limit(200),
    ]);
    if (ordenes.error) throw ordenes.error;
    return {
      planes: planes.map(aPlan).map((p) => ({ id: p.id, titulo: p.titulo, localNombre: p.localNombre, equipoNombre: p.equipoNombre, activo: p.activo })),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ordenes: (ordenes.data ?? []).map((f: any) => ({
        id: f.ordenes_trabajo.id,
        numero: f.ordenes_trabajo.numero,
        titulo: f.ordenes_trabajo.titulo,
        localNombre: f.ordenes_trabajo.locales?.nombre ?? '',
        estado: f.ordenes_trabajo.estado,
      })).sort((x: { numero: number }, y: { numero: number }) => y.numero - x.numero),
    };
  },

  async plan(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('planes_mantenimiento').select(COLUMNAS_PLAN).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? aPlan(data) : null;
  },

  async guardarPlan(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    if (id === null) {
      const { data, error } = await sb
        .from('planes_mantenimiento')
        .insert({ empresa_id: empresaId, ...filaPlan(datos) })
        .select('id')
        .single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb
      .from('planes_mantenimiento')
      .update({ ...filaPlan(datos), version })
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .select('id');
    if (error) return traducir(error);
    if (!data || data.length === 0) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para editar este plan.' };
    return { ok: true, datos: { id } };
  },

  async crearPlanes(empresaId, lista) {
    if (lista.length === 0) return { ok: true, datos: { creados: 0 } };
    const sb = await clienteServidor();
    // Un solo insert: si una fila falla (permiso, validación), no se crea ninguna.
    const { data, error } = await sb
      .from('planes_mantenimiento')
      .insert(lista.map((d) => ({ empresa_id: empresaId, ...filaPlan(d) })))
      .select('id');
    if (error) return traducir(error);
    return { ok: true, datos: { creados: data?.length ?? 0 } };
  },

  async generarPreventivas(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('generar_ot_preventivas', { p_empresa: empresaId });
    if (error) return traducir(error);
    return { ok: true, datos: { creadas: data as number } };
  },

  async formulariosOrden(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('ot_formularios')
      .select('id, formulario_id, formularios (nombre), formulario_versiones (numero, definicion)')
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId)
      .order('creado_en');
    if (error) throw error;
    const filas = (data ?? []) as unknown as Array<{
      id: string;
      formulario_id: string;
      formularios: { nombre: string } | null;
      formulario_versiones: { numero: number; definicion: DefinicionFormulario } | null;
    }>;
    if (filas.length === 0) return [];
    const { data: resp, error: e2 } = await sb
      .from('respuestas_formulario')
      .select('id, ot_formulario_id, estado, valores, no_conforme, campos_no_conformes, enviada_en, enviada_por, actualizado_en, version')
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId);
    if (e2) throw e2;
    const mapa = await nombres(empresaId, (resp ?? []).map((r) => r.enviada_por as string | null));
    const porVinculo = new Map((resp ?? []).map((r) => [r.ot_formulario_id as string, r]));
    return filas.map((f): FormularioOrden => {
      const r = porVinculo.get(f.id);
      return {
        id: f.id,
        formularioId: f.formulario_id,
        nombre: f.formularios?.nombre ?? '',
        versionNumero: f.formulario_versiones?.numero ?? 1,
        definicion: f.formulario_versiones?.definicion ?? { version_esquema: 1, secciones: [] },
        respuesta: r
          ? {
              id: r.id as string,
              estado: r.estado as EstadoRespuesta,
              valores: r.valores as Valores,
              noConforme: r.no_conforme as boolean,
              camposNoConformes: r.campos_no_conformes as string[],
              enviadaEn: r.enviada_en as string | null,
              enviadaPor: mapa.get(r.enviada_por as string) ?? null,
              actualizadoEn: r.actualizado_en as string,
              version: r.version as number,
            }
          : null,
      };
    });
  },

  async formulariosRecorrida(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('formularios_recorrida', { p_empresa: empresaId });
    if (error) throw error;
    return ((data ?? []) as Array<{ id: string; nombre: string }>).map((f) => ({ id: f.id, nombre: f.nombre }));
  },

  async eliminarRecorrida(_empresaId, ordenId, version) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('eliminar_recorrida', { p_ot: ordenId, p_version: version });
    if (error) return traducir(error);
    return { ok: true };
  },

  async iniciarRecorrida(_empresaId, localId, formularioId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('iniciar_recorrida', { p_local: localId, p_formulario: formularioId });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async ticketsRelevados(empresaId, ordenId) {
    const sb = await clienteServidor();
    const { data: resp, error: e1 } = await sb
      .from('respuestas_formulario')
      .select('id')
      .eq('empresa_id', empresaId)
      .eq('ot_id', ordenId);
    if (e1) throw e1;
    const ids = (resp ?? []).map((r) => r.id as string);
    if (ids.length === 0) return [];
    const { data, error } = await sb
      .from('tickets')
      .select('id, numero, titulo, estado, equipos (nombre)')
      .eq('empresa_id', empresaId)
      .in('respuesta_id', ids)
      .order('numero');
    if (error) throw error;
    return ((data ?? []) as unknown as Array<{
      id: string;
      numero: number;
      titulo: string;
      estado: EstadoTicket;
      equipos: { nombre: string } | null;
    }>).map((t) => ({ id: t.id, numero: t.numero, titulo: t.titulo, estado: t.estado, equipoNombre: t.equipos?.nombre ?? null }));
  },

  async guardarRespuesta(_empresaId, otFormularioId, datos, enviar, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('guardar_respuesta_formulario', {
      p_ot_formulario: otFormularioId,
      p_valores: datos.valores,
      p_no_conforme: datos.noConforme,
      p_campos_no_conformes: datos.camposNoConformes,
      p_enviar: enviar,
      ...(version === null ? {} : { p_version: version }),
    });
    if (error) return traducir(error);
    return { ok: true, datos: { version: data as number } };
  },

  async tecnicos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('tecnicos_empresa', { p_empresa: empresaId });
    if (error) throw error;
    return (data ?? []) as Array<{ id: string; nombre: string }>;
  },

  async personal(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('personal_empresa', { p_empresa: empresaId });
    if (error) throw error;
    return ((data ?? []) as Array<{ id: string; nombre: string; es_tecnico: boolean }>).map((p) => ({
      id: p.id,
      nombre: p.nombre,
      esTecnico: p.es_tecnico,
    }));
  },

  async tecnicosDetalle(empresaId) {
    const sb = await clienteServidor();
    const [personal, esp, loc] = await Promise.all([
      sb.rpc('personal_empresa', { p_empresa: empresaId }),
      sb.from('tecnico_especialidades').select('usuario_id, area_gestion_id').eq('empresa_id', empresaId),
      sb.from('tecnico_locales').select('usuario_id, local_id').eq('empresa_id', empresaId),
    ]);
    if (personal.error) throw personal.error;
    if (esp.error) throw esp.error;
    if (loc.error) throw loc.error;
    const personas = ((personal.data ?? []) as Array<{ id: string; nombre: string; es_tecnico: boolean }>).filter((p) => p.es_tecnico);
    return personas.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      especialidades: (esp.data ?? []).filter((x) => x.usuario_id === p.id).map((x) => x.area_gestion_id as string),
      locales: (loc.data ?? []).filter((x) => x.usuario_id === p.id).map((x) => x.local_id as string),
    }));
  },

  async guardarPerfilTecnico(empresaId, usuarioId, especialidades, locales) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('guardar_perfil_tecnico', {
      p_empresa: empresaId, p_usuario: usuarioId, p_especialidades: especialidades, p_locales: locales,
    });
    if (error) return traducir(error);
    return { ok: true };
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

  async turnos(empresaId, desde, hasta, usuarioId) {
    const sb = await clienteServidor();
    // Quien ve toda la empresa ve el borrador; el resto, lo publicado (ADR 147).
    const { data, error } = await sb.rpc('turnos_visibles', {
      p_empresa: empresaId, p_desde: desde, p_hasta: hasta, p_usuario: usuarioId ?? null,
    });
    if (error) throw error;
    const filas = ((data ?? []) as Array<Record<string, unknown>>).map((f) => ({
      ...f,
      areas_gestion: f.area_nombre ? { nombre: f.area_nombre } : null,
    }));
    return conNombres(sb, empresaId, filas);
  },

  async turno(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('turnos').select(COLUMNAS_TURNO).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? (await conNombres(sb, empresaId, [data]))[0] ?? null : null;
  },

  async guardarTurno(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const fila = {
      usuario_id: datos.usuarioId, tipo: datos.tipo, inicio: datos.inicio, fin: datos.fin,
      area_gestion_id: datos.areaId, nota: datos.nota,
    };
    if (id === null) {
      const { data, error } = await sb.from('turnos').insert({ ...fila, empresa_id: empresaId }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb.from('turnos').update({ ...fila, version }).eq('id', id).eq('empresa_id', empresaId).select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true, datos: { id } };
  },

  async borrarTurno(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('turnos').delete().eq('id', id).eq('empresa_id', empresaId).select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true };
  },

  async fichasTurno(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('fichas_turno')
      .select('id, nombre, sigla, color, tipo, hora_desde, hora_hasta, orden, activo, version')
      .eq('empresa_id', empresaId)
      .order('orden')
      .order('nombre');
    if (error) throw error;
    const hora = (h: unknown) => (h ? String(h).slice(0, 5) : null);
    return (data ?? []).map((f) => ({
      id: f.id as string,
      nombre: f.nombre as string,
      sigla: f.sigla as string,
      color: f.color as string,
      tipo: f.tipo as TipoTurno,
      horaDesde: hora(f.hora_desde),
      horaHasta: hora(f.hora_hasta),
      orden: f.orden as number,
      activo: f.activo as boolean,
      version: f.version as number,
    }));
  },

  async guardarFichaTurno(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const fila = {
      nombre: datos.nombre, sigla: datos.sigla, color: datos.color, tipo: datos.tipo,
      hora_desde: datos.horaDesde, hora_hasta: datos.horaHasta, activo: datos.activo,
    };
    if (id === null) {
      const { data: ultima } = await sb.from('fichas_turno').select('orden').eq('empresa_id', empresaId).order('orden', { ascending: false }).limit(1);
      const orden = ((ultima?.[0]?.orden as number | undefined) ?? 0) + 1;
      const { data, error } = await sb.from('fichas_turno').insert({ ...fila, orden, empresa_id: empresaId }).select('id').single();
      if (error) return traducir(error);
      return { ok: true, datos: { id: data.id as string } };
    }
    const { data, error } = await sb.from('fichas_turno').update({ ...fila, version }).eq('id', id).eq('empresa_id', empresaId).eq('version', version).select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'conflicto', mensaje: 'Alguien la cambió recién: recargá la página.' };
    return { ok: true, datos: { id } };
  },

  async asignarFichaTurno(empresaId, usuarioId, fecha, fichaId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('asignar_ficha_turno', { p_empresa: empresaId, p_usuario: usuarioId, p_fecha: fecha, p_ficha: fichaId });
    if (error) return traducir(error);
    return { ok: true };
  },

  async turnosPorPublicar(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('turnos_por_publicar', { p_empresa: empresaId });
    if (error) throw error;
    const d = (data ?? {}) as { cambios?: number; personas?: number; ultima?: string | null; ultima_por?: string | null };
    return { cambios: d.cambios ?? 0, personas: d.personas ?? 0, ultima: d.ultima ?? null, ultimaPor: d.ultima_por ?? null };
  },

  async publicarTurnos(empresaId) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('publicar_turnos', { p_empresa: empresaId });
    if (error) return traducir(error);
    const d = (data ?? {}) as { cambios?: number; personas?: number };
    return { ok: true, datos: { cambios: d.cambios ?? 0, personas: d.personas ?? 0 } };
  },

  async tickets(empresaId, filtro = {}) {
    const sb = await clienteServidor();
    const data = await todas((a, b) => {
      let q = sb.from('tickets').select(COLUMNAS_TICKET).eq('empresa_id', empresaId);
      if (filtro.estados) q = q.in('estado', [...filtro.estados]);
      if (filtro.localId) q = q.eq('local_id', filtro.localId);
      if (filtro.equipoId) q = q.eq('equipo_id', filtro.equipoId);
      if (filtro.otId) q = q.eq('ot_id', filtro.otId);
      if (filtro.creadosDesde) q = q.gte('creado_en', filtro.creadosDesde);
      if (filtro.creadosHasta) q = q.lt('creado_en', filtro.creadosHasta);
      return q.order('numero', { ascending: false }).range(a, b);
    });
    const filas = data as unknown as Array<Record<string, unknown>>;
    const n = await nombres(empresaId, filas.map((f) => f.creado_por as string | null));
    const numeros = await numerosDeTickets(sb, empresaId, filas);
    return filas.map((f) => aTicket(f, n, numeros));
  },

  async ticket(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('tickets').select(COLUMNAS_TICKET).eq('empresa_id', empresaId).eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const fila = data as unknown as Record<string, unknown>;
    return aTicket(fila, await nombres(empresaId, [fila.creado_por as string | null]), await numerosDeTickets(sb, empresaId, [fila]));
  },

  async crearTicket(empresaId, datos) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('tickets')
      .insert({
        empresa_id: empresaId, local_id: datos.localId, equipo_id: datos.equipoId, area_gestion_id: datos.areaId,
        titulo: datos.titulo, descripcion: datos.descripcion, urgencia: datos.urgencia, atencion: datos.atencion ?? 'programada',
        ...(datos.reporte ? {
          sintomas: datos.reporte.sintomas, peligros: datos.reporte.peligros, funciona: datos.reporte.funciona,
          afecta_venta: datos.reporte.afectaVenta, desde: datos.reporte.desde, horario: datos.reporte.horario,
          horario_detalle: datos.reporte.horarioDetalle, contacto_nombre: datos.reporte.contactoNombre,
          contacto_telefono: datos.reporte.contactoTelefono,
        } : {}),
      })
      .select('id')
      .single();
    if (error) return traducir(error);
    return { ok: true, datos: { id: data.id as string } };
  },

  async clasificarTicket(empresaId, id, datos, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('tickets')
      .update({
        area_gestion_id: datos.areaId, urgencia: datos.urgencia, titulo: datos.titulo, descripcion: datos.descripcion,
        ...(datos.atencion ? { atencion: datos.atencion } : {}), version,
      })
      .eq('id', id)
      .eq('empresa_id', empresaId)
      .select('id');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true };
  },

  async cambiarEstadoTicket(_empresaId, id, estadoNuevo, motivo, version, unidoA = null) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('cambiar_estado_ticket', {
      p_ticket: id, p_estado: estadoNuevo, p_motivo: motivo, p_version: version, p_unido_a: unidoA,
    });
    if (error) return traducir(error);
    return { ok: true };
  },

  async trabajoDeOrdenes(empresaId, desde, hasta) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('trabajo_de_ordenes', { p_empresa: empresaId, p_desde: desde, p_hasta: hasta });
    if (error) throw error;
    return (data ?? {}) as Record<string, number>;
  },

  async agregarFormulariosOrden(empresaId, ordenId, formularioIds) {
    const sb = await clienteServidor();
    // La versión publicada la pone la base (privado.validar_vinculo_ot), igual que en crear_orden_trabajo().
    const { error } = await sb
      .from('ot_formularios')
      .insert(formularioIds.map((f) => ({ empresa_id: empresaId, ot_id: ordenId, formulario_id: f, formulario_version_id: f })));
    if (error) return traducir(error);
    return { ok: true };
  },

  async convertirTicketEnOt(_empresaId, id, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('convertir_ticket_en_ot', { p_ticket: id, p_version: version });
    if (error) return traducir(error);
    return { ok: true, datos: { otId: data as string } };
  },

  async sumarTicketsAOt(_empresaId, ticketIds, otId, titulo) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('sumar_tickets_a_ot', { p_tickets: ticketIds, p_ot: otId, p_titulo: titulo ?? null });
    if (error) return traducir(error);
    return { ok: true, datos: { otId: data as string } };
  },

  async mensajesTicket(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('ticket_mensajes')
      .select('id, autor_id, autor_tipo, texto, creado_en')
      .eq('empresa_id', empresaId)
      .eq('ticket_id', id)
      .order('creado_en');
    if (error) throw error;
    const filas = data ?? [];
    const n = await nombres(empresaId, filas.map((f) => f.autor_id as string | null));
    return filas.map((f) => ({
      id: f.id as string,
      autorNombre: n.get(f.autor_id as string) ?? '',
      autorTipo: f.autor_tipo as MensajeTicket['autorTipo'],
      texto: f.texto as string,
      creadoEn: f.creado_en as string,
    }));
  },

  async enviarMensajeTicket(empresaId, id, texto) {
    const sb = await clienteServidor();
    const { error } = await sb.from('ticket_mensajes').insert({ empresa_id: empresaId, ticket_id: id, texto });
    if (error) return traducir(error);
    return { ok: true };
  },

  async propuestasIa(empresaId, ticketId) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('propuestas_ia')
      .select('id, ticket_id, estado, area_gestion_id, urgencia, atencion, tecnico_id, borrador, justificacion, modelo, creado_en, creado_por, resuelto_en, areas_gestion(nombre)')
      .eq('empresa_id', empresaId)
      .eq('ticket_id', ticketId)
      .order('creado_en', { ascending: false })
      .limit(10);
    if (error) throw error;
    const filas = data ?? [];
    const n = await nombres(empresaId, filas.flatMap((f) => [f.creado_por as string | null, f.tecnico_id as string | null]));
    return filas.map((f) => ({
      id: f.id as string,
      ticketId: f.ticket_id as string,
      estado: f.estado as PropuestaIa['estado'],
      areaId: (f.area_gestion_id as string | null) ?? null,
      areaNombre: (f.areas_gestion as unknown as { nombre: string } | null)?.nombre ?? null,
      urgencia: (f.urgencia as PropuestaIa['urgencia']) ?? null,
      atencion: (f.atencion as PropuestaIa['atencion']) ?? null,
      tecnicoId: (f.tecnico_id as string | null) ?? null,
      tecnicoNombre: f.tecnico_id ? (n.get(f.tecnico_id as string) ?? null) : null,
      borrador: (f.borrador as string | null) ?? null,
      justificacion: f.justificacion as string,
      modelo: f.modelo as string,
      creadoEn: f.creado_en as string,
      creadoPorNombre: n.get(f.creado_por as string) ?? '',
      resueltoEn: (f.resuelto_en as string | null) ?? null,
    }));
  },

  async registrarPropuestaIa(_empresaId, ticketId, d) {
    const sb = await clienteServidor();
    const { data, error } = await sb.rpc('registrar_propuesta_ia', {
      p_ticket: ticketId, p_area: d.areaId, p_urgencia: d.urgencia, p_atencion: d.atencion, p_tecnico: d.tecnicoId,
      p_borrador: d.borrador, p_justificacion: d.justificacion, p_modelo: d.modelo,
    });
    if (error) return traducir(error);
    return { ok: true, datos: { id: data as string } };
  },

  async resolverPropuestaIa(_empresaId, id, aplicada) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('resolver_propuesta_ia', { p_propuesta: id, p_aplicada: aplicada });
    if (error) return traducir(error);
    return { ok: true };
  },

  async preferencia(clave, empresaId) {
    const sb = await clienteServidor();
    let consulta = sb.from('preferencias_usuario').select('valor').eq('clave', clave);
    consulta = empresaId ? consulta.eq('empresa_id', empresaId) : consulta.is('empresa_id', null);
    const { data } = await consulta.maybeSingle();
    return data?.valor ?? null;
  },

  async guardarPreferencia(clave, valor, empresaId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('guardar_preferencia', { p_clave: clave, p_valor: valor, p_empresa: empresaId });
    if (error) console.error('No se pudo guardar la preferencia', error);
  },

  async reportarError(r) {
    try {
      const sb = await clienteServidor();
      const { error } = await sb.rpc('reportar_error', {
        p_origen: r.origen, p_mensaje: r.mensaje, p_pila: r.pila, p_ruta: r.ruta, p_version: r.version,
        p_dispositivo: r.dispositivo, p_empresa: r.empresaId, p_ocurrido_en: r.ocurridoEn,
      });
      if (error) console.error('No se pudo reportar el error', error.message);
    } catch (e) {
      console.error('No se pudo reportar el error', e);
    }
  },

  async gruposErrores() {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('errores_grupos').select(COLUMNAS_GRUPO_ERROR).order('ultima_vez', { ascending: false }).limit(500);
    if (error) throw error;
    return (data ?? []).map(aGrupoError);
  },

  async grupoError(id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('errores_grupos').select(COLUMNAS_GRUPO_ERROR).eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const { data: casos, error: e2 } = await sb
      .from('errores_sistema')
      .select('id, mensaje, pila, ruta, version_sis, dispositivo, ocurrido_en')
      .eq('grupo_id', id)
      .order('ocurrido_en', { ascending: false })
      .limit(20);
    if (e2) throw e2;
    return {
      grupo: aGrupoError(data),
      casos: (casos ?? []).map(
        (c): CasoError => ({
          id: c.id as string,
          mensaje: c.mensaje as string,
          pila: c.pila as string | null,
          ruta: c.ruta as string | null,
          versionSistema: c.version_sis as string | null,
          dispositivo: c.dispositivo as string | null,
          ocurridoEn: c.ocurrido_en as string,
        }),
      ),
    };
  },

  async cambiarEstadoError(id, d, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('errores_grupos')
      .update({ estado: d.estado, nota: d.nota, issue_numero: d.issueNumero, version })
      .eq('id', id)
      .select('version');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true, datos: { version: data[0]!.version as number } };
  },
};

const COLUMNAS_GRUPO_ERROR = 'id, origen, mensaje, cantidad, primera_vez, ultima_vez, ultima_version, estado, issue_numero, nota, version';

function aGrupoError(g: Record<string, unknown>): GrupoError {
  return {
    id: g.id as string,
    origen: g.origen as GrupoError['origen'],
    mensaje: g.mensaje as string,
    cantidad: Number(g.cantidad),
    primeraVez: g.primera_vez as string,
    ultimaVez: g.ultima_vez as string,
    ultimaVersion: g.ultima_version as string | null,
    estado: g.estado as GrupoError['estado'],
    issueNumero: g.issue_numero === null ? null : Number(g.issue_numero),
    nota: g.nota as string | null,
    version: g.version as number,
  };
}
