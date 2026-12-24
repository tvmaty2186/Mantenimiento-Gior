import { ITEMS_CONTROL, itemsMal, type ControlVehiculo, type EntregaVehiculo } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';

const t = textos.vehiculos;

/** Color de la franja del dibujo: verde libre, azul en uso, gris dado de baja. */
export const colorVehiculo = (v: { activo: boolean }, enUso: boolean) => (!v.activo ? '#64748b' : enUso ? '#1d4ed8' : '#15803d');

export const conKm = (km: string) => t.km.replace('{n}', km);

/** Solapas en pastillas (la elegida, en color). */
export const clasesPastilla = (activa: boolean) =>
  `inline-flex min-h-11 items-center rounded-full border px-4 font-semibold whitespace-nowrap ${
    activa ? 'border-marca bg-marca text-sobre-marca' : 'border-borde bg-superficie text-texto hover:bg-marca-suave'
  }`;

/** Cómo lo recibió: los cinco puntos, o solo lo que está mal ("Todo bien" si no hay nada). */
export function ChipsControl({ control, soloMal = false }: { control: ControlVehiculo | null; soloMal?: boolean }) {
  if (!control) return null;
  if (soloMal && itemsMal(control).length === 0) return <span className="flex"><Insignia tono="exito">{t.todoBien}</Insignia></span>;
  return (
    <span className="flex flex-wrap gap-2">
      {(soloMal ? itemsMal(control) : ITEMS_CONTROL).map((i) => (
        <Insignia key={i} tono={control[i] ? 'exito' : 'peligro'}>{`${t[i]} ${control[i] ? t.bien : t.mal}`}</Insignia>
      ))}
    </span>
  );
}

/** Lo que contestó el que lo tenía antes. */
export function textoAnterior(e: EntregaVehiculo): string {
  if (!e.anterior) return '—';
  return (e.conforme === null ? t.noContesto : e.conforme ? t.dijoBien : t.dijoNo).replace('{quien}', e.anterior);
}
