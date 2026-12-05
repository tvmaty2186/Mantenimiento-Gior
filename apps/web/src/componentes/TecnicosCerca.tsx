'use client';

import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { Alerta, Boton, Insignia, textos } from '@gior/ui';
import type { TecnicoCercano } from '@/lib/cercanos';

const metros = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km`);
const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' });

/**
 * "Buscar técnico cerca": lista ordenada por especialidad y distancia al local de la tarea.
 * Con `alElegir`, cada fila tiene una casilla para sumarlo a la asignación.
 */
export function TecnicosCerca({
  lista,
  aviso,
  elegidos,
  alElegir,
}: {
  lista: TecnicoCercano[];
  aviso: string | null;
  elegidos?: string[];
  alElegir?: (id: string, elegido: boolean) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Boton
          type="button"
          variante="secundario"
          icono={<LocateFixed className="size-5" />}
          aria-expanded={abierto}
          aria-controls="tecnicos-cerca"
          onClick={() => setAbierto((a) => !a)}
        >
          {abierto ? textos.botones.ocultarCerca : textos.botones.buscarCerca}
        </Boton>
      </div>
      {abierto ? (
        <section id="tecnicos-cerca" aria-labelledby="titulo-cerca" className="flex flex-col gap-3 rounded border border-borde p-4">
          <h3 id="titulo-cerca" className="text-lg font-semibold">{textos.titulos.tecnicosCerca}</h3>
          <p className="text-sm text-texto-2">{textos.ayudas.tecnicosCerca}</p>
          {aviso ? <Alerta tono="info">{aviso}</Alerta> : null}
          {lista.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinTecnicos}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] border-collapse text-left">
                <thead>
                  <tr className="border-b border-borde">
                    {alElegir ? <th scope="col" className="py-2 pr-3">{textos.etiquetas.elegir}</th> : null}
                    <th scope="col" className="py-2 pr-3">{textos.etiquetas.tecnico}</th>
                    <th scope="col" className="py-2 pr-3">{textos.etiquetas.especialidad}</th>
                    <th scope="col" className="py-2 pr-3 text-right">{textos.etiquetas.distancia}</th>
                    <th scope="col" className="py-2 pr-3">{textos.etiquetas.ultimaPosicion}</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((t) => (
                    <tr key={t.id} className="border-b border-borde last:border-0">
                      {alElegir ? (
                        <td className="py-2 pr-3">
                          <input
                            type="checkbox"
                            className="size-5 accent-marca"
                            aria-label={`${textos.etiquetas.elegir} ${t.nombre}`}
                            checked={elegidos?.includes(t.id) ?? false}
                            onChange={(e) => alElegir(t.id, e.target.checked)}
                          />
                        </td>
                      ) : null}
                      <td className="py-2 pr-3 font-semibold">{t.nombre}</td>
                      <td className="py-2 pr-3">
                        <span className="flex flex-wrap items-center gap-2">
                          {t.coincide === null ? null : (
                            <Insignia tono={t.coincide ? 'exito' : 'neutro'}>{t.coincide ? textos.estados.coincide : textos.estados.noCoincide}</Insignia>
                          )}
                          <span className="text-texto-2">{t.especialidades.join(', ')}</span>
                        </span>
                      </td>
                      <td className="numeros py-2 pr-3 text-right">{t.distanciaM === null ? '—' : metros(t.distanciaM)}</td>
                      <td className="numeros py-2 pr-3 text-texto-2">{t.ultimaEn ? hora(t.ultimaEn) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
