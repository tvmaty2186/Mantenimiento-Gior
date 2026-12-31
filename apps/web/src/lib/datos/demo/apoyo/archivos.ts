import 'server-only';
import { TAMANO_MAXIMO_VIDEO } from '@gior/shared';
import type { EntidadArchivo } from '@/lib/datos/tipos';
import { estado } from '../estado';
import { repositorioDemo } from '../index';
import { gestionaAuditoriasDemo } from './auditorias';
import { puedeAportarTicket } from './tickets';
import { permisosDe, puedeEn, usuarioActual } from './permisos';

/** Como privado.puede_ver_entidad / puede_subir_entidad de la base. */
export async function puedeArchivoEn(empresaId: string, entidad: EntidadArchivo, entidadId: string, accion: 'ver' | 'subir') {
  if (entidad === 'auditoria_item') {
    const i = estado().itemsAud.get(entidadId);
    const r = i ? estado().respuestasAud.get(i.respuestaId) : undefined;
    const u = await usuarioActual();
    if (!i || !r || !u || i.empresaId !== empresaId) return false;
    if (accion === 'subir') return r.tecnicoId === u.usuarioId && r.estado === 'pendiente';
    if (r.tecnicoId === u.usuarioId || i.prestadaA === u.usuarioId || (await gestionaAuditoriasDemo(empresaId))) return true;
    // Si es la foto de una herramienta, la ve quien ve la herramienta (ADR 163).
    const h = [...estado().herramientas.values()].find((x) => x.fotoId && estado().archivos.get(x.fotoId)?.entidadId === i.id);
    return !!h && (await repositorioDemo.herramienta(empresaId, h.id)) !== null;
  }
  // Ticket u OT: quien los ve, los sube (como privado.puede_ver_ticket / puede_en_ot).
  if (entidad === 'ticket') {
    const t = estado().tickets.get(entidadId);
    if (accion === 'subir' && t && !(await puedeAportarTicket(t))) return false;
    return (await repositorioDemo.ticket(empresaId, entidadId)) !== null;
  }
  if (entidad === 'orden') return (await repositorioDemo.orden(empresaId, entidadId)) !== null;
  // Solicitud (ADR 096): quien la ve, sube fotos (como privado.puede_ver_solicitud).
  if (entidad === 'solicitud') return (await repositorioDemo.solicitud(empresaId, entidadId)) !== null;
  // Foto de la ficha (ADR 163): la carga quien administra; la ve quien ve el stock o puede pedir, o quien ve la herramienta.
  if (entidad === 'articulo') {
    if (estado().articulos.get(entidadId)?.empresaId !== empresaId) return false;
    if (await puedeEn(empresaId, 'articulos.administrar')) return true;
    if (accion === 'subir') return false;
    const p = await permisosDe(empresaId);
    return !!p['stock.ver'] || !!p['solicitudes.crear'] || !!p['solicitudes.ver'];
  }
  if (entidad === 'herramienta') {
    if (accion === 'subir') return estado().herramientas.get(entidadId)?.empresaId === empresaId && (await puedeEn(empresaId, 'herramientas.administrar'));
    return (await repositorioDemo.herramienta(empresaId, entidadId)) !== null;
  }
  if (entidad !== 'documento') return false;
  const d = estado().documentos.get(entidadId);
  if (!d || d.empresaId !== empresaId) return false;
  return (await puedeEn(empresaId, 'documentos.administrar')) || (await puedeEn(empresaId, accion === 'ver' ? 'documentos.ver' : 'documentos.subir', d.localId));
}

/**
 * Videos subidos "directo a Storage" en modo demo (ADR 135): la ruta /api/demo/video los deja acá con quién los subió,
 * como hace Storage con el dueño del objeto; registrarVideo los pasa al pedido.
 */
export const videosSubidos: Map<string, { datos: Uint8Array; subidoPor: string }> = ((globalThis as { __giorVideos?: Map<string, { datos: Uint8Array; subidoPor: string }> }).__giorVideos ??= new Map());

/** Guarda un video subido en modo demo (lo usa solo la ruta /api/demo/video). */
export async function guardarVideoDemo(empresaId: string, ruta: string, datos: Uint8Array): Promise<boolean> {
  const u = await usuarioActual();
  const partes = ruta.split('/');
  if (!u || partes.length !== 4 || partes[0] !== empresaId || partes[1] !== 'ticket' || datos.byteLength > TAMANO_MAXIMO_VIDEO) return false;
  if (!(await puedeArchivoEn(empresaId, 'ticket', partes[2]!, 'subir'))) return false;
  videosSubidos.set(ruta, { datos, subidoPor: u.usuarioId });
  return true;
}

export function urlImagenDemo(clave: string): string | null {
  const i = estado().imagenes.get(clave);
  return i ? `/marca/logo?clave=${encodeURIComponent(clave)}&v=${i.version}` : null;
}
