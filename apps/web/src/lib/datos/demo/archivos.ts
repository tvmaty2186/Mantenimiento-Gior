import 'server-only';
import { createHash } from 'node:crypto';
import { detectarTipoVideo, rutaVideoValida } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import type { Documento, Repositorio } from '@/lib/datos/tipos';
import { puedeArchivoEn, videosSubidos } from './apoyo/archivos';
import { nombreDe } from './apoyo/nombres';
import { CONFLICTO, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { estado } from './estado';
import { repositorioDemo } from './index';
import type { DocumentoDemo } from './tipos';

function aDocumento(d: DocumentoDemo): Documento {
  const { empresaId: _e, ...resto } = d;
  const e = estado();
  return {
    ...resto,
    localNombre: d.localId ? e.locales.get(d.localId)?.nombre ?? null : null,
    equipoNombre: d.equipoId ? e.equipos.get(d.equipoId)?.nombre ?? null : null,
    vehiculoNombre: d.vehiculoId ? e.vehiculos.find((v) => v.id === d.vehiculoId)?.nombre ?? null : null,
  };
}

/** Como la política documentos_ver: alcance de empresa ve todo; de locales, solo los de sus locales. */
async function puedeVerDocumento(d: DocumentoDemo) {
  return (await puedeEn(d.empresaId, 'documentos.administrar')) || (await puedeEn(d.empresaId, 'documentos.ver', d.localId));
}

/** Documentos, fotos y videos. */
export const archivosDemo = {
  async documentos(empresaId, filtro = {}) {
    const lista: Documento[] = [];
    for (const d of estado().documentos.values()) {
      if (d.empresaId !== empresaId) continue;
      if (filtro.localId && d.localId !== filtro.localId) continue;
      if (filtro.equipoId && d.equipoId !== filtro.equipoId) continue;
      if (filtro.vehiculoId && d.vehiculoId !== filtro.vehiculoId) continue;
      if (!(await puedeVerDocumento(d))) continue;
      lista.push(aDocumento(d));
    }
    return lista.sort((a, b) => (a.venceEn ?? '9999').localeCompare(b.venceEn ?? '9999') || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async documento(empresaId, id) {
    const d = estado().documentos.get(id);
    if (!d || d.empresaId !== empresaId || !(await puedeVerDocumento(d))) return null;
    return aDocumento(d);
  },

  async guardarDocumento(empresaId, id, datos, version) {
    const e = estado();
    const d = { ...datos };
    // Como validar_documento(): el equipo define el local.
    if (d.equipoId) {
      const eq = e.equipos.get(d.equipoId);
      if (!eq || eq.empresaId !== empresaId) return { ok: false, codigo: 'validacion', mensaje: 'El equipo no pertenece a la empresa del documento.' };
      d.localId = eq.localId;
    } else if (d.localId && e.locales.get(d.localId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa del documento.' };
    }
    if (d.vehiculoId && !e.vehiculos.some((v) => v.id === d.vehiculoId && v.empresaId === empresaId)) {
      return { ok: false, codigo: 'validacion', mensaje: 'El vehículo no pertenece a la empresa del documento.' };
    }
    const puedeCargar = async (localId: string | null) =>
      (await puedeEn(empresaId, 'documentos.administrar')) || (await puedeEn(empresaId, 'documentos.subir', localId));
    if (!(await puedeCargar(d.localId))) return SIN_PERMISO;
    const ahora = new Date().toISOString();
    if (id === null) {
      const nuevo = `doc-${crypto.randomUUID()}`;
      e.documentos.set(nuevo, { ...d, id: nuevo, empresaId, actualizadoEn: ahora, version: 1 });
      return { ok: true, datos: { id: nuevo } };
    }
    const actual = e.documentos.get(id);
    if (!actual || actual.empresaId !== empresaId || !(await puedeCargar(actual.localId))) return SIN_PERMISO;
    if (actual.version !== version) return CONFLICTO;
    Object.assign(actual, d, { actualizadoEn: ahora, version: actual.version + 1 });
    return { ok: true, datos: { id } };
  },

  async archivos(empresaId, entidad, entidadId) {
    if (!(await puedeArchivoEn(empresaId, entidad, entidadId, 'ver'))) return [];
    return [...estado().archivos.values()]
      .filter((a) => a.empresaId === empresaId && a.entidad === entidad && a.entidadId === entidadId)
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn))
      .map((a) => ({
        id: a.id, nombre: a.nombre, tipoMime: a.tipoMime, tamano: a.datos.byteLength, sha256: a.sha256,
        subidoPorNombre: nombreDe(a.subidoPor) || null, creadoEn: a.creadoEn,
      }));
  },

  async subirArchivo(empresaId, entidad, entidadId, archivo) {
    const u = await usuarioActual();
    if (!u || !(await puedeArchivoEn(empresaId, entidad, entidadId, 'subir'))) return SIN_PERMISO;
    const id = `arch-${crypto.randomUUID()}`;
    estado().archivos.set(id, {
      id, empresaId, entidad, entidadId, nombre: archivo.nombre, tipoMime: archivo.tipoMime, datos: archivo.bytes,
      sha256: archivo.sha256, subidoPor: u.usuarioId, creadoEn: new Date().toISOString(),
    });
    // Como privado.poner_foto_subida (ADR 163).
    const conFoto = entidad === 'articulo' ? estado().articulos.get(entidadId) : entidad === 'herramienta' ? estado().herramientas.get(entidadId) : undefined;
    if (conFoto) Object.assign(conFoto, { fotoId: id, version: conFoto.version + 1 });
    return { ok: true, datos: { id } };
  },

  async abrirArchivo(empresaId, id) {
    const a = estado().archivos.get(id);
    if (!a || a.empresaId !== empresaId || !(await puedeArchivoEn(empresaId, a.entidad, a.entidadId, 'ver'))) return null;
    return { tipo: 'datos', datos: a.datos, mime: a.tipoMime, nombre: a.nombre };
  },

  async registrarVideo(empresaId, ticketId, video) {
    const u = await usuarioActual();
    if (!u || !(await puedeArchivoEn(empresaId, 'ticket', ticketId, 'subir'))) return SIN_PERMISO;
    const subido = videosSubidos.get(video.ruta);
    // Como privado.archivo_subido: tiene que estar subido y por la misma persona.
    if (!subido || subido.subidoPor !== u.usuarioId) return SIN_PERMISO;
    const sha = createHash('sha256').update(subido.datos).digest('hex');
    if (
      !rutaVideoValida(video.ruta, empresaId, ticketId, video.tipoMime) ||
      detectarTipoVideo(subido.datos) !== video.tipoMime ||
      subido.datos.byteLength !== video.tamano ||
      sha !== video.sha256
    ) {
      return { ok: false, codigo: 'validacion', mensaje: textos.mensajes.videoNoPermitido };
    }
    videosSubidos.delete(video.ruta);
    const id = `arch-${crypto.randomUUID()}`;
    estado().archivos.set(id, {
      id, empresaId, entidad: 'ticket', entidadId: ticketId, nombre: video.nombre, tipoMime: video.tipoMime, datos: subido.datos,
      sha256: sha, subidoPor: u.usuarioId, creadoEn: new Date().toISOString(),
    });
    return { ok: true, datos: { id } };
  },

  async quitarFoto(empresaId, entidad, id) {
    // Como public.quitar_foto (ADR 163).
    if (!(await puedeArchivoEn(empresaId, entidad, id, 'subir'))) return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés quitar esta foto.' };
    const e = estado();
    const x = (entidad === 'articulo' ? e.articulos : e.herramientas).get(id)!;
    if (!x.fotoId) return { ok: true };
    const propia = e.archivos.get(x.fotoId)?.entidad === entidad;
    const deAuditoria = entidad === 'herramienta' && propia
      ? [...e.itemsAud.values()].filter((i) => i.herramientaId === id && i.fotoId)
          .sort((a, b) => (b.respondidoEn ?? '').localeCompare(a.respondidoEn ?? ''))[0]?.fotoId ?? null
      : null;
    if (propia) for (const [k, a] of e.archivos) if (a.entidad === entidad && a.entidadId === id) e.archivos.delete(k);
    Object.assign(x, { fotoId: deAuditoria, version: x.version + 1 });
    return { ok: true };
  },

  // ---- Quitar archivos y borrar lo que nunca se usó (ADR 105): como public.quitar_archivo y eliminar_sin_uso.
  async quitarArchivo(empresaId, id) {
    const a = estado().archivos.get(id);
    const u = await usuarioActual();
    if (!a || a.empresaId !== empresaId || !u || !(await puedeArchivoEn(empresaId, a.entidad, a.entidadId, 'ver'))) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ese archivo no existe o no lo podés ver.' };
    }
    let puede = false;
    if (a.entidad === 'documento') puede = await puedeEn(empresaId, 'documentos.administrar');
    else if (a.entidad === 'ticket' || a.entidad === 'orden' || a.entidad === 'solicitud') {
      const t = a.entidad === 'ticket' ? await repositorioDemo.ticket(empresaId, a.entidadId) : null;
      const o = a.entidad === 'orden' ? await repositorioDemo.orden(empresaId, a.entidadId) : null;
      const abierto = t ? !['rechazado', 'cerrado', 'unido'].includes(t.estado) : o ? !['cancelada', 'validada'].includes(o.estado) : a.entidad === 'solicitud';
      const gestiona = await puedeEn(empresaId, a.entidad === 'ticket' ? 'tickets.gestionar' : a.entidad === 'orden' ? 'ordenes.crear' : 'solicitudes.aprobar');
      puede = abierto && (a.subidoPor === u.usuarioId || gestiona);
    }
    if (!puede) return { ok: false, codigo: 'sin_permiso', mensaje: 'No podés quitar este archivo.' };
    estado().archivos.delete(id);
    return { ok: true };
  },

  async eliminarSinUso(empresaId, tipo, id) {
    const e = estado();
    const mapa = { plan: e.planes, equipo: e.equipos, articulo: e.articulos, documento: e.documentos, formulario: e.formularios }[tipo];
    const permiso = ({ plan: 'planes.administrar', equipo: 'equipos.editar', articulo: 'articulos.administrar', documento: 'documentos.administrar', formulario: 'formularios.editar' } as const)[tipo];
    const item = mapa?.get(id) as { empresaId: string } | undefined;
    if (!item || item.empresaId !== empresaId || !(await puedeEn(empresaId, permiso))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No existe o no tenés permiso para eliminarlo.' };
    }
    const yaSeUso = { ok: false as const, codigo: 'validacion' as const, mensaje: 'Ya se usó: no se puede eliminar. Dalo de baja.' };
    if (tipo === 'formulario') {
      const f = e.formularios.get(id)!;
      if (f.versionPublicada) return { ...yaSeUso, mensaje: 'Ya se publicó: no se puede eliminar. Dalo de baja.' };
    }
    // Como las claves foráneas de la base: si el id aparece en otro registro, ya se usó.
    if (tipo !== 'documento') {
      const otros = JSON.stringify([
        [...e.ordenes.values()], [...e.tickets.values()], tipo === 'plan' ? [] : [...e.planes.values()], [...e.documentos.values()],
        e.movimientos, e.traslados, e.reservas, [...e.solicitudes.values()], [...e.entregas.values()],
      ]);
      if (otros.includes(`"${id}"`)) return yaSeUso;
    }
    if (tipo === 'documento') {
      for (const [k, a] of e.archivos) if (a.entidad === 'documento' && a.entidadId === id) e.archivos.delete(k);
    }
    mapa.delete(id);
    return { ok: true };
  },
} satisfies Partial<Repositorio>;
