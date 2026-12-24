import { ITEMS_CONTROL, fechaLatina, leerKilometros, miles, type ControlVehiculo, type ItemControl, type MiVehiculo, type MultaVehiculo } from '@gior/shared';
import { textos } from '@gior/ui/textos';

const t = textos.vehiculos;

export type ControlEnCurso = Partial<Record<ItemControl, boolean>>;

/** Lo que falta para poder recibirlo, o los datos listos para mandar. */
export function revisarControl(c: ControlEnCurso, km: string, ultimos: number | null): { errores: { control?: string; km?: string } } | { control: ControlVehiculo; kilometros: number } {
  const errores: { control?: string; km?: string } = {};
  if (ITEMS_CONTROL.some((i) => c[i] === undefined)) errores.control = t.faltaControl;
  const kilometros = leerKilometros(km);
  if (kilometros === null) errores.km = t.faltanKm;
  else if (ultimos !== null && kilometros < ultimos) errores.km = `${t.laUltimaVez.replace('{n}', miles(ultimos))} Revisá el número.`;
  return errores.control || errores.km || kilometros === null ? { errores } : { control: c as ControlVehiculo, kilometros };
}

/** "Es del 12/12/2026 a las 10:32, cuando lo llevabas vos." y abajo el motivo, el lugar y el importe. */
export function textoMulta(m: MultaVehiculo): { cuando: string; detalle: string } {
  const dia = m.hora ? `${fechaLatina(m.fecha)} a las ${m.hora.slice(0, 5)}` : fechaLatina(m.fecha);
  return {
    cuando: t.esDel.replace('{dia}', dia),
    detalle: [m.motivo, m.lugar, m.importe !== null ? `$ ${miles(m.importe)}` : null, m.venceEl ? t.venceEl.replace('{dia}', fechaLatina(m.venceEl)) : null].filter(Boolean).join(' · '),
  };
}

/** Los que puede tomar: libres primero, sin el que ya lleva. */
export function paraTomar(d: MiVehiculo) {
  return d.vehiculos.filter((v) => v.id !== d.actual?.vehiculo.id).sort((a, b) => Number(a.loTieneId !== null) - Number(b.loTieneId !== null));
}
