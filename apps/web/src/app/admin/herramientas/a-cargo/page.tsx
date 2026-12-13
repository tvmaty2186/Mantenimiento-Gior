import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { CATEGORIA_ARTICULO, ESTADO_HERRAMIENTA, TIPO_ENTREGA_HERRAMIENTA, cantidadConUnidad } from '@/componentes/estados';
import { diaConAnio, diaDe, fechaHora } from '@/lib/fechas';
import { estadoReposicion } from '@/lib/datos/herramientas';

export const metadata: Metadata = { title: 'Qué tiene cada técnico' };

/** Herramientas a cargo, préstamos y la ropa y EPP recibidos por cada técnico (RF-STK-08e/f, ADR 036). */
export default async function PaginaACargo() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'herramientas.ver') || puede(permisos, 'herramientas.administrar'))) notFound();
  const lista = await (await repositorio()).aCargo(empresa.id);
  const ahora = Date.now();
  const hoy = diaDe(new Date(ahora));
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/herramientas" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.aCargo} ayuda={textos.ayudas.aCargo} />
      {lista.length === 0 ? <p className="hoja p-5 text-texto-2">{textos.mensajes.sinACargo}</p> : null}
      <div className="grid gap-6 xl:grid-cols-2">
        {lista.map((t) => {
          const aReponer = t.recibido.filter((r) => estadoReposicion(r.reponerEl, hoy) === 'vencido').length;
          const vencidos = t.herramientas.filter((h) => h.tenencia?.vence && new Date(h.tenencia.vence).getTime() <= ahora).length;
          return (
            <section key={t.tecnicoId} aria-labelledby={`t-${t.tecnicoId}`} className="hoja flex min-w-0 flex-col gap-4 p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 id={`t-${t.tecnicoId}`} className="text-xl font-semibold">
                  {t.tecnicoNombre}
                </h2>
                {vencidos > 0 ? <Insignia tono="peligro">{textos.estados.prestamoVencido}</Insignia> : null}
                {aReponer > 0 ? <Insignia tono="peligro">{textos.estados.reponer}</Insignia> : null}
              </div>
              <h3 className="font-semibold">{textos.etiquetas.herramientasACargo}</h3>
              {t.herramientas.length === 0 ? (
                <p className="text-texto-2">—</p>
              ) : (
                <ul className="flex flex-col divide-y divide-borde">
                  {t.herramientas.map((h) => {
                    const vencido = !!h.tenencia?.vence && new Date(h.tenencia.vence).getTime() <= ahora;
                    return (
                      <li key={h.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                        <Link href={`/admin/herramientas/${encodeURIComponent(h.id)}`} className="numeros inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0">
                          {h.codigo}
                        </Link>
                        <span className="min-w-0 flex-1 basis-40">{h.nombre}</span>
                        {h.tenencia ? <span className="text-sm text-texto-2">{TIPO_ENTREGA_HERRAMIENTA[h.tenencia.modalidad]}</span> : null}
                        {h.tenencia?.vence ? (
                          <span className={vencido ? 'numeros text-sm font-semibold text-peligro' : 'numeros text-sm text-texto-2'}>
                            {fechaHora(h.tenencia.vence)}
                          </span>
                        ) : null}
                        {vencido ? (
                          <Insignia tono="peligro">{textos.estados.prestamoVencido}</Insignia>
                        ) : (
                          <Insignia tono={ESTADO_HERRAMIENTA[h.estado].tono}>{ESTADO_HERRAMIENTA[h.estado].texto}</Insignia>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <h3 className="font-semibold">{textos.etiquetas.eppRecibido}</h3>
              {t.recibido.length === 0 ? (
                <p className="text-texto-2">—</p>
              ) : (
                <ul className="flex flex-col divide-y divide-borde">
                  {t.recibido.map((r, n) => {
                    const rep = estadoReposicion(r.reponerEl, hoy);
                    return (
                      <li key={n} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                        <span className="numeros font-semibold">{cantidadConUnidad(r.cantidad, r.unidad)}</span>
                        <span className="min-w-0 flex-1 basis-40">{r.nombre}</span>
                        <span className="text-sm text-texto-2">{CATEGORIA_ARTICULO[r.categoria]}</span>
                        <span className="numeros text-sm text-texto-2">{fechaHora(r.fecha)}</span>
                        {r.reponerEl ? (
                          <span className={rep === 'vencido' ? 'numeros text-sm font-semibold text-peligro' : 'numeros text-sm text-texto-2'}>
                            {textos.etiquetas.reponerEl} {diaConAnio(r.reponerEl)}
                          </span>
                        ) : null}
                        {rep === 'vencido' ? <Insignia tono="peligro">{textos.estados.reponer}</Insignia> : null}
                        {rep === 'pronto' ? <Insignia tono="alerta">{textos.estados.reponerPronto}</Insignia> : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
