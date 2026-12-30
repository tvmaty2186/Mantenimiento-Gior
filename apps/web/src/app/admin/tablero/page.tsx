import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { estadoDocumento, puede } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import { repositorio, type EstadoOrden, type OrdenResumen, type Repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BarChart3 } from 'lucide-react';
import { Encabezado } from '@/componentes/Encabezado';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { ESTADO_DOCUMENTO, PRIORIDAD_ORDEN, codigoOrden, fechaCorta } from '@/componentes/estados';
import { diaDe, fechaHora } from '@/lib/fechas';
import { Indicador } from '@/componentes/indicadores/Indicador';
import { SubmenuTablero } from '@/componentes/indicadores/Submenu';
import { OT_VIVAS, TICKETS_PENDIENTES, juntar } from '@/lib/pedir';

export const metadata: Metadata = { title: 'Tablero' };

const ABIERTAS: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];
const HECHAS: EstadoOrden[] = ['finalizada', 'validada'];
const DIA_MS = 24 * 3600_000;

/** Cuenta OT por estado, vencidas y cumplimiento de preventivas a partir de las OT que el usuario puede ver. */
function calcular(ordenes: OrdenResumen[], ahora: number) {
  const abiertas = ordenes.filter((o) => ABIERTAS.includes(o.estado));
  const vencidas = abiertas
    .filter((o) => o.venceEn && new Date(o.venceEn).getTime() < ahora)
    .sort((a, b) => (a.venceEn ?? '').localeCompare(b.venceEn ?? ''));
  const preventivas = ordenes.filter((o) => {
    if (o.tipo !== 'preventiva' || o.estado === 'cancelada' || !o.programadaPara) return false;
    const t = new Date(o.programadaPara).getTime();
    return t <= ahora && t >= ahora - 90 * DIA_MS;
  });
  const hechas = preventivas.filter((o) => HECHAS.includes(o.estado)).length;
  const porLocal = new Map<string, number>();
  for (const o of abiertas) porLocal.set(o.localNombre, (porLocal.get(o.localNombre) ?? 0) + 1);
  return {
    abiertas: abiertas.length,
    porValidar: ordenes.filter((o) => o.estado === 'finalizada').length,
    vencidas,
    preventivas: preventivas.length,
    cumplimiento: preventivas.length ? Math.round((hechas / preventivas.length) * 100) : null,
    porLocal: [...porLocal.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es')),
  };
}

/** Lo que mira el Tablero: las OT vivas y las preventivas de los últimos 90 días (ADR 186). */
async function ordenesDelTablero(repo: Repositorio, empresaId: string, ahora: number) {
  return juntar(
    ...(await Promise.all([
      repo.ordenes(empresaId, { estados: OT_VIVAS }),
      repo.ordenes(empresaId, {
        tipo: 'preventiva',
        programadasDesde: new Date(ahora - 90 * DIA_MS).toISOString(),
        programadasHasta: new Date(ahora + 60_000).toISOString(),
      }),
    ])),
  );
}

/** Un bloque sin nada pendiente ocupa una línea (informe de prueba del 15/12). */
const LLENO = 'hoja flex flex-col gap-4 p-5';
const VACIO = 'hoja flex flex-col gap-1 px-5 py-3';

export default async function PaginaTablero() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'reportes.ver')) notFound();
  const repo = await repositorio();
  const veDocumentos = puede(permisos, 'documentos.ver') || puede(permisos, 'documentos.administrar');
  const [ordenes, tickets, documentos] = await Promise.all([
    puede(permisos, 'ordenes.ver') ? ordenesDelTablero(repo, empresa.id, Date.now()) : Promise.resolve([]),
    puede(permisos, 'tickets.ver') ? repo.tickets(empresa.id, { estados: TICKETS_PENDIENTES }) : Promise.resolve([]),
    veDocumentos ? repo.documentos(empresa.id) : Promise.resolve([]),
  ]);
  const hoy = diaDe(new Date());
  const aRenovar = documentos
    .filter((doc) => doc.activo)
    .map((doc) => ({ doc, estado: estadoDocumento(doc.venceEn, doc.avisoDias, hoy) }))
    .filter((x) => x.estado === 'vencido' || x.estado === 'por_vencer');
  const d = calcular(ordenes, Date.now());
  const ticketsAbiertos = tickets.filter((t) => t.estado === 'abierto' || t.estado === 'en_revision').length;
  const maximo = Math.max(1, ...d.porLocal.map(([, n]) => n));

  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.tablero}
        ayuda={textos.ayudas.tablero}
        acciones={
          <BotonEnlace href="/admin/reportes" variante="secundario" icono={<BarChart3 className="size-5" />}>
            {textos.botones.reportes}
          </BotonEnlace>
        }
      />
      <SubmenuTablero activo="general" />

      <section aria-label={textos.titulos.tablero} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador etiqueta={textos.etiquetas.otAbiertas} valor={String(d.abiertas)} href="/admin/ordenes?abiertas=1" />
        <Indicador etiqueta={textos.titulos.otVencidas} valor={String(d.vencidas.length)} href="/admin/ordenes?vencidas=1">
          {d.vencidas.length > 0 ? (
            <span>
              <Insignia tono="peligro">{textos.estados.hayVencidas}</Insignia>
            </span>
          ) : (
            <span>
              <Insignia tono="exito">{textos.estados.alDia}</Insignia>
            </span>
          )}
        </Indicador>
        <Indicador etiqueta={textos.etiquetas.porValidar} valor={String(d.porValidar)} href="/admin/ordenes?estado=finalizada">
          <span className="text-sm text-texto-2">{textos.mensajes.paraValidarQuien}</span>
        </Indicador>
        <Indicador etiqueta={textos.etiquetas.ticketsAbiertos} valor={String(ticketsAbiertos)} href="/admin/tickets?estado=pendientes" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="cumplimiento" className="hoja flex flex-col gap-4 p-5">
          <h2 id="cumplimiento" className="text-xl font-semibold">{textos.etiquetas.preventivasAlDia}</h2>
          {d.cumplimiento === null ? (
            <p className="text-texto-2">{textos.mensajes.sinPreventivas}</p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="numeros text-4xl font-semibold leading-none">{d.cumplimiento} %</p>
              {/* Medidor: pista y relleno de la misma escala (marca), con el valor también en texto. */}
              <div
                role="meter"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={d.cumplimiento}
                aria-label={textos.etiquetas.preventivasAlDia}
                className="h-3 w-full overflow-hidden rounded bg-marca-suave"
              >
                <div className="h-full rounded bg-marca" style={{ width: `${d.cumplimiento}%` }} />
              </div>
              <p className="text-sm text-texto-2">
                {Math.round(((d.cumplimiento ?? 0) * d.preventivas) / 100)} de {d.preventivas}
              </p>
            </div>
          )}
        </section>

        <section aria-labelledby="por-local" className={d.porLocal.length === 0 ? VACIO : LLENO}>
          <h2 id="por-local" className="text-xl font-semibold">{textos.titulos.otPorLocal}</h2>
          {d.porLocal.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinAbiertas}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {d.porLocal.map(([local, n]) => (
                <li key={local} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]">
                  <span className="truncate font-semibold" title={local}>
                    {local}
                  </span>
                  <span className="order-last col-span-2 h-3 rounded bg-superficie-2 sm:order-none sm:col-span-1" aria-hidden="true">
                    <span className="block h-full rounded bg-marca" style={{ width: `${(n / maximo) * 100}%` }} />
                  </span>
                  <span className="numeros text-right font-semibold">{n}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {veDocumentos ? (
        <section aria-labelledby="a-renovar" className={aRenovar.length === 0 ? VACIO : LLENO}>
          <h2 id="a-renovar" className="text-xl font-semibold">{textos.etiquetas.documentosPorVencer}</h2>
          {aRenovar.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinDocumentosARenovar}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-borde">
              {aRenovar.map(({ doc, estado }) => (
                <li key={doc.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                  <Link
                    href={`/admin/documentos/${doc.id}`}
                    className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0"
                  >
                    {doc.nombre}
                  </Link>
                  <span className="min-w-0 flex-1 basis-32 text-texto-2">{doc.vehiculoNombre ?? doc.localNombre ?? textos.etiquetas.todaLaEmpresa}</span>
                  <Insignia tono={ESTADO_DOCUMENTO[estado].tono}>{ESTADO_DOCUMENTO[estado].texto}</Insignia>
                  <span className="numeros text-sm text-texto-2">
                    {textos.etiquetas.venceEn}: {fechaCorta(doc.venceEn)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <section aria-labelledby="vencidas" className={d.vencidas.length === 0 ? VACIO : LLENO}>
        <h2 id="vencidas" className="text-xl font-semibold">{textos.titulos.otVencidas}</h2>
        {d.vencidas.length === 0 ? (
          <p className="text-texto-2">{textos.mensajes.sinVencidas}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-borde">
            {d.vencidas.slice(0, 20).map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
                <Link href={`/admin/ordenes/${o.id}`} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0">
                  {codigoOrden(o.numero)}
                </Link>
                <span className="min-w-0 flex-1 basis-48 [overflow-wrap:anywhere]">{o.titulo}</span>
                <span className="text-texto-2">{o.localNombre}</span>
                <Insignia tono={PRIORIDAD_ORDEN[o.prioridad].tono}>{PRIORIDAD_ORDEN[o.prioridad].texto}</Insignia>
                <span className="numeros text-sm text-texto-2">
                  {textos.etiquetas.vencio}: {o.venceEn ? fechaHora(o.venceEn) : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
