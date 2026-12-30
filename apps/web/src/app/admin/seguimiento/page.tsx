import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { Filter, MapPinCheck, Route, Settings, Users, X } from 'lucide-react';
import { puede, puntoMasCercano, ubicar, type EstadoEnVivo, type PuntoConRadio } from '@gior/shared';
import { puntosDeInteres } from '@/lib/puntos';
import { Alerta, Boton, Campo, Insignia, Selector, textos, type TonoEstado } from '@gior/ui';
import { modoDemo, repositorio, type Local, type PosicionTecnico } from '@/lib/datos';
import { avisosPorLocal } from '@/lib/avisos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioAlCambiar } from '@/componentes/FormularioAlCambiar';
import { FiltrosPlegables } from '@/componentes/FiltrosPlegables';
import { Mapa } from '@/componentes/Mapa';
import { cuandoCorto, diaDe, horaDe, inicioDia, sumarDias } from '@/lib/fechas';
import { FormularioSimular } from './FormularioSimular';
import { PedirUbicacion } from './PedirUbicacion';
import { OT_ABIERTAS, TICKETS_PENDIENTES } from '@/lib/pedir';

export const metadata: Metadata = { title: 'Seguimiento GPS' };

/** Cómo se muestra cada situación: la decide la misma regla que en Cuadrillas en vivo (ADR 155 y 158). */
const SITUACION: Record<EstadoEnVivo, { tono: TonoEstado; texto: string }> = {
  lugar: { tono: 'exito', texto: textos.estados.enElLugar },
  viaje: { tono: 'info', texto: textos.estados.enViaje },
  detenido: { tono: 'alerta', texto: textos.estados.detenido },
  sin_senal: { tono: 'neutro', texto: textos.estados.sinSenal },
};

/** Iniciales para el círculo de cada técnico (no hay foto en la posición). */
const iniciales = (nombre: string) =>
  nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');

const metros = (m: number) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km`);

/** Un pedido de ubicación sin respuesta en 10 minutos se da por perdido (ADR 095). */
const ESPERA_PEDIDO_MS = 10 * 60_000;

/** Qué locales mostrar (ADR 089). */
const VISTAS = ['asistencia', 'programadas', 'avisos'] as const;
type Vista = (typeof VISTAS)[number];
const distintos = (valores: Array<string | null>) =>
  [...new Set(valores.filter((v): v is string => !!v?.trim()).map((v) => v.trim()))].sort((a, b) => a.localeCompare(b, 'es'));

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
  searchParams: Promise<{ tecnico?: string; configurado?: string; ver?: string; marca?: string; localidad?: string; especialidad?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'tecnicos.consultar_ubicacion')) notFound();
  const { tecnico: elegidoParam, configurado, ver: verParam, marca, localidad, especialidad } = await searchParams;
  const elegido = elegidoParam || undefined;
  const ver: Vista | null = VISTAS.includes(verParam as Vista) ? (verParam as Vista) : null;
  const repo = await repositorio();
  const hoy = diaDe(new Date());
  const [config, sitios, locales, posiciones, tickets, ordenes, areas, tecnicos, pedidos, visitasHoy] = await Promise.all([
    repo.configSeguimiento(empresa.id),
    repo.sitios(empresa.id),
    repo.locales(empresa.id),
    repo.posiciones(empresa.id, inicioDia(hoy), inicioDia(sumarDias(hoy, 1))),
    puede(permisos, 'tickets.ver') ? repo.tickets(empresa.id, { estados: TICKETS_PENDIENTES }) : Promise.resolve([]),
    puede(permisos, 'ordenes.ver') ? repo.ordenes(empresa.id, { estados: OT_ABIERTAS }) : Promise.resolve([]),
    repo.areas(empresa.id),
    repo.tecnicos(empresa.id),
    repo.pedidosUbicacion(empresa.id, inicioDia(hoy)),
    repo.marcasVisita(empresa.id, inicioDia(hoy), inicioDia(sumarDias(hoy, 1))),
  ]);
  const lugares = puntosDeInteres(sitios, locales);

  // Filtros del mapa (ADR 089): marca, localidad, especialidad y qué locales mostrar.
  const avisos = avisosPorLocal(tickets, ordenes, especialidad || undefined);
  const porId = new Map(locales.map((l) => [l.id, l]));
  const filtrando = !!(ver || marca || localidad || especialidad);
  const pasaFiltro = (l: Local) => {
    if (marca && l.marca?.trim() !== marca) return false;
    if (localidad && l.localidad?.trim() !== localidad) return false;
    const a = avisos.get(l.id);
    if (ver === 'asistencia') return !!a?.asistencia;
    if (ver === 'programadas') return !!a?.programadas;
    if (ver === 'avisos' || especialidad) return !!(a?.asistencia || a?.programadas);
    return true;
  };
  const zonas = lugares
    .filter((z) => {
      const local = porId.get(z.id);
      // Con un filtro de locales, los demás sitios (oficinas, pañoles...) siguen a la vista solo si no se filtra por avisos.
      return local ? pasaFiltro(local) : !(ver || especialidad);
    })
    .map((z) => ({ ...z, ...(avisos.get(z.id) ?? {}) }));
  const conAvisos = locales
    .filter((l) => l.activo && pasaFiltro(l))
    .map((l) => ({ l, a: avisos.get(l.id) }))
    .filter((x): x is { l: Local; a: { asistencia: number; programadas: number } } => !!(x.a && (x.a.asistencia || x.a.programadas)))
    .sort((x, y) => y.a.asistencia - x.a.asistencia || y.a.programadas - x.a.programadas || x.l.nombre.localeCompare(y.l.nombre, 'es'));
  const marcas = distintos(locales.map((l) => l.marca));
  const localidades = distintos(locales.map((l) => l.localidad));

  // Última posición de cada técnico (las posiciones vienen de la más vieja a la más nueva).
  // Solo técnicos (informe 16/12): si el admin abrió la app, su posición no aparece en la lista.
  const esTecnico = new Set(tecnicos.map((t) => t.id));
  const ultimas = new Map<string, PosicionTecnico>();
  for (const p of posiciones) if (esTecnico.has(p.usuarioId)) ultimas.set(p.usuarioId, p);
  const ahora = Date.now();
  // La visita abierta de cada uno: su última marca de hoy, si fue una llegada (vienen de la más vieja a la más nueva).
  const ultimaMarca = new Map(visitasHoy.map((m) => [m.usuarioId, m]));
  const paraUbicar = lugares.map((l) => ({
    ...l, marca: null, clase: l.clases.includes('local' as never) ? ('local' as const) : ('sitio' as const),
  }));
  const filas = [...ultimas.values()]
    .map((p) => {
      const m = ultimaMarca.get(p.usuarioId);
      const persona = ubicar(
        {
          id: p.usuarioId, nombre: p.usuarioNombre, posicion: p, orden: null,
          visita: m?.tipo === 'llegada' ? { localId: m.localId, desde: m.fecha } : null,
        },
        paraUbicar,
        new Date(ahora),
      );
      return { p, persona, cerca: puntoMasCercano(p.lat, p.lng, lugares) };
    })
    .sort((a, b) => a.p.usuarioNombre.localeCompare(b.p.usuarioNombre, 'es'));
  const recorrido = elegido ? posiciones.filter((p) => p.usuarioId === elegido) : [];
  const nombreElegido = recorrido[0]?.usuarioNombre;
  const esperandoPedido = (respondidoEn: string | null, pedidoEn: string) => !respondidoEn && ahora - new Date(pedidoEn).getTime() < ESPERA_PEDIDO_MS;
  const hayEsperando = pedidos.some((p) => esperandoPedido(p.respondidoEn, p.pedidoEn));
  // Los enlaces de la lista conservan los filtros elegidos.
  const conFiltros = (tecnico?: string) => {
    const q = new URLSearchParams();
    if (tecnico) q.set('tecnico', tecnico);
    for (const [k, v] of Object.entries({ ver, marca, localidad, especialidad })) if (v) q.set(k, v);
    const t = q.toString();
    return t ? `/admin/seguimiento?${t}` : '/admin/seguimiento';
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.seguimiento}
        ayuda={textos.ayudas.seguimiento}
        // Las dos son secundarias: en el celular van en "Más ▾" (ADR 187).
        mas={
          <>
            <BotonEnlace href="/admin/seguimiento/visitas" variante="secundario" icono={<MapPinCheck className="size-5" />}>
              {textos.botones.controlVisitas}
            </BotonEnlace>
            {puede(permisos, 'configuracion.administrar') ? (
              <BotonEnlace href="/admin/seguimiento/configuracion" variante="secundario" icono={<Settings className="size-5" />}>
                {textos.botones.configurar}
              </BotonEnlace>
            ) : null}
          </>
        }
      />
      {configurado ? <Alerta tono="exito">{textos.mensajes.configGuardada}</Alerta> : null}
      {config.activo ? null : <Alerta tono="info">{textos.mensajes.seguimientoApagado}</Alerta>}

      <FiltrosPlegables activos={[ver, marca, localidad, especialidad, elegido].filter(Boolean).length}>
      <FormularioAlCambiar className="hoja flex flex-wrap items-end gap-4 p-5" aria-label={textos.botones.filtrarMapa}>
        <Campo etiqueta={textos.etiquetas.queLocales} className="w-full sm:w-64">
          <Selector name="ver" defaultValue={ver ?? ''}>
            <option value="">{textos.etiquetas.todosLosLocales}</option>
            <option value="asistencia">{textos.etiquetas.soloAsistencia}</option>
            <option value="programadas">{textos.etiquetas.soloProgramadas}</option>
            <option value="avisos">{textos.etiquetas.soloConAvisos}</option>
          </Selector>
        </Campo>
        {marcas.length > 0 ? (
          <Campo etiqueta={textos.etiquetas.marca} className="w-full sm:w-52">
            <Selector name="marca" defaultValue={marca ?? ''}>
              <option value="">{textos.etiquetas.todasLasMarcas}</option>
              {marcas.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Selector>
          </Campo>
        ) : null}
        {localidades.length > 0 ? (
          <Campo etiqueta={textos.etiquetas.localidad} className="w-full sm:w-52">
            <Selector name="localidad" defaultValue={localidad ?? ''}>
              <option value="">{textos.etiquetas.todasLasLocalidades}</option>
              {localidades.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Selector>
          </Campo>
        ) : null}
        <Campo etiqueta={textos.etiquetas.especialidad} className="w-full sm:w-52">
          <Selector name="especialidad" defaultValue={especialidad ?? ''}>
            <option value="">{textos.etiquetas.todasLasEspecialidades}</option>
            {areas
              .filter((a) => a.activo)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.tecnico} className="w-full sm:w-52">
          <Selector name="tecnico" aria-label={textos.etiquetas.tecnico} defaultValue={elegido ?? ''}>
            <option value="">{textos.etiquetas.todosLosTecnicos}</option>
            {filas.map(({ p }) => (
              <option key={p.usuarioId} value={p.usuarioId}>
                {p.usuarioNombre}
              </option>
            ))}
          </Selector>
        </Campo>
        {/* Los filtros se aplican al elegir (FormularioAlCambiar): el botón queda solo para quien no tiene JavaScript. */}
        <noscript>
          <Boton type="submit" variante="secundario" icono={<Filter className="size-5" />}>
            {textos.botones.filtrarMapa}
          </Boton>
        </noscript>
        {filtrando || elegido ? (
          <BotonEnlace href="/admin/seguimiento" variante="terciario" icono={<X className="size-5" />}>
            {textos.botones.quitarFiltros}
          </BotonEnlace>
        ) : null}
      </FormularioAlCambiar>
      </FiltrosPlegables>

      {/*
        El mapa es lo principal (ADR 187, auditoría hallazgo 12): ~70 % del alto. En la computadora, a la izquierda el
        panel de técnicos y, al ver un recorrido, sus tramos al lado del mapa. En el celular, primero el mapa.
      */}
      <div className="grid gap-6 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <section aria-labelledby="mapa-tecnicos" className="hoja flex min-w-0 flex-col gap-4 p-4 sm:p-5">
          <h2 id="mapa-tecnicos" className="text-xl font-semibold">
            {nombreElegido ? `${textos.titulos.recorridoDeHoy}: ${nombreElegido}` : textos.titulos.mapa}
          </h2>
          <Mapa
            etiqueta={textos.titulos.seguimiento}
            zonas={zonas}
            marcadores={(elegido ? filas.filter((f) => f.p.usuarioId === elegido) : filas).map((f) => ({
              id: f.p.usuarioId,
              nombre: f.p.usuarioNombre,
              lat: f.p.lat,
              lng: f.p.lng,
              atenuado: f.persona.estado === 'sin_senal',
            }))}
            recorrido={recorrido.map((p) => [p.lat, p.lng])}
            alto="h-[60vh] min-h-[22rem] xl:h-[70vh]"
          />
        </section>

        <aside className="flex min-w-0 flex-col gap-6 xl:order-first xl:max-h-[calc(70vh+6.5rem)] xl:overflow-y-auto">
          <section aria-labelledby="lista-tecnicos" className="hoja flex flex-col gap-3 p-4 sm:p-5">
            <h2 id="lista-tecnicos" className="text-xl font-semibold">{textos.etiquetas.ultimaPosicion}</h2>
            {filas.length === 0 ? (
              <p className="text-texto-2">{textos.mensajes.sinPosiciones}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(elegido ? filas.filter((f) => f.p.usuarioId === elegido) : filas).map(({ p, persona, cerca }) => {
                  const esElegido = elegido === p.usuarioId;
                  return (
                    <li key={p.usuarioId} className={`flex flex-col gap-2 rounded-lg border p-3 ${esElegido ? 'border-marca bg-marca-suave' : 'border-borde bg-fondo'}`}>
                      <div className="flex gap-3">
                      <span aria-hidden="true" className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-marca text-sm font-bold text-sobre-marca">
                        {iniciales(p.usuarioNombre)}
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-semibold [overflow-wrap:anywhere]">{p.usuarioNombre}</span>
                          <Insignia tono={SITUACION[persona.estado].tono}>
                            {persona.lugar?.clase === 'local' ? textos.estados.sigueEnElLocal : SITUACION[persona.estado].texto}
                          </Insignia>
                        </div>
                        <p className="numeros text-sm">{textos.etiquetas.ultimaSenalA.replace('{hora}', cuandoCorto(p.registradaEn))}</p>
                        <p className="text-sm [overflow-wrap:anywhere]">
                          {persona.lugar && persona.lugar.id !== cerca?.punto.id
                            ? `${textos.etiquetas.lugar}: ${persona.lugar.nombre}`
                            : cerca
                              ? `${persona.lugar || cerca.dentro ? textos.etiquetas.lugar : textos.etiquetas.cercaDe}: ${cerca.punto.nombre} (${metros(cerca.distanciaM)})`
                              : ''}
                        </p>
                      </div>
                      </div>
                        <div>
                          <BotonEnlace
                            href={esElegido ? conFiltros() : conFiltros(p.usuarioId)}
                            variante="secundario"
                            tamano="compacto"
                            icono={esElegido ? <Users className="size-4" /> : <Route className="size-4" />}
                            aria-current={esElegido ? 'true' : undefined}
                          >
                            {esElegido ? textos.botones.verTodos : textos.botones.verRecorrido}
                          </BotonEnlace>
                        </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {nombreElegido ? (
            <section aria-labelledby="recorrido" className="hoja flex flex-col gap-3 p-4 sm:p-5">
              <h2 id="recorrido" className="text-xl font-semibold">{textos.oficina.tramosDelRecorrido}</h2>
              <ol className="flex flex-col divide-y divide-borde">
                {tramos(recorrido, lugares).map((t, i) => (
                  <li key={t.desde} className="flex items-start gap-3 py-2 first:pt-0 last:pb-0">
                    <span aria-hidden="true" className="numeros inline-flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-marca text-sm font-bold text-marca">
                      {i + 1}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-semibold [overflow-wrap:anywhere]">{t.lugar ?? textos.estados.enViaje}</span>
                      <span className="numeros text-sm">
                        {`${horaDe(t.desde)} – ${horaDe(t.hasta)} · ${t.puntos === 1 ? textos.oficina.unaPosicion : textos.oficina.nPosiciones.replace('{n}', String(t.puntos))}`}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </aside>
      </div>

      <section aria-labelledby="ubicacion-en-vivo" className="hoja flex flex-col gap-4 p-5">
        <h2 id="ubicacion-en-vivo" className="text-xl font-semibold">{textos.titulos.ubicacionEnVivo}</h2>
        <p className="text-texto-2">{textos.ayudas.ubicacionEnVivo}</p>
        <PedirUbicacion tecnicos={tecnicos} esperando={hayEsperando} />
        {pedidos.length === 0 ? (
          <p className="text-texto-2">{textos.mensajes.sinPedidosUbicacion}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-borde">
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.tecnico}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.pedidoA}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.pedidoPor}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.respuestaPedido}</th>
                  <th scope="col" className="py-2 pr-4">{textos.etiquetas.dondeEsta}</th>
                </tr>
              </thead>
              <tbody>
                {pedidos.map((p) => {
                  const cerca = p.lat !== null && p.lng !== null ? puntoMasCercano(p.lat, p.lng, lugares) : null;
                  return (
                    <tr key={p.id} className="border-b border-borde last:border-0">
                      <th scope="row" className="py-2 pr-4 font-semibold">{p.tecnico}</th>
                      <td className="numeros py-2 pr-4">{horaDe(p.pedidoEn)}</td>
                      <td className="py-2 pr-4">{p.pedidoPor}</td>
                      <td className="py-2 pr-4">
                        {p.respondidoEn ? (
                          <span className="numeros">{horaDe(p.respondidoEn)}</span>
                        ) : esperandoPedido(p.respondidoEn, p.pedidoEn) ? (
                          <Insignia tono="alerta">{p.pushEstado === 'sin_celular' ? textos.estados.sinCelular : textos.estados.esperandoUbicacion}</Insignia>
                        ) : (
                          <Insignia tono="peligro">{p.pushEstado === 'sin_celular' ? textos.estados.sinCelular : textos.estados.sinRespuestaUbicacion}</Insignia>
                        )}
                      </td>
                      <td className="py-2 pr-4">
                        {p.respondidoEn && cerca
                          ? `${cerca.dentro ? textos.etiquetas.lugar : textos.etiquetas.cercaDe}: ${cerca.punto.nombre} (${metros(cerca.distanciaM)})`
                          : ''}
                        {p.respondidoEn ? (
                          <>
                            {' '}
                            <Link
                              href={conFiltros(p.usuarioId)}
                              className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0"
                            >
                              {textos.botones.verRecorrido}
                            </Link>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {puede(permisos, 'tickets.ver') || puede(permisos, 'ordenes.ver') ? (
        <section aria-labelledby="locales-avisos" className="hoja flex flex-col gap-4 p-5">
          <h2 id="locales-avisos" className="text-xl font-semibold">
            {textos.titulos.localesConAvisos}
          </h2>
          {conAvisos.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinLocalesConAvisos}</p>
          ) : (
            <>
            {/* En el celular, tarjetas (ADR 187): la tabla se cortaba a la derecha. */}
            <ul className="flex flex-col gap-2 sm:hidden">
              {conAvisos.map(({ l, a }) => (
                <li key={l.id} className="relative flex flex-col gap-1 rounded-lg border border-borde bg-fondo p-3 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/admin/locales/${l.id}`}
                      className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 [overflow-wrap:anywhere]"
                    >
                      {l.nombre}
                    </Link>
                    {a.asistencia ? <Insignia tono="peligro">{`${textos.etiquetas.pideAsistencia}: ${a.asistencia}`}</Insignia> : null}
                  </div>
                  <p className="text-sm [overflow-wrap:anywhere]">
                    {[l.marca, l.localidad, `${textos.etiquetas.tareasProgramadas}: ${a.programadas}`, l.lat === null || l.lng === null ? textos.estados.sinUbicacion : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[40rem] border-collapse text-left">
                <thead>
                  <tr className="border-b border-borde">
                    <th scope="col" className="py-2 pr-4">{textos.etiquetas.local}</th>
                    <th scope="col" className="py-2 pr-4">{textos.etiquetas.marca}</th>
                    <th scope="col" className="py-2 pr-4">{textos.etiquetas.localidad}</th>
                    <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.pideAsistencia}</th>
                    <th scope="col" className="py-2 pr-4 text-right">{textos.etiquetas.tareasProgramadas}</th>
                  </tr>
                </thead>
                <tbody>
                  {conAvisos.map(({ l, a }) => (
                    <tr key={l.id} className="border-b border-borde last:border-0">
                      <td className="py-2 pr-4">
                        <Link href={`/admin/locales/${l.id}`} className="font-semibold text-marca underline underline-offset-4">
                          {l.nombre}
                        </Link>
                        {l.lat === null || l.lng === null ? <span className="ml-2 text-sm text-texto-2">({textos.estados.sinUbicacion})</span> : null}
                      </td>
                      <td className="py-2 pr-4">{l.marca ?? ''}</td>
                      <td className="py-2 pr-4">{l.localidad ?? ''}</td>
                      <td className="numeros py-2 pr-4 text-right">
                        {a.asistencia ? <Insignia tono="peligro">{String(a.asistencia)}</Insignia> : '0'}
                      </td>
                      <td className="numeros py-2 pr-4 text-right">{a.programadas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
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
