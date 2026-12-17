'use server';

import { revalidatePath } from 'next/cache';
import { puede, type CodigoPermiso } from '@gior/shared';
import { repositorio, type DatosLocal } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

/**
 * Editar y eliminar desde la lista desplegable (ADR 091). "Eliminar" da de baja (activo = no): deja de aparecer en
 * las listas, pero lo ya hecho con eso (OT, movimientos, firmas) queda en el historial. Las personas se quitan de la
 * empresa (su membresía queda inactiva).
 */
export type TipoGestion = 'deposito' | 'articulo' | 'local' | 'especialidad' | 'tipoEquipo' | 'persona' | 'herramienta' | 'equipo' | 'empresa';
export type ResultadoGestion = { ok: true; ficha?: string } | { ok: false; mensaje: string };

const PERMISO_EDITAR: Record<TipoGestion, CodigoPermiso> = {
  deposito: 'articulos.administrar',
  articulo: 'articulos.administrar',
  local: 'locales.editar',
  especialidad: 'configuracion.administrar',
  tipoEquipo: 'configuracion.administrar',
  persona: 'usuarios.editar',
  herramienta: 'herramientas.administrar',
  equipo: 'equipos.editar',
  // Empresas: solo el superadministrador (se controla aparte).
  empresa: 'configuracion.administrar',
};
const PERMISO_ELIMINAR: Record<TipoGestion, CodigoPermiso> = { ...PERMISO_EDITAR, persona: 'usuarios.desactivar' };

const SIN_PERMISO = 'No tenés permiso para cambiar esto.';
const NO_ESTA = 'Ya no está en la lista: recargá la página.';
const RUTAS = ['/admin/stock', '/admin/locales', '/admin/areas', '/admin/tipos-equipo', '/admin/formularios', '/admin/usuarios', '/admin/personal', '/admin/tecnicos', '/admin/herramientas', '/admin/equipos', '/admin/empresas'];

async function preparar(tipo: TipoGestion, permiso: Record<TipoGestion, CodigoPermiso>) {
  const { empresa, permisos, sesion } = await contexto();
  if (tipo === 'empresa' ? !sesion.esSuperadmin : !empresa || !puede(permisos, permiso[tipo])) return null;
  if (!empresa) return null;
  return { empresaId: empresa.id, usuarioId: sesion.usuarioId, repo: await repositorio() };
}

const datosLocal = (l: DatosLocal): DatosLocal => ({
  nombre: l.nombre,
  codigo: l.codigo,
  direccion: l.direccion,
  telefono: l.telefono,
  horario: l.horario,
  lat: l.lat,
  lng: l.lng,
  radioM: l.radioM,
  activo: l.activo,
  marca: l.marca,
  localidad: l.localidad,
  razonSocial: l.razonSocial,
  cuit: l.cuit,
});

/** Cambia nombre y/o baja. `nombre` null = no cambia; `activo` false = eliminar. */
async function guardar(tipo: TipoGestion, id: string, cambio: { nombre: string | null; activo: boolean }): Promise<ResultadoGestion> {
  const p = await preparar(tipo, cambio.activo ? PERMISO_EDITAR : PERMISO_ELIMINAR);
  if (!p) return { ok: false, mensaje: SIN_PERMISO };
  const { empresaId, repo } = p;
  let r: { ok: boolean; mensaje?: string };
  if (tipo === 'deposito') {
    const d = (await repo.depositos(empresaId)).find((x) => x.id === id);
    if (!d) return { ok: false, mensaje: NO_ESTA };
    r = await repo.guardarDeposito(empresaId, id, { nombre: cambio.nombre ?? d.nombre, tipo: d.tipo, tecnicoId: d.tecnicoId, sitioId: d.sitioId, activo: cambio.activo }, d.version);
  } else if (tipo === 'articulo') {
    const a = await repo.articulo(empresaId, id);
    if (!a) return { ok: false, mensaje: NO_ESTA };
    const { id: _i, stockTotal: _s, version, ...datos } = a;
    r = await repo.guardarArticulo(empresaId, id, { ...datos, nombre: cambio.nombre ?? a.nombre, activo: cambio.activo }, version);
  } else if (tipo === 'local') {
    const l = await repo.local(empresaId, id);
    if (!l) return { ok: false, mensaje: NO_ESTA };
    r = await repo.guardarLocal(empresaId, id, { ...datosLocal(l), nombre: cambio.nombre ?? l.nombre, activo: cambio.activo }, l.version);
  } else if (tipo === 'especialidad') {
    const a = (await repo.areas(empresaId)).find((x) => x.id === id);
    if (!a) return { ok: false, mensaje: NO_ESTA };
    r = await repo.guardarArea(empresaId, id, { nombre: cambio.nombre ?? a.nombre, color: a.color, activo: cambio.activo }, a.version);
  } else if (tipo === 'tipoEquipo') {
    const t = (await repo.tiposEquipo(empresaId)).find((x) => x.id === id);
    if (!t) return { ok: false, mensaje: NO_ESTA };
    r = await repo.guardarTipoEquipo(empresaId, id, { nombre: cambio.nombre ?? t.nombre, activo: cambio.activo }, t.version);
  } else if (tipo === 'herramienta') {
    const h = await repo.herramienta(empresaId, id);
    if (!h) return { ok: false, mensaje: NO_ESTA };
    if (cambio.activo) {
      r = await repo.guardarHerramienta(
        empresaId, id, { codigo: h.codigo, nombre: cambio.nombre ?? h.nombre, marca: h.marca, nroSerie: h.nroSerie, notas: h.notas, depositoId: h.depositoId }, h.version,
      );
    } else if (h.estado === 'asignada' || h.estado === 'prestada') {
      return { ok: false, mensaje: 'La tiene un técnico: primero registrá la devolución.' };
    } else r = await repo.cambiarEstadoHerramienta(empresaId, id, 'baja', 'Eliminada desde la lista', h.version);
  } else if (tipo === 'equipo') {
    const q = await repo.equipo(empresaId, id);
    if (!q) return { ok: false, mensaje: NO_ESTA };
    const { id: _i, codigoQr: _q, localNombre: _l, areaNombre: _a, version, ...datos } = q;
    r = await repo.guardarEquipo(empresaId, id, { ...datos, nombre: cambio.nombre ?? q.nombre, activo: cambio.activo }, version);
  } else if (tipo === 'empresa') {
    const e = (await repo.empresasGior()).find((x) => x.id === id);
    if (!e) return { ok: false, mensaje: NO_ESTA };
    if (id === empresaId) return { ok: false, mensaje: 'Es la empresa en la que estás: elegí otra primero.' };
    r = await repo.guardarEmpresa(id, { nombre: cambio.nombre ?? e.nombre, cuit: e.cuit, activo: cambio.activo }, e.version);
  } else {
    // El nombre de una persona lo cambia ella en su perfil: acá solo se la quita de la empresa.
    if (id === p.usuarioId) return { ok: false, mensaje: 'No podés quitarte a vos.' };
    const m = (await repo.usuariosEmpresa(empresaId)).find((x) => x.usuarioId === id);
    if (!m) return { ok: false, mensaje: NO_ESTA };
    r = await repo.guardarMembresia(empresaId, m.membresiaId, { rolId: m.rolId, locales: m.locales, activo: cambio.activo }, m.version);
  }
  if (!r.ok) return { ok: false, mensaje: r.mensaje ?? 'No se pudo guardar.' };
  for (const ruta of RUTAS) revalidatePath(ruta);
  return { ok: true };
}

export async function renombrarRapido(tipo: TipoGestion, id: string, nombre: string): Promise<ResultadoGestion> {
  const limpio = nombre.trim();
  if (!limpio) return { ok: false, mensaje: 'Poné el nombre.' };
  if (limpio.length > 120) return { ok: false, mensaje: 'Usá hasta 120 caracteres.' };
  if (tipo === 'persona') return { ok: false, mensaje: SIN_PERMISO };
  return guardar(tipo, id, { nombre: limpio, activo: true });
}

export async function eliminarRapido(tipo: TipoGestion, id: string): Promise<ResultadoGestion> {
  return guardar(tipo, id, { nombre: null, activo: false });
}

/** Dónde se edita todo lo demás (se abre en otra pestaña para no perder lo que se está cargando). */
export async function fichaRapida(tipo: TipoGestion, id: string): Promise<string | null> {
  const p = await preparar(tipo, PERMISO_EDITAR);
  if (!p) return null;
  if (tipo === 'deposito') return `/admin/stock/depositos/${id}`;
  if (tipo === 'articulo') return `/admin/stock/articulos/${id}`;
  if (tipo === 'local') return `/admin/locales/${id}`;
  if (tipo === 'especialidad') return '/admin/areas';
  if (tipo === 'tipoEquipo') return '/admin/tipos-equipo';
  if (tipo === 'herramienta') return `/admin/herramientas/${id}`;
  if (tipo === 'equipo') return `/admin/equipos/${id}`;
  if (tipo === 'empresa') return `/admin/empresas/${id}`;
  const m = (await p.repo.usuariosEmpresa(p.empresaId)).find((x) => x.usuarioId === id);
  return m ? `/admin/usuarios/${m.membresiaId}` : null;
}
