import 'server-only';
import type { EstadoOrden, Repositorio } from '@/lib/datos/tipos';
import { avisosOtEstadoDemo } from './apoyo/avisos';
import { generarPlan, proveedorDe, puedeEnOrden } from './apoyo/ordenes';
import { CONFLICTO, permisosDe, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { estado } from './estado';

/** Proveedores. */
export const proveedoresDemo = {
  async proveedores(empresaId) {
    const p = await permisosDe(empresaId);
    const todos = p['proveedores.administrar'] === 'empresa' || p['proveedores.asignar'] === 'empresa';
    if (!todos && !p['proveedores.asignar']) return [];
    return estado()
      .proveedores.filter((x) => x.empresaId === empresaId && (todos || (x.paraSupervisor && x.activo)))
      .map(({ empresaId: _e, ...x }) => ({ ...x }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async guardarProveedor(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'proveedores.administrar'))) return SIN_PERMISO;
    const e = estado();
    if (e.proveedores.some((x) => x.empresaId === empresaId && x.id !== id && x.nombre.toLowerCase() === datos.nombre.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay un proveedor con ese nombre.' };
    }
    if (!id) {
      const nuevo = { ...datos, id: `prov-${crypto.randomUUID()}`, empresaId, version: 1 };
      e.proveedores.push(nuevo);
      return { ok: true, datos: { id: nuevo.id } };
    }
    const x = e.proveedores.find((y) => y.id === id && y.empresaId === empresaId);
    if (!x) return SIN_PERMISO;
    if (x.version !== version) return CONFLICTO;
    Object.assign(x, datos, { version: x.version + 1 });
    return { ok: true, datos: { id } };
  },

  async proveedoresOrden(empresaId, ordenId) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEnOrden(o, 'ordenes.ver'))) return [];
    return [...(o.proveedores ?? [])].sort((a, b) => b.desde.localeCompare(a.desde));
  },

  // Como public.asignar_proveedor_ot().
  async asignarProveedor(empresaId, ordenId, proveedorId, motivo, version) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'proveedores.asignar', o.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para asignar proveedores a esta OT.' };
    }
    if (o.version !== version) return CONFLICTO;
    if (!['nueva', 'asignada', 'pausada', 'devuelta'].includes(o.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'En este estado no se puede cambiar el proveedor.' };
    }
    const todos = await puedeEn(empresaId, 'proveedores.asignar');
    const lista = estado().proveedores;
    const actual = proveedorDe(o);
    if (actual && !todos && !lista.find((x) => x.id === actual.proveedorId)?.paraSupervisor) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'A este proveedor lo eligió el jefe de área: solo el jefe de área lo puede cambiar.' };
    }
    const p = proveedorId ? lista.find((x) => x.id === proveedorId && x.empresaId === empresaId && x.activo) : null;
    if (proveedorId && !p) return { ok: false, codigo: 'validacion', mensaje: 'Ese proveedor no está disponible.' };
    if (p && !todos && !p.paraSupervisor) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'El jefe de área no habilitó a ese proveedor para que lo asignes.' };
    }
    if (p && actual?.proveedorId === p.id) return { ok: false, codigo: 'validacion', mensaje: 'Ese proveedor ya está asignado a la OT.' };
    if (!p && !actual) return { ok: false, codigo: 'validacion', mensaje: 'La OT no tiene proveedor.' };
    if (!p && (o.estado === 'pausada' || o.estado === 'devuelta') && o.asignados.length === 0) {
      return { ok: false, codigo: 'validacion', mensaje: 'Antes de quitarlo, asigná un técnico: la OT ya empezó.' };
    }
    const u = await usuarioActual();
    const ahora = new Date().toISOString();
    if (actual) actual.hasta = ahora;
    if (p) (o.proveedores ??= []).push({ id: crypto.randomUUID(), proveedorId: p.id, nombre: p.nombre, motivo, desde: ahora, hasta: null });
    const nuevo: EstadoOrden = o.estado === 'nueva' && p ? 'asignada' : o.estado === 'asignada' && !p && o.asignados.length === 0 ? 'nueva' : o.estado;
    if (nuevo !== o.estado) {
      o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: o.estado, a: nuevo, motivo: null, por: u?.nombre ?? null });
      o.estado = nuevo;
    }
    o.comentarios.push({
      id: crypto.randomUUID(), fecha: ahora, interno: false, por: u?.nombre ?? null,
      texto: p ? `Lo hace un proveedor: ${p.nombre}.${motivo ? ` ${motivo}` : ''}` : `Se quitó al proveedor ${actual!.nombre}.`,
    });
    o.version += 1;
    return { ok: true, datos: { version: o.version } };
  },

  // Como public.terminar_proveedor_ot(): sin los formularios del técnico.
  async terminarProveedor(empresaId, ordenId, comentario, version) {
    const o = estado().ordenes.get(ordenId);
    if (!o || o.empresaId !== empresaId || !(await puedeEn(empresaId, 'proveedores.asignar', o.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para terminar esta OT.' };
    }
    if (o.version !== version) return CONFLICTO;
    const actual = proveedorDe(o);
    if (!actual) return { ok: false, codigo: 'validacion', mensaje: 'La OT no tiene proveedor.' };
    if (!['asignada', 'pausada', 'devuelta'].includes(o.estado)) {
      return { ok: false, codigo: 'validacion', mensaje: 'En este estado no se puede terminar el trabajo del proveedor.' };
    }
    const u = await usuarioActual();
    const ahora = new Date().toISOString();
    o.historial.push({ id: crypto.randomUUID(), fecha: ahora, de: o.estado, a: 'finalizada', motivo: `Proveedor ${actual.nombre}: ${comentario}`, por: u?.nombre ?? null });
    o.estado = 'finalizada';
    o.finalizadaEn = ahora;
    o.version += 1;
    avisosOtEstadoDemo(o, 'finalizada', u?.usuarioId ?? null);
    const delPlan = o.planId ? estado().planes.get(o.planId) : undefined;
    if (delPlan?.desdeRealizada) generarPlan(delPlan);
    return { ok: true, datos: { version: o.version } };
  },
} satisfies Partial<Repositorio>;
