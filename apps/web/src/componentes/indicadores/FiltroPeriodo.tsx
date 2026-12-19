import { Filter } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { atajosPeriodo, type leerPeriodo } from '@/lib/periodo';

/** Desde, hasta y períodos rápidos, como en Reportes (ADR 049). `ruta`: a dónde vuelve el formulario. */
export function FiltroPeriodo({ ruta, periodo }: { ruta: string; periodo: ReturnType<typeof leerPeriodo> }) {
  return (
    <>
      <form method="get" action={ruta} className="hoja flex flex-wrap items-end gap-4 p-5 print:hidden">
        <Campo etiqueta={textos.etiquetas.desde} className="w-44">
          <Entrada type="date" name="desde" defaultValue={periodo.desde} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.hasta} className="w-44">
          <Entrada type="date" name="hasta" defaultValue={periodo.hasta} />
        </Campo>
        <Boton type="submit" variante="secundario" icono={<Filter className="size-5" />}>
          {textos.botones.filtrarReporte}
        </Boton>
        <nav aria-label={textos.etiquetas.atajosPeriodo} className="flex flex-wrap gap-2">
          {atajosPeriodo().map((a) => (
            <BotonEnlace
              key={a.clave}
              href={`${ruta}?desde=${a.desde}&hasta=${a.hasta}`}
              variante={a.desde === periodo.desde && a.hasta === periodo.hasta ? 'secundario' : 'terciario'}
            >
              {textos.botones[a.clave]}
            </BotonEnlace>
          ))}
        </nav>
      </form>
      {periodo.invalida ? <Alerta tono="alerta">{textos.mensajes.fechaInvalidaReporte}</Alerta> : null}
      {periodo.invertidas ? <Alerta tono="alerta">{textos.mensajes.fechasInvertidas}</Alerta> : null}
    </>
  );
}
