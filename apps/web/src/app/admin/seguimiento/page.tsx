import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Settings } from 'lucide-react';
import { puede, puntoMasCercano, type PuntoConRadio } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { modoDemo, repositorio, type PosicionTecnico } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { Mapa } from '@/componentes/Mapa';
import { diaDe, horaDe, inicioDia, sumarDias } from '@/lib/fechas';
import { FormularioSimular } from './FormularioSimular';

export const metadata: Metadata = { title: 'Seguimiento GPS' };

/** Sin posición en los últimos 10 minutos: "sin señal". */
const EN_LINEA_MS = 10 * 60_000;

const metros = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km`);

/** Tramos del recorrido: posiciones seguidas en el mismo lugar se juntan en una sola fila. */
function tramos(posiciones: PosicionTecnico[], lugares: PuntoConRadio[]) {
  const lista: Array<{ desde: string; hasta: string; lugar: string | null; puntos: number }> = [];
  for (const p of posiciones) {
    const cerca = puntoMasCercano(p.lat, p.lng, lugares);
    const lugar = cerca?.dentro ? cerca.punto.nombre : null;
    const ultimo = lista.at(-1);
    if (ultimo && ultimo.lugar === lugar) {
      ultimo.hasta = p.registradaEn;
      ultimo.puntos += 1;
    } else lista.push({ desde: p.registradaEn, hasta: p.registradaEn, lugar, puntos: 1 });
  }
  return lista;
}

export default async function PaginaSeguimiento({
  searchParams,
}: {
  searchParams: Promise<{ tecnico?: string; configurado?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'tecnicos.consultar_ubicacion')) notFound();
  const { tecnico: elegido, configurado } = await searchParams;
  const repo = await repositorio();
  const hoy = diaDe(new Date());
  const [config, sitios, locales, posiciones] = await Promise.all([
    repo.configSeguimiento(empresa.id),
    repo.sitios(empresa.id),
    repo.locales(empresa.id),
    repo.posiciones(empresa.id, inicioDia(hoy), inicioDia(sumarDias(hoy, 1))),
  ]);
  const lugares: Array<PuntoConRadio & { clase: 'sitio' | 'local' }> = [
    ...sitios.filter((s) => s.activo).map((s) => ({ id: s.id, nombre: s.nombre, lat: s.lat, lng: s.lng, radioM: s.radioM, clase: 'sitio' as const })),
    ...locales
      .filter((l) => l.activo && l.lat !== null && l.lng !== null)
      .map((l) => ({ id: l.id, nombre: l.nombre, lat: l.lat!, lng: l.lng!, radioM: l.radioM, clase: 'local' as const })),
  ];

  // Última posición de cada técnico (las posiciones vienen de la más vieja a la más nueva).
  const ultimas = new Map<string, PosicionTecnico>();
  for (const p of posiciones) ultimas.set(p.usuarioId, p);
  const ahora = Date.now();
  const filas = [...ultimas.values()]
    .map((p) => ({ p, enLinea: ahora - new Date(p.registradaEn).getTime() < EN_LINEA_MS, cerca: puntoMasCercano(p.lat, p.lng, lugares) }))
    .sort((a, b) => a.p.usuarioNombre.localeCompare(b.p.usuarioNombre, 'es'));
  const recorrido = elegido ? posiciones.filter((p) => p.usuarioId === elegido) : [];
  const nombreElegido = recorrido[0]?.usuarioNombre;
  const tecnicos = modoDemo() ? await repo.tecnicos(empresa.id) : [];

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.seguimiento}
        ayuda={textos.ayudas.seguimiento}
        acciones={
          puede(permisos, 'configuracion.administrar') ? (
            <BotonEnlace href="/admin/seguimiento/configuracion" variante="secundario" icono={<Settings className="size-5" />}>
              {textos.botones.configurar}
            </BotonEnlace>
          ) : null
        }
      />
      {configurado ? <Alerta tono="exito">{textos.mensajes.configGuardada}</Alerta> : null}
      {config.activo ? null : <Alerta tono="info">{textos.mensajes.seguimientoApagado}</Alerta>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="mapa-tecnicos" className="hoja flex flex-col gap-4 p-5">
          <h2 id="mapa-tecnicos" className="text-xl font-semibold">
            {nombreElegido ? `${textos.titulos.recorridoDeHoy}: ${nombreElegido}` : textos.titulos.mapa}
          </h2>
          <Mapa
            etiqueta={textos.titulos.seguimiento}
            zonas={lugares}
            marcadores={(elegido ? filas.filter((f) => f.p.usuarioId === elegido) : filas).map((f) => ({
              id: f.p.usuarioId,
              nombre: f.p.usuarioNombre,
              lat: f.p.lat,
              lng: f.p.lng,
              atenuado: !f.enLinea,
            }))}
            recorrido={recorrido.map((p) => [p.lat, p.lng])}
          />
        </section>

        <section aria-labelledby="lista-tecnicos" className="hoja flex flex-col gap-4 p-5">
          <h2 id="lista-tecnicos" className="text-xl font-semibold">{textos.etiquetas.ultimaPosicion}</h2>
          {filas.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinPosiciones}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borde">
              {filas.map(({ p, enLinea, cerca }) => (
                <li key={p.usuarioId} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold">{p.usuarioNombre}</span>
                    <Insignia tono={enLinea ? 'exito' : 'neutro'}>{enLinea ? textos.estados.enLinea : textos.estados.sinSenal}</Insignia>
                    <span className="numeros text-texto-2">{horaDe(p.registradaEn)}</span>
                  </div>
                  <p className="text-texto-2">
                    {cerca ? `${cerca.dentro ? textos.etiquetas.lugar : textos.etiquetas.cercaDe}: ${cerca.punto.nombre} (${metros(cerca.distanciaM)})` : ''}
                  </p>
                  <div>
                    <Link
                      href={elegido === p.usuarioId ? '/admin/seguimiento' : `/admin/seguimiento?tecnico=${encodeURIComponent(p.usuarioId)}`}
                      className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0"
                      aria-current={elegido === p.usuarioId ? 'true' : undefined}
                    >
                      {elegido === p.usuarioId ? textos.botones.verTodos : textos.botones.verRecorrido}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {nombreElegido ? (
        <section aria-labelledby="recorrido" className="hoja flex flex-col gap-4 p-5">
          <h2 id="recorrido" className="text-xl font-semibold">
            {textos.titulos.recorridoDeHoy}: {nombreElegido}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.desde}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.hasta}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.lugar}</th>
                  <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.puntos}</th>
                </tr>
              </thead>
              <tbody>
                {tramos(recorrido, lugares).map((t) => (
                  <tr key={t.desde} className="border-b border-borde last:border-0">
                    <td className="numeros py-2 pr-4">{horaDe(t.desde)}</td>
                    <td className="numeros py-2 pr-4">{horaDe(t.hasta)}</td>
                    <td className="py-2 pr-4">{t.lugar ?? textos.estados.enViaje}</td>
                    <td className="numeros py-2 pr-4 text-right">{t.puntos}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {modoDemo() ? (
        <section aria-labelledby="simular" className="hoja flex flex-col gap-4 p-5">
          <h2 id="simular" className="text-xl font-semibold">{textos.titulos.simular}</h2>
          <FormularioSimular tecnicos={tecnicos} lugares={lugares} />
        </section>
      ) : null}
    </div>
  );
}
