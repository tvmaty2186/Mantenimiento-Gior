import { BellRing, CheckCheck } from 'lucide-react';
import type { GrupoLista } from '@gior/shared';
import { Boton, Insignia, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { fechaHora } from '@/lib/fechas';
import { Submenu } from '@/componentes/indicadores/Submenu';
import { leerTodos } from './acciones';

/**
 * Lista de avisos de la persona, en el panel (`/admin`) o en el portal del encargado (`/local`, ADR 125). En el panel
 * van separados (ADR 158): "Para hacer" (algo espera) y "Para enterarte" (llegadas, salidas y otras novedades).
 */
export async function ListaAvisos({ base, arriba, grupo }: { base: '/admin' | '/local'; arriba?: React.ReactNode; grupo?: GrupoLista }) {
  const { empresa } = await contexto();
  const repo = await repositorio();
  const [avisos, otros] = empresa
    ? await Promise.all([repo.notificaciones(empresa.id, grupo), grupo ? repo.notificaciones(empresa.id, grupo === 'hacer' ? 'saber' : 'hacer') : Promise.resolve([])])
    : [[], []];
  const cuantos = (lista: typeof avisos) => {
    const n = lista.filter((a) => !a.leida).length;
    return n > 0 ? ` (${n})` : '';
  };
  const [hacer, saber] = grupo === 'saber' ? [otros, avisos] : [avisos, otros];
  const sinLeer = avisos.some((a) => !a.leida);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.avisos}
        acciones={
          <>
            {sinLeer ? (
              <form action={leerTodos}>
                {grupo ? <input type="hidden" name="grupo" value={grupo} /> : null}
                <Boton type="submit" variante="secundario" icono={<CheckCheck className="size-5" />}>
                  {textos.botones.marcarLeidos}
                </Boton>
              </form>
            ) : null}
            <BotonEnlace href={`${base}/avisos/configurar`} variante="secundario" icono={<BellRing className="size-5" />}>
              {textos.titulos.misAvisos}
            </BotonEnlace>
          </>
        }
      />
      {arriba}
      {grupo ? (
        <Submenu
          etiqueta={textos.titulos.avisos}
          items={[
            { href: `${base}/avisos`, texto: `${textos.etiquetas.paraHacer}${cuantos(hacer)}`, activo: grupo === 'hacer' },
            { href: `${base}/avisos?ver=saber`, texto: `${textos.etiquetas.paraSaber}${cuantos(saber)}`, activo: grupo === 'saber' },
          ]}
        />
      ) : null}
      <section aria-label={textos.titulos.avisos} className="hoja p-5">
        {avisos.length === 0 ? (
          <p className="text-texto-2">{grupo === 'hacer' ? textos.mensajes.nadaParaHacer : grupo === 'saber' ? textos.mensajes.nadaParaSaber : textos.mensajes.sinAvisos}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-borde">
            {avisos.map((a) => (
              <li key={a.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <a
                    href={`${base}/avisos/ir/${a.id}`}
                    className={`inline-flex min-h-11 items-center text-marca underline underline-offset-4 sm:min-h-0 [overflow-wrap:anywhere] ${a.leida ? '' : 'font-semibold'}`}
                  >
                    {a.titulo}
                  </a>
                  {a.leida ? null : <Insignia tono="info">{textos.estados.sinLeer}</Insignia>}
                  <span className="numeros text-sm text-texto-2">{fechaHora(a.creadoEn)}</span>
                </div>
                {a.cuerpo ? <p className="text-texto-2 [overflow-wrap:anywhere]">{a.cuerpo}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
