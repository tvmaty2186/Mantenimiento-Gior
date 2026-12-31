import 'server-only';
import type { EstadoTecnicoHoy, Repositorio, TecnicoDelLocal } from '@/lib/datos/tipos';
import { diaDe, inicioDia, sumarDias } from '@/lib/fechas';
import { nombreDe } from './apoyo/nombres';
import { puedeEn, usuarioActual } from './apoyo/permisos';
import { puedeVerTicket } from './apoyo/tickets';
import { publicadosDemo } from './apoyo/turnos';
import { estado } from './estado';
import type { UsuarioDemo } from './tipos';

/** Como privado.en_turno_ahora(): en un turno publicado de trabajo o guardia (ADR 157). */
function enTurnoAhoraDemo(empresaId: string, usuarioId: string): boolean {
  const ahora = Date.now();
  return [...publicadosDemo().values()].some((t) => {
    const tipo = (t.fichaId ? estado().fichasTurno.get(t.fichaId)?.tipo : null) ?? t.tipo;
    return t.empresaId === empresaId && t.usuarioId === usuarioId && ['trabajo', 'guardia_activa', 'guardia_pasiva'].includes(tipo)
      && Date.parse(t.inicio) <= ahora && ahora < Date.parse(t.fin);
  });
}

/** Portal de los locales. */
export const portalDemo = {
  async visitaDelPedido(empresaId, ticketId) {
    // Como public.visita_del_pedido(): quien ve el ticket ve el técnico y el día de su OT.
    const t = estado().tickets.get(ticketId);
    if (!t || t.empresaId !== empresaId || !t.otId || !(await puedeVerTicket(t))) return null;
    const o = estado().ordenes.get(t.otId);
    if (!o || o.empresaId !== empresaId || o.estado === 'cancelada') return null;
    const tecnicos = [...o.asignados].sort((a, b) => Number(b.principal) - Number(a.principal)).map((a) => nombreDe(a.id)).filter(Boolean);
    return {
      otNumero: o.numero, estado: o.estado, programadaPara: o.programadaPara ?? null,
      iniciadaEn: o.iniciadaEn ?? null, finalizadaEn: o.finalizadaEn ?? null, tecnicos,
    };
  },

  async contactosDelPedido(empresaId, ticketId) {
    // Como public.contactos_del_pedido().
    const e = estado();
    const yo = await usuarioActual();
    const t = e.tickets.get(ticketId);
    if (!t || t.empresaId !== empresaId || !(await puedeVerTicket(t))) return [];
    const o = t.otId ? e.ordenes.get(t.otId) : undefined;
    const contacto = (id: string, referente: boolean) => {
      const u = e.usuarios.find((x) => x.usuarioId === id);
      const vale = u?.telefono && id !== yo?.usuarioId && u.membresias[empresaId] && !u.inactivo?.[empresaId];
      return vale ? [{ id, nombre: nombreDe(id), telefono: u.telefono!, referente }] : [];
    };
    const referentes = e.usuarios.filter((u) => u.locales?.[empresaId]?.includes(t.localId) && e.roles.get(u.membresias[empresaId] ?? '')?.nombre === 'Coordinador regional');
    const tecnicos = o && o.estado !== 'cancelada' && !o.finalizadaEn ? o.asignados.filter((a) => enTurnoAhoraDemo(empresaId, a.id)) : [];
    return [...tecnicos.flatMap((a) => contacto(a.id, false)), ...referentes.flatMap((u) => contacto(u.usuarioId, true))];
  },

  async tecnicosDelLocal(empresaId, localId) {
    // Como public.tecnicos_del_local(): referentes (Supervisor regional del local) y técnicos del local, con cómo están hoy.
    const e = estado();
    const local = e.locales.get(localId);
    if (!local || local.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.ver', localId))) return [];
    const activo = (u: UsuarioDemo) => !!u.membresias[empresaId] && !u.inactivo?.[empresaId];
    const referentes = e.usuarios.filter(
      (u) => activo(u) && u.locales?.[empresaId]?.includes(localId) && e.roles.get(u.membresias[empresaId]!)?.nombre === 'Coordinador regional',
    );
    const tecnicos = e.usuarios.filter(
      (u) => activo(u) && !referentes.includes(u) && e.perfiles.get(`${empresaId}|${u.usuarioId}`)?.locales.includes(localId),
    );
    const hoy = diaDe(new Date());
    const inicioHoy = inicioDia(hoy);
    const fila = (u: UsuarioDemo, referente: boolean): TecnicoDelLocal => {
      const ultima = e.marcasVisita
        .filter((m) => m.empresaId === empresaId && m.usuarioId === u.usuarioId && m.fecha >= inicioHoy)
        .sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
      const turnos = [...e.turnos.values()]
        .filter((t) => t.empresaId === empresaId && t.usuarioId === u.usuarioId && (t.fecha ?? diaDe(t.inicio)) === hoy)
        .map((t) => {
          const f = t.fichaId ? e.fichasTurno.get(t.fichaId) : undefined;
          return { t, f, tipo: f?.tipo ?? t.tipo };
        })
        .sort((a, b) => Number(a.tipo === 'guardia_pasiva') - Number(b.tipo === 'guardia_pasiva') || a.t.inicio.localeCompare(b.t.inicio));
      const tur = turnos[0];
      const trabajando = [...e.ordenes.values()].some(
        (o) => o.empresaId === empresaId && o.estado === 'en_curso' && o.asignados.some((a) => a.id === u.usuarioId),
      );
      const enLocal = ultima?.tipo === 'llegada';
      const estadoHoy: EstadoTecnicoHoy = enLocal
        ? ultima.localId === localId ? 'en_este_local' : 'en_otro_local'
        : trabajando ? 'trabajando'
        : tur?.tipo === 'trabajo' || tur?.tipo === 'guardia_activa' ? 'de_turno'
        : tur?.tipo === 'guardia_pasiva' ? 'de_guardia'
        : tur?.tipo === 'franco' ? 'franco'
        : tur ? 'no_disponible' : 'sin_turno';
      const trabaja = !!tur && ['trabajo', 'guardia_activa', 'guardia_pasiva'].includes(tur.tipo);
      const hora = (iso: string) => new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(11, 16);
      return {
        id: u.usuarioId,
        nombre: [u.nombre, u.apellido].filter(Boolean).join(' '),
        telefono: referente || enTurnoAhoraDemo(empresaId, u.usuarioId) ? u.telefono ?? null : null,
        referente,
        especialidades: (e.perfiles.get(`${empresaId}|${u.usuarioId}`)?.especialidades ?? [])
          .map((id) => e.areas.get(id)?.nombre ?? '').filter(Boolean).sort((a, b) => a.localeCompare(b, 'es')),
        estado: estadoHoy,
        turno: trabaja ? tur!.f?.nombre ?? (tur!.tipo === 'trabajo' ? 'Turno' : 'Guardia') : null,
        horario: !trabaja ? null
          : tur!.f ? (tur!.f.horaDesde && tur!.f.horaHasta ? `${tur!.f.horaDesde} a ${tur!.f.horaHasta}` : null)
          : `${hora(tur!.t.inicio)} a ${hora(tur!.t.fin)}`,
        desde: enLocal ? ultima.fecha : null,
      };
    };
    const lista = [...referentes.map((u) => fila(u, true)), ...tecnicos.map((u) => fila(u, false))];
    return lista.sort((a, b) =>
      Number(b.referente) - Number(a.referente)
      || Number(b.estado === 'en_este_local') - Number(a.estado === 'en_este_local')
      || a.nombre.localeCompare(b.nombre, 'es'));
  },

  async proximasVisitasLocal(empresaId, localId) {
    // Como public.proximas_visitas_local(): en curso, o programadas desde hoy y por 31 días.
    const local = estado().locales.get(localId);
    if (!local || local.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.ver', localId))) return [];
    const hoy = diaDe(new Date());
    const desde = inicioDia(hoy);
    const hasta = inicioDia(sumarDias(hoy, 32));
    return [...estado().ordenes.values()]
      .filter((o) => o.empresaId === empresaId && o.localId === localId)
      .filter((o) => o.estado === 'en_curso'
        || (['nueva', 'asignada', 'pausada', 'devuelta'].includes(o.estado)
          && !!o.programadaPara && o.programadaPara >= desde && o.programadaPara < hasta))
      .sort((a, b) => Number(a.estado !== 'en_curso') - Number(b.estado !== 'en_curso')
        || (a.programadaPara ?? '9').localeCompare(b.programadaPara ?? '9') || a.numero - b.numero)
      .slice(0, 60)
      .map((o) => ({
        otId: o.id, otNumero: o.numero, titulo: o.titulo, tipo: o.tipo, estado: o.estado,
        programadaPara: o.programadaPara ?? null, iniciadaEn: o.iniciadaEn ?? null,
        tecnicos: [...o.asignados].sort((x, y) => Number(y.principal) - Number(x.principal)).map((x) => nombreDe(x.id)).filter(Boolean),
      }));
  },
} satisfies Partial<Repositorio>;
