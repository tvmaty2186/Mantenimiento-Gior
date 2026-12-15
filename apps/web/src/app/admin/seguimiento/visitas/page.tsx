import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { Filter } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Boton, Campo, Entrada, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_ORDEN, codigoOrden } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { atajosPeriodo, leerPeriodo } from '@/lib/periodo';
import { resumirMarcas, resumirVisitas } from '@/lib/visitas';

export const metadata: Metadata = { title: 'Control de visitas' };

const metros = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km`);
const horas = (min: number) => (min / 60).toLocaleString('es-AR', { maximumFractionDigits: 1 });

/** Control de visitas (ADR 071): si cada acción de la app se hizo en el local, por técnico y en detalle lo hecho lejos. */
export default async function PaginaVisitas({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'tecnicos.consultar_ubicacion')) notFound();
  const periodo = leerPeriodo(await searchParams);
  const repo = await repositorio();
  const acciones = periodo.invertidas ? [] : await repo.accionesConUbicacion(empresa.id, periodo.desdeIso, periodo.hastaIso);
  const marcas = periodo.invertidas ? [] : await repo.marcasVisita(empresa.id, periodo.desdeIso, periodo.hastaIso);
  const { tecnicos, lejos } = resumirVisitas(acciones);
  const marcadas = resumirMarcas(marcas);

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.controlVisitas} ayuda={textos.ayudas.controlVisitas} />
      <form method="get" className="hoja flex flex-wrap items-end gap-4 p-5">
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
              href={`/admin/seguimiento/visitas?desde=${a.desde}&hasta=${a.hasta}`}
              variante={a.desde === periodo.desde && a.hasta === periodo.hasta ? 'secundario' : 'terciario'}
            >
              {textos.botones[a.clave]}
            </BotonEnlace>
          ))}
        </nav>
      </form>
      {periodo.invalida ? <Alerta tono="alerta">{textos.mensajes.fechaInvalidaReporte}</Alerta> : null}
      {periodo.invertidas ? <Alerta tono="alerta">{textos.mensajes.fechasInvertidas}</Alerta> : null}
      {!periodo.invertidas && acciones.length === 0 && marcas.length === 0 ? <Alerta tono="info">{textos.mensajes.sinAccionesUbicacion}</Alerta> : null}

      {marcadas.visitas.length > 0 ? (
        <section aria-labelledby="llegadas" className="hoja flex flex-col gap-4 p-5">
          <h2 id="llegadas" className="text-xl font-semibold">{textos.titulos.llegadasYSalidas}</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.tecnico}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.visitasMarcadas}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.vecesLejos}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.horasMarcadas}</th>
                </tr>
              </thead>
              <tbody>
                {marcadas.tecnicos.map((t) => (
                  <tr key={t.tecnico} className="border-b border-borde last:border-0">
                    <th scope="row" className="py-2 pr-4 font-semibold">{t.tecnico}</th>
                    <td className="numeros py-2 pr-4 text-right">{t.visitas}</td>
                    <td className="numeros py-2 pr-4 text-right">
                      {t.lejos > 0 ? <Insignia tono="alerta">{String(t.lejos)}</Insignia> : 0}
                    </td>
                    <td className="numeros py-2 pr-4 text-right">{horas(t.minutos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.tecnico}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.local}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.llego}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.seFue}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.horasMarcadas}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.distanciaAlLlegar}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.distanciaAlIrse}</th>
                </tr>
              </thead>
              <tbody>
                {marcadas.visitas.map((v) => (
                  <tr key={v.id} className="border-b border-borde last:border-0">
                    <td className="py-2 pr-4">{v.tecnico}</td>
                    <td className="py-2 pr-4">
                      <span className="flex flex-wrap items-center gap-2">
                        {v.localNombre}
                        {v.lejos ? <Insignia tono="alerta">{textos.estados.lejos}</Insignia> : null}
                      </span>
                    </td>
                    <td className="numeros py-2 pr-4">{fechaHora(v.llegada)}</td>
                    <td className="numeros py-2 pr-4">
                      {v.salida ? fechaHora(v.salida) : <Insignia tono="info">{textos.estados.sigueEnElLocal}</Insignia>}
                    </td>
                    <td className="numeros py-2 pr-4 text-right">{v.minutos === null ? '—' : horas(v.minutos)}</td>
                    <td className="numeros py-2 pr-4 text-right">{v.distanciaLlegadaM === null ? '—' : metros(v.distanciaLlegadaM)}</td>
                    <td className="numeros py-2 pr-4 text-right">{v.distanciaSalidaM === null ? '—' : metros(v.distanciaSalidaM)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {tecnicos.length > 0 ? (
        <section aria-labelledby="por-tecnico" className="hoja flex flex-col gap-4 p-5">
          <h2 id="por-tecnico" className="text-xl font-semibold">{textos.titulos.reportePorTecnico}</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.tecnico}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.accionesEnApp}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.vecesLejos}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.sinDistancia}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.horasEnLocal}</th>
                </tr>
              </thead>
              <tbody>
                {tecnicos.map((t) => (
                  <tr key={t.tecnico} className="border-b border-borde last:border-0">
                    <th scope="row" className="py-2 pr-4 font-semibold">{t.tecnico}</th>
                    <td className="numeros py-2 pr-4 text-right">{t.acciones}</td>
                    <td className="numeros py-2 pr-4 text-right">
                      {t.lejos > 0 ? <Insignia tono="alerta">{String(t.lejos)}</Insignia> : 0}
                    </td>
                    <td className="numeros py-2 pr-4 text-right">{t.sinDistancia}</td>
                    <td className="numeros py-2 pr-4 text-right">{horas(t.minutosEnLocal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {lejos.length > 0 ? (
        <section aria-labelledby="lejos" className="hoja flex flex-col gap-4 p-5">
          <h2 id="lejos" className="text-xl font-semibold">{textos.titulos.accionesLejos}</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.fecha}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.tecnico}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.ordenDeTrabajo}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.local}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.estado}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.distancia}</th>
                </tr>
              </thead>
              <tbody>
                {lejos.map((a) => (
                  <tr key={a.id} className="border-b border-borde last:border-0">
                    <td className="numeros py-2 pr-4">{fechaHora(a.fecha)}</td>
                    <td className="py-2 pr-4">{a.por ?? '—'}</td>
                    <td className="py-2 pr-4">
                      <Link href={`/admin/ordenes/${a.otId}`} className="font-semibold text-marca underline underline-offset-4">
                        {codigoOrden(a.otNumero)} {a.otTitulo}
                      </Link>
                    </td>
                    <td className="py-2 pr-4">{a.localNombre}</td>
                    <td className="py-2 pr-4">{ESTADO_ORDEN[a.estado].texto}</td>
                    <td className="numeros py-2 pr-4 text-right">{a.distanciaLocalM === null ? '—' : metros(a.distanciaLocalM)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
