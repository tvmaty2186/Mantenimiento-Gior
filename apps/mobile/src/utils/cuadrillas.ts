import { fechaLatina, horaLatina, nombresJuntos, vigentes, type EstadoMiCuadrilla, type MiCuadrilla } from '@gior/shared';
import { textos } from '@gior/ui/textos';

export interface VistaCuadrilla {
  estado: 'invitado' | 'espera' | 'juntos';
  titulo: string;
  /** Segundo renglón: desde cuándo, quién la armó o a quién se espera. */
  detalles: string[];
  /** Quienes quieren sumarse y esperan que yo confirme. */
  pedidos: Array<{ integranteId: string; titulo: string }>;
}

/** Qué dice la tarjeta de una cuadrilla mía (ADR 154). */
export function vistaCuadrilla(c: MiCuadrilla, usuarioId: string, hoy: string): VistaCuadrilla {
  const m = textos.mensajes;
  const otros = vigentes(c).filter((i) => i.usuarioId !== usuarioId);
  const de = (estado: string) => otros.filter((i) => i.estado === estado).map((i) => i.nombre);
  const juntos = (nombres: string[]) => nombresJuntos(nombres);
  const todos = juntos(otros.map((i) => i.nombre));
  const dia = c.fecha === hoy ? [] : [fechaLatina(c.fecha)];

  if (c.estado === 'invitado') {
    const titulo = !c.desdePanel
      ? m.teSumaron.replace('{quien}', c.sumadoPor)
      : c.fecha === hoy
        ? m.teSumoPanel.replace('{quienes}', todos)
        : m.teSumoPanelDia.replace('{dia}', fechaLatina(c.fecha)).replace('{quienes}', todos);
    const resto = juntos(otros.map((i) => i.nombre).filter((n) => n !== c.sumadoPor));
    return {
      estado: 'invitado',
      titulo,
      detalles: c.desdePanel ? [textos.etiquetas.laArmo.replace('{quien}', c.sumadoPor)] : resto ? [textos.etiquetas.tambienVa.replace('{quienes}', resto)] : [],
      pedidos: [],
    };
  }
  if (c.estado === 'espera') {
    // Si ya hay gente confirmada, confirma cualquiera de ellos; si no, los que invité.
    const quien = de('confirmado').length ? de('confirmado') : de('invitado');
    return { estado: 'espera', titulo: m.esperandoQueConfirme.replace('{quienes}', juntos(quien)), detalles: dia, pedidos: [] };
  }
  const confirmados = de('confirmado');
  const faltan = de('invitado');
  return {
    estado: 'juntos',
    titulo: m.enCuadrillaCon.replace('{quienes}', juntos(confirmados.length ? confirmados : faltan)),
    detalles: [
      ...dia,
      ...(c.desde && c.fecha === hoy ? [textos.etiquetas.desdeHora.replace('{hora}', horaLatina(c.desde))] : []),
      ...(faltan.length ? [m.esperandoQueConfirme.replace('{quienes}', juntos(faltan))] : []),
    ],
    pedidos: otros.filter((i) => i.estado === 'espera').map((i) => ({ integranteId: i.id, titulo: m.quiereSumarse.replace('{quien}', i.nombre) })),
  };
}

/** Con quiénes está confirmado hoy (lo que carga queda también para ellos). */
export function companerosDeHoy(cuadrillas: readonly MiCuadrilla[], usuarioId: string, hoy: string): string[] {
  const c = cuadrillas.find((x) => x.fecha === hoy && x.estado === 'confirmado');
  return c ? vigentes(c).filter((i) => i.usuarioId !== usuarioId && i.estado === 'confirmado').map((i) => i.nombre) : [];
}

/** Los vehículos para elegir (ADR 155): el que llevo, los libres y los que tiene otro (no se pueden tocar). */
export function opcionesVehiculo(datos: EstadoMiCuadrilla | null, cuadrillaId?: string) {
  const actual = datos ? (cuadrillaId ? (datos.cuadrillas.find((c) => c.cuadrillaId === cuadrillaId)?.vehiculo ?? null) : datos.vehiculo) : null;
  const opciones = (datos?.vehiculos ?? []).map((v) => ({ v, mio: v.id === actual?.id, deOtro: v.id === actual?.id ? null : v.loTiene }));
  return { actual, opciones };
}
