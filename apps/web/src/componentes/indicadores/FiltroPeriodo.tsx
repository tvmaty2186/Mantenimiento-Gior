import { Filter } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { atajosPeriodo, type leerPeriodo } from '@/lib/periodo';

/**
 * Desde, hasta y períodos rápidos, como en Reportes (ADR 049). `ruta`: a dónde vuelve el formulario.
 * `fijos`: lo que ya estaba elegido (pestaña, local…) y no se pierde al cambiar las fechas. `ayuda`: qué fecha se mira.
 */
export function FiltroPeriodo({ ruta, periodo, fijos = {}, ayuda, boton = textos.botones.filtrarReporte }: { ruta: string; periodo: ReturnType<typeof leerPeriodo>; fijos?: Record<string, string>; ayuda?: string; boton?: string }) {
  return (
    <>
      <form method="get" action={ruta} className="hoja flex flex-wrap items-end gap-x-4 gap-y-3 p-4 sm:p-5 print:hidden">
        {ayuda ? <p className="w-full text-texto-2">{ayuda}</p> : null}
        {Object.entries(fijos).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <Campo etiqueta={textos.etiquetas.desde} className="min-w-0 flex-1 basis-32 sm:w-44 sm:flex-none">
          <Entrada type="date" name="desde" defaultValue={periodo.desde} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.hasta} className="min-w-0 flex-1 basis-32 sm:w-44 sm:flex-none">
          <Entrada type="date" name="hasta" defaultValue={periodo.hasta} />
        </Campo>
        <Boton type="submit" variante="secundario" icono={<Filter className="size-5" />}>
          {boton}
        </Boton>
        <nav aria-label={textos.etiquetas.atajosPeriodo} className="-mx-3 flex flex-wrap sm:mx-0 sm:gap-2">
          {atajosPeriodo().map((a, i, todos) => (
            <BotonEnlace
              key={a.clave}
              href={`${ruta}?${new URLSearchParams({ ...fijos, desde: a.desde, hasta: a.hasta })}`}
              // Si dos atajos dan el mismo rango, se marca solo el primero.
              variante={todos.findIndex((x) => x.desde === periodo.desde && x.hasta === periodo.hasta) === i ? 'secundario' : 'terciario'}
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
