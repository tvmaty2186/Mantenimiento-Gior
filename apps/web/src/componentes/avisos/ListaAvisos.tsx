import { BellRing, CheckCheck } from 'lucide-react';
import { Boton, Insignia, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { fechaHora } from '@/lib/fechas';
import { leerTodos } from './acciones';

/** Lista de avisos de la persona, en el panel (`/admin`) o en el portal del encargado (`/local`, ADR 125). */
export async function ListaAvisos({ base, arriba }: { base: '/admin' | '/local'; arriba?: React.ReactNode }) {
  const { empresa } = await contexto();
  const avisos = empresa ? await (await repositorio()).notificaciones(empresa.id) : [];
  const sinLeer = avisos.some((a) => !a.leida);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.avisos}
        acciones={
          <>
            {sinLeer ? (
              <form action={leerTodos}>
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
      <section aria-label={textos.titulos.avisos} className="hoja p-5">
        {avisos.length === 0 ? (
          <p className="text-texto-2">{textos.mensajes.sinAvisos}</p>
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
