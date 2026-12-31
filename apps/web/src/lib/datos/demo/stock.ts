import 'server-only';
import { sumarRepuestos } from '@/lib/datos/repuestos';
import type { Repositorio } from '@/lib/datos/tipos';
import { avisarConPermisoDemo } from './apoyo/avisos';
import { saldoDemo } from './apoyo/entregas';
import { CONFLICTO, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { estado } from './estado';
import { repositorioDemo } from './index';
import type { MovimientoDemo } from './tipos';

/** Artículos, depósitos y movimientos de stock. */
export const stockDemo = {
  async importarArticulos(empresaId, filas) {
    const creados: string[] = [];
    for (const [i, datos] of filas.entries()) {
      const r = await repositorioDemo.guardarArticulo(empresaId, null, datos, null);
      if (!r.ok) {
        for (const id of creados) estado().articulos.delete(id); // todo o nada
        return { ok: false, codigo: r.codigo, mensaje: `Fila ${i + 1} de los datos: ${r.mensaje} No se importó nada.` };
      }
      creados.push(r.datos.id);
    }
    return { ok: true, datos: { cantidad: creados.length } };
  },

  async articulos(empresaId) {
    if (!(await puedeEn(empresaId, 'stock.ver')) && !(await puedeEn(empresaId, 'articulos.administrar'))) return [];
    return [...estado().articulos.values()]
      .filter((a) => a.empresaId === empresaId)
      .map(({ empresaId: _e, ...a }) => ({ ...a, stockTotal: saldoDemo(a.id) }))
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async articulo(empresaId, id) {
    return (await this.articulos(empresaId)).find((a) => a.id === id) ?? null;
  },

  async guardarArticulo(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'articulos.administrar'))) return SIN_PERMISO;
    const e = estado();
    const codigo = datos.codigo.toUpperCase();
    if ([...e.articulos.values()].some((a) => a.empresaId === empresaId && a.codigo === codigo && a.id !== id)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un registro con ese nombre o código.' };
    }
    if (id === null) {
      const nuevo = `art-${crypto.randomUUID()}`;
      e.articulos.set(nuevo, { ...datos, codigo, id: nuevo, empresaId, version: 1, fotoId: null });
      return { ok: true, datos: { id: nuevo } };
    }
    const a = e.articulos.get(id);
    if (!a || a.empresaId !== empresaId) return SIN_PERMISO;
    if (a.version !== version) return CONFLICTO;
    Object.assign(a, datos, { codigo, version: a.version + 1 });
    return { ok: true, datos: { id } };
  },

  async depositos(empresaId) {
    if (!(await puedeEn(empresaId, 'stock.ver')) && !(await puedeEn(empresaId, 'articulos.administrar'))) return [];
    return [...estado().depositos.values()]
      .filter((d) => d.empresaId === empresaId)
      .map(({ empresaId: _e, ...d }) => ({
        ...d,
        tecnicoNombre: d.tecnicoId ? estado().usuarios.find((u) => u.usuarioId === d.tecnicoId)?.nombre ?? null : null,
        sitioNombre: d.sitioId ? estado().sitios.get(d.sitioId)?.nombre ?? null : null,
      }))
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async guardarDeposito(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'articulos.administrar'))) return SIN_PERMISO;
    const e = estado();
    if ((datos.tipo === 'movil_tecnico') !== !!datos.tecnicoId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El depósito móvil tiene que tener un técnico (y los otros, no).' };
    }
    if (datos.tecnicoId && !e.usuarios.find((u) => u.usuarioId === datos.tecnicoId)?.membresias[empresaId]) {
      return { ok: false, codigo: 'validacion', mensaje: 'El técnico no es de la empresa.' };
    }
    if (datos.tipo === 'movil_tecnico') datos = { ...datos, sitioId: null };
    if (datos.sitioId && e.sitios.get(datos.sitioId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El sitio no es de la empresa.' };
    }
    if ([...e.depositos.values()].some((d) => d.empresaId === empresaId && d.nombre === datos.nombre && d.id !== id)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un registro con ese nombre o código.' };
    }
    if (id === null) {
      const nuevo = `dep-${crypto.randomUUID()}`;
      e.depositos.set(nuevo, { ...datos, id: nuevo, empresaId, version: 1 });
      return { ok: true, datos: { id: nuevo } };
    }
    const d = e.depositos.get(id);
    if (!d || d.empresaId !== empresaId) return SIN_PERMISO;
    if (d.version !== version) return CONFLICTO;
    Object.assign(d, datos, { version: d.version + 1 });
    return { ok: true, datos: { id } };
  },

  async saldosStock(empresaId) {
    if (!(await puedeEn(empresaId, 'stock.ver'))) return [];
    const saldos = new Map<string, { articuloId: string; depositoId: string; cantidad: number }>();
    for (const m of estado().movimientos) {
      if (m.empresaId !== empresaId) continue;
      const k = `${m.articuloId}|${m.depositoId}`;
      const s = saldos.get(k) ?? { articuloId: m.articuloId, depositoId: m.depositoId, cantidad: 0 };
      s.cantidad = Math.round((s.cantidad + m.cantidad) * 100) / 100;
      saldos.set(k, s);
    }
    return [...saldos.values()];
  },

  async movimientosStock(empresaId, filtro = {}) {
    if (!(await puedeEn(empresaId, 'stock.ver'))) return [];
    const e = estado();
    return e.movimientos
      .filter((m) => m.empresaId === empresaId && (!filtro.articuloId || m.articuloId === filtro.articuloId) && (!filtro.otId || m.otId === filtro.otId))
      .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn) || b.id.localeCompare(a.id))
      .slice(0, 200)
      .map(({ empresaId: _e, registradoPor, ...m }) => ({
        ...m,
        articuloNombre: e.articulos.get(m.articuloId)?.nombre ?? '',
        unidad: e.articulos.get(m.articuloId)?.unidad ?? '',
        depositoNombre: e.depositos.get(m.depositoId)?.nombre ?? '',
        registradoPorNombre: e.usuarios.find((u) => u.usuarioId === registradoPor)?.nombre ?? '',
        otNumero: m.otId ? e.ordenes.get(m.otId)?.numero ?? null : null,
      }));
  },

  async repuestosUsados(empresaId, desdeIso, hastaIso) {
    if (!(await puedeEn(empresaId, 'stock.ver'))) return [];
    const e = estado();
    const egresos = e.movimientos.flatMap((m) => {
      const o = m.otId ? e.ordenes.get(m.otId) : undefined;
      if (m.empresaId !== empresaId || m.tipo !== 'egreso' || !o || m.creadoEn < desdeIso || m.creadoEn >= hastaIso) return [];
      const art = e.articulos.get(m.articuloId);
      return [{
        localId: o.localId, localNombre: e.locales.get(o.localId)?.nombre ?? '', articuloId: m.articuloId,
        articuloNombre: art?.nombre ?? '', unidad: art?.unidad ?? '', cantidad: -m.cantidad, otId: o.id,
      }];
    });
    return sumarRepuestos(egresos);
  },

  async moverStock(empresaId, d) {
    // Como public.mover_stock().
    if (!(await puedeEn(empresaId, d.tipo === 'ajuste' ? 'stock.ajustar' : 'stock.mover'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para mover stock.' };
    }
    const e = estado();
    const u = await usuarioActual();
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    const art = e.articulos.get(d.articuloId);
    if (!art || art.empresaId !== empresaId || !art.activo) return error('Elegí un artículo activo de la empresa.');
    const dep = e.depositos.get(d.depositoId);
    if (!dep || dep.empresaId !== empresaId || !dep.activo) return error('Elegí un depósito activo de la empresa.');
    if (!(d.cantidad >= 0) || (d.tipo !== 'ajuste' && d.cantidad === 0)) return error('La cantidad tiene que ser mayor que cero.');
    if (d.tipo === 'transferencia') {
      const destino = d.destinoId ? e.depositos.get(d.destinoId) : undefined;
      if (!destino || destino.empresaId !== empresaId || !destino.activo || destino.id === dep.id) {
        return error('Elegí otro depósito activo como destino.');
      }
    }
    if (d.tipo === 'ajuste' && !d.motivo) return error('Contá el motivo del ajuste.');
    const otId = d.tipo === 'egreso' ? (d.otId ?? null) : null;
    if (otId && e.ordenes.get(otId)?.empresaId !== empresaId) return error('Elegí una OT de la empresa.');
    const saldo = saldoDemo(art.id, dep.id);
    if ((d.tipo === 'egreso' || d.tipo === 'transferencia') && d.cantidad > saldo) {
      return error(`No hay stock suficiente en el depósito (hay ${saldo.toLocaleString('es-AR')}).`);
    }
    if (d.tipo === 'ajuste' && d.cantidad === saldo) return { ok: true, datos: { grupoId: null } };
    const grupoId = `g-${crypto.randomUUID()}`;
    const base = { grupoId, empresaId, articuloId: art.id, motivo: d.motivo, registradoPor: u?.usuarioId ?? '', creadoEn: new Date().toISOString() };
    const nuevo = (depositoId: string, tipo: MovimientoDemo['tipo'], cantidad: number) =>
      e.movimientos.push({ ...base, id: `mov-${crypto.randomUUID()}`, depositoId, tipo, cantidad, otId: tipo === 'egreso' ? otId : null });
    if (d.tipo === 'ingreso') nuevo(dep.id, 'ingreso', d.cantidad);
    else if (d.tipo === 'egreso') nuevo(dep.id, 'egreso', -d.cantidad);
    else if (d.tipo === 'transferencia') {
      nuevo(dep.id, 'transferencia_salida', -d.cantidad);
      nuevo(d.destinoId!, 'transferencia_entrada', d.cantidad);
    } else nuevo(dep.id, 'ajuste', Math.round((d.cantidad - saldo) * 100) / 100);
    // Como privado.avisos_stock_minimo(): avisa una vez al cruzar el mínimo.
    const total = e.movimientos.filter((m) => m.articuloId === art.id).reduce((x, m) => x + m.cantidad, 0);
    const movido = e.movimientos.filter((m) => m.grupoId === grupoId).reduce((x, m) => x + m.cantidad, 0);
    if (art.stockMinimo > 0 && movido < 0 && total < art.stockMinimo && total - movido >= art.stockMinimo) {
      const n = (x: number) => x.toLocaleString('es-AR', { maximumFractionDigits: 2 });
      avisarConPermisoDemo('stock.mover', empresaId, null, {
        tipo: 'stock.bajo_minimo', titulo: `Bajo el mínimo: ${art.nombre}`,
        cuerpo: `Quedan ${n(total)} ${art.unidad} (mínimo ${n(art.stockMinimo)}).`, enlace: '/admin/stock',
      }, u?.usuarioId ?? null);
    }
    return { ok: true, datos: { grupoId } };
  },

  async moverStockVarios(empresaId, d) {
    // Como public.mover_stock_varios(): todo o nada; el error dice qué artículo falló.
    const error = (mensaje: string) => ({ ok: false as const, codigo: 'validacion' as const, mensaje });
    if (d.renglones.length === 0) return error('Agregá al menos un artículo.');
    if (d.renglones.length > 100) return error('Cargá hasta 100 renglones por vez.');
    if (new Set(d.renglones.map((r) => r.articuloId)).size !== d.renglones.length) return error('Hay un artículo repetido: sumá las cantidades en un solo renglón.');
    const e = estado();
    const movs = e.movimientos.length;
    const avisos = e.notificaciones.length;
    let hechos = 0;
    for (const r of d.renglones) {
      const res = await this.moverStock(empresaId, { ...d, articuloId: r.articuloId, cantidad: r.cantidad });
      if (!res.ok) {
        e.movimientos.length = movs;
        e.notificaciones.length = avisos;
        if (res.codigo === 'sin_permiso') return res;
        return error(`${e.articulos.get(r.articuloId)?.nombre ?? 'Artículo'}: ${res.mensaje}`);
      }
      if (res.datos.grupoId) hechos += 1;
    }
    return { ok: true, datos: { hechos } };
  },
} satisfies Partial<Repositorio> & ThisType<Repositorio>;
