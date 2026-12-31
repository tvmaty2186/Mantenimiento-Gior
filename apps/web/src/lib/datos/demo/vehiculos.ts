import 'server-only';
import type { EntregaVehiculo, EventoVehiculo } from '@gior/shared';
import type { Repositorio } from '@/lib/datos/tipos';
import { diaDe, inicioDia, sumarDias } from '@/lib/fechas';
import { notificarDemo } from './apoyo/avisos';
import { alcanceCuadrillas } from './apoyo/cuadrillas';
import { nombreDe } from './apoyo/nombres';
import { CONFLICTO, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { tieneVehiculoDemo } from './apoyo/vehiculos';
import { estado } from './estado';
import { entregaDemo } from './inicial/vehiculos';
import type { EntregaVehiculoDemo, EventoVehiculoDemo } from './tipos';

const verEntregaDemo = ({ anteriorId, ...x }: EntregaVehiculoDemo): EntregaVehiculo => ({
  ...x, quien: nombreDe(x.usuarioId), anterior: anteriorId ? nombreDe(anteriorId) : null, pedidaPor: '',
});
function verEventoDemo({ reglaId, avisoAntes, creadoPor, cerradoPorId, ...x }: EventoVehiculoDemo): EventoVehiculo {
  const km = estado().vehiculos.find((v) => v.id === x.vehiculoId)?.kilometros ?? null;
  const toca = x.estado === 'pendiente' && (!reglaId || (x.venceKm !== null && km !== null && km >= x.venceKm - avisoAntes)
    || (x.venceEl !== null && diaDe(new Date()) >= sumarDias(x.venceEl, -avisoAntes)));
  return { ...x, automatico: reglaId !== null, toca, pidio: creadoPor && !reglaId ? nombreDe(creadoPor) : null, cerradoPor: cerradoPorId ? nombreDe(cerradoPorId) : null };
}
/** Como privado.revisar_eventos(): el próximo de cada regla que no tiene uno abierto. */
function revisarEventosDemo(empresaId: string) {
  const e = estado();
  for (const r of e.reglasVehiculo.filter((x) => x.empresaId === empresaId && x.activo)) {
    for (const v of e.vehiculos.filter((x) => x.empresaId === empresaId && x.activo && (!r.vehiculoId || r.vehiculoId === x.id))) {
      const suyos = e.eventosVehiculo.filter((x) => x.reglaId === r.id && x.vehiculoId === v.id);
      if (suyos.some((x) => x.estado === 'pendiente')) continue;
      const ult = suyos.sort((a, b) => (b.cerradoEn ?? '').localeCompare(a.cerradoEn ?? ''))[0];
      const hecho = ult?.estado === 'hecho';
      let venceKm: number | null = null;
      let venceEl: string | null = null;
      if (r.tipo === 'cada_meses') {
        const d = new Date(`${!ult ? diaDe(new Date()) : hecho ? diaDe(ult.cerradoEn!) : ult.venceEl}T12:00:00Z`);
        d.setUTCMonth(d.getUTCMonth() + r.valor);
        venceEl = d.toISOString().slice(0, 10);
      } else if (v.kilometros === null || (r.tipo === 'a_km' && (ult || v.kilometros >= r.valor))) continue;
      else if (r.tipo === 'a_km') venceKm = r.valor;
      else venceKm = !ult ? (Math.floor(v.kilometros / r.valor) + 1) * r.valor : ((hecho ? ult.cerradoKm : ult.venceKm) ?? v.kilometros) + r.valor;
      e.eventosVehiculo.push({
        id: `evt-${crypto.randomUUID()}`, vehiculoId: v.id, reglaId: r.id, avisoAntes: r.avisoAntes, titulo: r.titulo, detalle: null, venceKm, venceEl,
        estado: 'pendiente', creadoEn: new Date().toISOString(), creadoPor: null, cerradoEn: null, cerradoPorId: null, cerradoKm: null,
      });
    }
  }
}

/** Vehículos. */
export const vehiculosDemo = {
  async estadoVehiculos(empresaId) {
    if (!(await puedeEn(empresaId, 'vehiculos.administrar'))) return null;
    const e = estado();
    return e.vehiculos
      .filter((v) => v.empresaId === empresaId)
      .map(({ empresaId: _e, ...v }) => {
        const suyas = e.entregasVehiculo.filter((x) => x.vehiculoId === v.id);
        const ultima = suyas.filter((x) => x.desde).sort((a, b) => b.desde!.localeCompare(a.desde!))[0];
        const pendiente = suyas.find((x) => x.estado === 'pendiente');
        return {
          ...v,
          ultima: ultima ? verEntregaDemo(ultima) : null,
          pendiente: pendiente ? verEntregaDemo(pendiente) : null,
          eventos: e.eventosVehiculo.filter((x) => x.vehiculoId === v.id && x.estado === 'pendiente').map(verEventoDemo)
            .sort((a, b) => (a.venceEl ?? '9').localeCompare(b.venceEl ?? '9') || (a.venceKm ?? 9e9) - (b.venceKm ?? 9e9)),
          multasSinPagar: e.multasVehiculo.filter((m) => m.vehiculoId === v.id && !m.anulada && !m.pagadaEn).length,
        };
      })
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
  },

  async historialVehiculo(empresaId, vehiculoId) {
    const e = estado();
    const v = e.vehiculos.find((x) => x.id === vehiculoId && x.empresaId === empresaId);
    if (!v || !(await puedeEn(empresaId, 'vehiculos.administrar'))) return null;
    return {
      entregas: e.entregasVehiculo.filter((x) => x.vehiculoId === vehiculoId && x.desde).sort((a, b) => b.desde!.localeCompare(a.desde!)).map(verEntregaDemo),
      eventos: e.eventosVehiculo.filter((x) => x.vehiculoId === vehiculoId && x.estado !== 'pendiente').sort((a, b) => b.cerradoEn!.localeCompare(a.cerradoEn!)).map(verEventoDemo),
      multas: e.multasVehiculo.filter((m) => m.vehiculoId === vehiculoId).sort((a, b) => b.fecha.localeCompare(a.fecha))
        .map((m) => ({ ...m, vehiculo: v.nombre, quien: m.usuarioId ? nombreDe(m.usuarioId) : null })),
    };
  },

  async guardarVehiculo(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'vehiculos.administrar'))) return SIN_PERMISO;
    const e = estado();
    const otros = e.vehiculos.filter((v) => v.empresaId === empresaId && v.id !== id);
    if (otros.some((v) => v.nombre.toLowerCase() === datos.nombre.toLowerCase() || (datos.patente && v.patente === datos.patente))) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya hay un vehículo con ese nombre o patente.' };
    }
    if (!id) {
      const nuevo = { ...datos, id: `veh-${crypto.randomUUID()}`, empresaId, version: 1 };
      e.vehiculos.push(nuevo);
      revisarEventosDemo(empresaId);
      return { ok: true, datos: { id: nuevo.id } };
    }
    const v = e.vehiculos.find((x) => x.id === id && x.empresaId === empresaId);
    if (!v) return SIN_PERMISO;
    if (v.version !== version) return CONFLICTO;
    Object.assign(v, datos, { version: v.version + 1 });
    if (!v.activo) {
      for (const x of e.entregasVehiculo.filter((y) => y.vehiculoId === id)) {
        if (x.estado === 'pendiente') x.estado = 'cancelada';
        if (x.estado === 'vigente') Object.assign(x, { estado: 'terminada', hasta: new Date().toISOString() });
      }
    }
    revisarEventosDemo(empresaId);
    return { ok: true, datos: { id } };
  },

  async entregarVehiculo(empresaId, vehiculoId, usuarioId) {
    // Como public.entregar_vehiculo(), para quien usa el panel.
    const alcance = await alcanceCuadrillas(empresaId);
    const e = estado();
    const v = e.vehiculos.find((x) => x.id === vehiculoId && x.empresaId === empresaId && x.activo);
    const tiene = tieneVehiculoDemo(vehiculoId);
    if (!alcance || (tiene && !alcance(tiene.usuarioId)) || (usuarioId && !alcance(usuarioId))) return SIN_PERMISO;
    if (!v) return { ok: false, codigo: 'validacion', mensaje: 'Ese vehículo no está en la lista.' };
    if (usuarioId && tiene?.usuarioId === usuarioId) return { ok: false, codigo: 'validacion', mensaje: `Ese vehículo ya lo tiene ${nombreDe(usuarioId)}.` };
    for (const x of e.entregasVehiculo) if (x.estado === 'pendiente' && (x.vehiculoId === vehiculoId || x.usuarioId === usuarioId)) x.estado = 'cancelada';
    if (!usuarioId) {
      if (tiene) Object.assign(tiene, { estado: 'terminada', hasta: new Date().toISOString() });
      return { ok: true };
    }
    e.entregasVehiculo.push(entregaDemo(`evh-${crypto.randomUUID()}`, vehiculoId, usuarioId, '', { estado: 'pendiente', desdePanel: true, desde: null, kilometros: null, control: null }));
    notificarDemo(empresaId, usuarioId, 'vehiculo.entrega', `Te toca llevar ${v.nombre}`, 'Completá el control para recibirlo.', '');
    return { ok: true };
  },

  async cancelarEntregaVehiculo(entregaId) {
    const e = estado();
    const x = e.entregasVehiculo.find((y) => y.id === entregaId);
    const v = e.vehiculos.find((y) => y.id === x?.vehiculoId);
    if (!x || !v || !(await alcanceCuadrillas(v.empresaId))?.(x.usuarioId)) return SIN_PERMISO;
    if (x.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'Esa entrega ya se resolvió.' };
    x.estado = 'cancelada';
    return { ok: true };
  },

  async quienTeniaVehiculo(empresaId, vehiculoId, fecha, hora) {
    if (!(await puedeEn(empresaId, 'vehiculos.administrar'))) return [];
    const ini = Date.parse(inicioDia(fecha, hora ?? '00:00'));
    const fin = ini + (hora ? 60_000 : 86_400_000);
    if (ini > Date.now()) return [];
    return estado()
      .entregasVehiculo.filter((x) => x.vehiculoId === vehiculoId && x.desde && Date.parse(x.desde) < fin && (!x.hasta || Date.parse(x.hasta) > ini))
      .sort((a, b) => a.desde!.localeCompare(b.desde!))
      .map((x) => ({ id: x.usuarioId, nombre: nombreDe(x.usuarioId), desde: x.desde!, hasta: x.hasta }));
  },

  async reglasVehiculo(empresaId) {
    if (!(await puedeEn(empresaId, 'vehiculos.administrar'))) return [];
    return estado().reglasVehiculo.filter((r) => r.empresaId === empresaId).map(({ empresaId: _e, ...r }) => r).sort((a, b) => Number(b.activo) - Number(a.activo));
  },

  async guardarReglaVehiculo(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'vehiculos.administrar'))) return SIN_PERMISO;
    const e = estado();
    const r = id ? e.reglasVehiculo.find((x) => x.id === id && x.empresaId === empresaId) : null;
    if (id && !r) return SIN_PERMISO;
    if (r) {
      if (r.version !== version) return CONFLICTO;
      Object.assign(r, datos, { version: r.version + 1 });
      e.eventosVehiculo = e.eventosVehiculo.filter((x) => x.reglaId !== id || x.estado !== 'pendiente');
    } else e.reglasVehiculo.push({ ...datos, id: `reg-${crypto.randomUUID()}`, empresaId, version: 1 });
    revisarEventosDemo(empresaId);
    return { ok: true };
  },

  async crearEventoVehiculo(empresaId, vehiculoId, datos) {
    const u = await usuarioActual();
    const e = estado();
    const v = e.vehiculos.find((x) => x.id === vehiculoId && x.empresaId === empresaId && x.activo);
    if (!u || !v || !(await puedeEn(empresaId, 'vehiculos.administrar'))) return SIN_PERMISO;
    e.eventosVehiculo.push({
      id: `evt-${crypto.randomUUID()}`, vehiculoId, reglaId: null, avisoAntes: 0, ...datos, venceKm: null, estado: 'pendiente',
      creadoEn: new Date().toISOString(), creadoPor: u.usuarioId, cerradoEn: null, cerradoPorId: null, cerradoKm: null,
    });
    notificarDemo(empresaId, tieneVehiculoDemo(vehiculoId)?.usuarioId ?? null, 'vehiculo.evento', `${datos.titulo}: ${v.nombre}`, `Lo pidió ${nombreDe(u.usuarioId)}.`, '');
    return { ok: true };
  },

  async cerrarEventoVehiculo(eventoId, hecho) {
    const u = await usuarioActual();
    const e = estado();
    const x = e.eventosVehiculo.find((y) => y.id === eventoId);
    const v = e.vehiculos.find((y) => y.id === x?.vehiculoId);
    if (!u || !x || !v || !(await puedeEn(v.empresaId, 'vehiculos.administrar'))) return SIN_PERMISO;
    if (x.estado !== 'pendiente') return { ok: false, codigo: 'validacion', mensaje: 'Ese pendiente ya se cerró.' };
    Object.assign(x, { estado: hecho ? 'hecho' : 'cancelado', cerradoEn: new Date().toISOString(), cerradoPorId: u.usuarioId, cerradoKm: v.kilometros });
    revisarEventosDemo(v.empresaId);
    return { ok: true };
  },

  async guardarMultaVehiculo(empresaId, id, datos, version) {
    const e = estado();
    const v = e.vehiculos.find((x) => x.id === datos.vehiculoId && x.empresaId === empresaId);
    if (!v || !(await puedeEn(empresaId, 'vehiculos.administrar'))) return SIN_PERMISO;
    if (datos.fecha > diaDe(new Date())) return { ok: false, codigo: 'validacion', mensaje: 'Revisá la fecha de la multa.' };
    if (datos.acta && e.multasVehiculo.some((m) => m.id !== id && !m.anulada && m.acta?.toLowerCase() === datos.acta!.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya cargaste una multa con ese número de acta.' };
    }
    const m = id ? e.multasVehiculo.find((x) => x.id === id && x.vehiculoId === v.id) : null;
    if (id && !m) return SIN_PERMISO;
    if (m && m.version !== version) return CONFLICTO;
    const avisar = datos.usuarioId !== (m?.usuarioId ?? null) && !datos.anulada;
    if (m) Object.assign(m, datos, { version: m.version + 1, ...(datos.usuarioId !== m.usuarioId ? { eraYo: null } : {}) });
    else e.multasVehiculo.push({ ...datos, id: `mul-${crypto.randomUUID()}`, eraYo: null, version: 1 });
    if (avisar) notificarDemo(empresaId, datos.usuarioId, 'vehiculo.multa', `Llegó una multa de ${v.nombre}`, `${datos.motivo}.`, '');
    return { ok: true };
  },
} satisfies Partial<Repositorio>;
