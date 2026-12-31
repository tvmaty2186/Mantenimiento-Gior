import 'server-only';
import { esSinHora, estadoDocumento, textoFrecuencia, type CodigoPermiso } from '@gior/shared';
import type { Repositorio } from '@/lib/datos';
import {
  CATEGORIA_ARTICULO,
  CATEGORIA_DOCUMENTO,
  ESTADO_DOCUMENTO,
  ESTADO_EQUIPO,
  ESTADO_ORDEN,
  ESTADO_TICKET,
  TIPO_TICKET,
  PRIORIDAD_ORDEN,
  codigoOrden,
  codigoTicket,
  estadoStock,
} from '@/componentes/estados';
import { diaDe } from '@/lib/fechas';

/** Valor de una celda: los días y las horas van como fecha de Excel (se pueden ordenar y filtrar). */
export type Celda = string | number | { dia: string } | { hora: string } | null;

export interface ColumnaExportar<T> {
  titulo: string;
  valor: (fila: T) => Celda;
  ancho?: number;
}

interface Exportacion<T> {
  nombre: string;
  /** Alcanza con uno: el repositorio (y RLS) devuelve solo lo que el usuario puede ver. */
  permisos: CodigoPermiso[];
  cargar: (repo: Repositorio, empresaId: string) => Promise<T[]>;
  columnas: ColumnaExportar<T>[];
}

const dia = (v: string | null): Celda => (v ? { dia: v } : null);
const hora = (v: string | null): Celda => (v ? { hora: v } : null);
/** OT sin hora (ADR 133): va como día, sin las 00:00. */
const programada = (v: string | null): Celda => (v ? (esSinHora(v) ? { dia: diaDe(v) } : { hora: v }) : null);

function definir<T>(e: Exportacion<T>) {
  return e as unknown as Exportacion<unknown>;
}

/** Listados que se pueden bajar a Excel (ADR 024). La clave es la que va en la URL. */
export const EXPORTACIONES: Record<string, Exportacion<unknown>> = {
  ordenes: definir({
    nombre: 'ordenes-de-trabajo',
    permisos: ['ordenes.ver'],
    cargar: (repo, empresa) => repo.ordenes(empresa),
    columnas: [
      { titulo: 'OT', valor: (o) => codigoOrden(o.numero), ancho: 12 },
      { titulo: 'Título', valor: (o) => o.titulo, ancho: 36 },
      { titulo: 'Tipo', valor: (o) => (o.tipo === 'preventiva' ? 'Preventiva' : 'Correctiva') },
      { titulo: 'Estado', valor: (o) => ESTADO_ORDEN[o.estado].texto },
      { titulo: 'Prioridad', valor: (o) => PRIORIDAD_ORDEN[o.prioridad].texto },
      { titulo: 'Local', valor: (o) => o.localNombre, ancho: 22 },
      { titulo: 'Especialidad', valor: (o) => o.areaNombre },
      { titulo: 'Técnicos', valor: (o) => o.tecnicos.join(', '), ancho: 28 },
      { titulo: 'Proveedor', valor: (o) => o.proveedor, ancho: 24 },
      { titulo: 'Programada', valor: (o) => programada(o.programadaPara), ancho: 18 },
      { titulo: 'Vence', valor: (o) => hora(o.venceEn), ancho: 18 },
      { titulo: 'Creada', valor: (o) => hora(o.creadoEn), ancho: 18 },
    ],
  }),
  tickets: definir({
    nombre: 'tickets',
    permisos: ['tickets.ver'],
    cargar: (repo, empresa) => repo.tickets(empresa),
    columnas: [
      { titulo: 'Ticket', valor: (t) => codigoTicket(t.numero), ancho: 12 },
      { titulo: 'Tipo', valor: (t) => TIPO_TICKET[t.tipo] },
      { titulo: 'Título', valor: (t) => t.titulo, ancho: 36 },
      { titulo: 'Estado', valor: (t) => ESTADO_TICKET[t.estado].texto },
      { titulo: 'Urgencia', valor: (t) => PRIORIDAD_ORDEN[t.urgencia].texto },
      { titulo: 'Local', valor: (t) => t.localNombre, ancho: 22 },
      { titulo: 'Equipo', valor: (t) => t.equipoNombre, ancho: 24 },
      { titulo: 'Especialidad', valor: (t) => t.areaNombre },
      { titulo: 'Creado por', valor: (t) => t.creadoPorNombre, ancho: 22 },
      { titulo: 'Creado', valor: (t) => hora(t.creadoEn), ancho: 18 },
      { titulo: 'OT', valor: (t) => (t.otNumero !== null ? codigoOrden(t.otNumero) : null), ancho: 12 },
    ],
  }),
  documentos: definir({
    nombre: 'documentos',
    permisos: ['documentos.ver', 'documentos.administrar'],
    cargar: (repo, empresa) => repo.documentos(empresa),
    columnas: [
      { titulo: 'Nombre', valor: (d) => d.nombre, ancho: 34 },
      { titulo: 'Estado', valor: (d) => ESTADO_DOCUMENTO[estadoDocumento(d.venceEn, d.avisoDias, diaDe(new Date()))].texto },
      { titulo: 'Vence', valor: (d) => dia(d.venceEn), ancho: 12 },
      { titulo: 'Categoría', valor: (d) => CATEGORIA_DOCUMENTO[d.categoria] },
      { titulo: 'Local', valor: (d) => d.localNombre ?? (d.vehiculoNombre ? null : 'Toda la empresa'), ancho: 22 },
      { titulo: 'Equipo', valor: (d) => d.equipoNombre, ancho: 24 },
      { titulo: 'Vehículo', valor: (d) => d.vehiculoNombre, ancho: 20 },
      { titulo: 'Número', valor: (d) => d.numero },
      { titulo: 'Emitido', valor: (d) => dia(d.emitidoEn), ancho: 12 },
      { titulo: 'En uso', valor: (d) => (d.activo ? 'Sí' : 'No') },
      { titulo: 'Enlace', valor: (d) => d.enlace, ancho: 40 },
    ],
  }),
  planes: definir({
    nombre: 'planes-preventivos',
    permisos: ['planes.ver', 'planes.administrar'],
    cargar: (repo, empresa) => repo.planes(empresa),
    columnas: [
      { titulo: 'Plan', valor: (p) => p.titulo, ancho: 36 },
      { titulo: 'Local', valor: (p) => p.localNombre, ancho: 22 },
      { titulo: 'Equipo', valor: (p) => p.equipoNombre, ancho: 24 },
      { titulo: 'Frecuencia', valor: (p) => textoFrecuencia(p.frecuencia, p.cada), ancho: 18 },
      { titulo: 'Próxima fecha', valor: (p) => dia(p.proximaFecha), ancho: 14 },
      { titulo: 'Activo', valor: (p) => (p.activo ? 'Sí' : 'No') },
      { titulo: 'Prioridad', valor: (p) => PRIORIDAD_ORDEN[p.prioridad].texto },
      { titulo: 'Especialidad', valor: (p) => p.areaNombre },
      { titulo: 'Formulario', valor: (p) => p.formularioNombre, ancho: 28 },
      { titulo: 'OT generadas', valor: (p) => p.generadas },
    ],
  }),
  stock: definir({
    nombre: 'stock',
    permisos: ['stock.ver'],
    cargar: (repo, empresa) => repo.articulos(empresa),
    columnas: [
      { titulo: 'Código', valor: (a) => a.codigo, ancho: 14 },
      { titulo: 'Artículo', valor: (a) => a.nombre, ancho: 30 },
      { titulo: 'Estado', valor: (a) => (a.activo ? estadoStock(a.stockTotal, a.stockMinimo).texto : 'Inactivo') },
      { titulo: 'Stock total', valor: (a) => a.stockTotal },
      { titulo: 'Stock mínimo', valor: (a) => a.stockMinimo },
      { titulo: 'Unidad', valor: (a) => a.unidad },
      { titulo: 'Categoría', valor: (a) => CATEGORIA_ARTICULO[a.categoria] },
      { titulo: 'Marca', valor: (a) => a.marca },
    ],
  }),
  equipos: definir({
    nombre: 'equipos',
    permisos: ['equipos.ver'],
    cargar: (repo, empresa) => repo.equipos(empresa),
    columnas: [
      { titulo: 'Código', valor: (e) => e.codigo, ancho: 14 },
      { titulo: 'Nombre', valor: (e) => e.nombre, ancho: 30 },
      { titulo: 'Local', valor: (e) => e.localNombre, ancho: 22 },
      { titulo: 'Especialidad', valor: (e) => e.areaNombre },
      { titulo: 'Tipo', valor: (e) => e.tipo },
      { titulo: 'Marca', valor: (e) => e.marca },
      { titulo: 'Modelo', valor: (e) => e.modelo },
      { titulo: 'N.º de serie', valor: (e) => e.nroSerie },
      { titulo: 'Estado', valor: (e) => ESTADO_EQUIPO[e.estado].texto },
      { titulo: 'Instalación', valor: (e) => dia(e.fechaInstalacion), ancho: 12 },
      { titulo: 'Garantía hasta', valor: (e) => dia(e.garantiaHasta), ancho: 14 },
      { titulo: 'Activo', valor: (e) => (e.activo ? 'Sí' : 'No') },
    ],
  }),
};
