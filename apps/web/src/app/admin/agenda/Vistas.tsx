'use client';

import { useState } from 'react';
import {
  AlarmClock, Ban, BadgeCheck, CalendarClock, CheckCircle2, CircleDot, Clock, MapPin, Pause, Undo2, UserCheck, Users,
  Wrench, type LucideIcon,
} from 'lucide-react';
import { feriado, horaProgramada } from '@gior/shared';
import { BLOQUE_DE_TONO, cx, textos, type TonoEstado } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN, codigoOrden } from '@/componentes/estados';
import type { EstadoOrden, OrdenAgenda } from '@/lib/datos/tipos';
import { SIN_ASIGNAR, delDia, filasPorTecnico, situacion, type Situacion } from '@/lib/agenda';
import { diaDe, horaDe, horaOt } from '@/lib/fechas';
import { Arrastrable, DiaDestino, useArrastre } from './Arrastre';

/** Color e ícono de cada estado (nunca solo color: siempre ícono y texto en la tarjeta y en las referencias). */
const PUNTO: Record<TonoEstado, string> = { peligro: 'bg-peligro', alerta: 'bg-alerta', info: 'bg-info', exito: 'bg-exito', neutro: 'bg-neutro' };
const BORDE: Record<TonoEstado, string> = {
  peligro: 'border-l-peligro', alerta: 'border-l-alerta', info: 'border-l-info', exito: 'border-l-exito', neutro: 'border-l-neutro',
};
const ICONO: Record<EstadoOrden, LucideIcon> = {
  nueva: CircleDot, asignada: UserCheck, en_curso: Wrench, pausada: Pause,
  finalizada: CheckCircle2, validada: BadgeCheck, devuelta: Undo2, cancelada: Ban,
};
/** El color sale del mismo mapa que las insignias (ADR 182); nueva y validada, más claras para distinguirlas. */
const ESTILO = Object.fromEntries(
  (Object.keys(ICONO) as EstadoOrden[]).map((e) => {
    const tono = ESTADO_ORDEN[e].tono;
    const clases = e === 'nueva' || e === 'validada' ? `${BORDE[tono]} bg-superficie` : BLOQUE_DE_TONO[tono];
    return [e, { clases, punto: PUNTO[tono], icono: ICONO[e] }];
  }),
) as Record<EstadoOrden, { clases: string; punto: string; icono: LucideIcon }>;

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const dm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const urlDia = (d: string) => `/admin/agenda?vista=dia&fecha=${d}`;

export type TurnosPorDia = Record<string, Array<{ usuarioId: string; nombre: string; texto: string }>>;

export interface DatosVista {
  dias: string[];
  hoy: string;
  ahora: number;
  ordenes: OrdenAgenda[];
  general: boolean;
  /** Fecha elegida (para saber qué días son de otro mes en la vista Mes). */
  fecha: string;
  turnos: TurnosPorDia;
}

export function IconoEstado({ estado, className }: { estado: EstadoOrden; className?: string }) {
  const Icono = ESTILO[estado].icono;
  return <Icono aria-hidden="true" className={cx('size-4 shrink-0', className)} />;
}

function Marca({ s, corta = false }: { s: Situacion; corta?: boolean }) {
  if (!s) return null;
  const vencida = s === 'vencida';
  const texto = vencida ? textos.estados.vencida : textos.estados.atrasada;
  return (
    // "Atrasada" va en el color del texto (el amarillo no llega al contraste sobre todos los fondos); el ícono lleva el color.
    <span className={cx('inline-flex items-center gap-1 text-xs font-semibold', vencida ? 'text-peligro' : 'text-texto')} title={corta ? texto : undefined}>
      {vencida ? <AlarmClock aria-hidden="true" className="size-4" /> : <Clock aria-hidden="true" className="size-4 text-alerta" />}
      <span className={corta ? 'sr-only' : undefined}>{texto}</span>
    </span>
  );
}

/** Una línea por OT (celdas del mes): hora, número y título, con el color del estado. */
function ChipOt({ o, ahora }: { o: OrdenAgenda; ahora: number }) {
  const s = situacion(o, ahora);
  const texto = `${o.programadaPara ? horaProgramada(o.programadaPara) : ''} ${codigoOrden(o.numero)} · ${o.titulo} · ${ESTADO_ORDEN[o.estado].texto}`;
  return (
    <Arrastrable id={o.id}>
      <Link
        href={`/admin/ordenes/${o.id}`}
        title={`${texto} · ${o.localNombre}${s ? ` · ${s === 'vencida' ? textos.estados.vencida : textos.estados.atrasada}` : ''}`}
        className={cx(
          'flex min-w-0 items-center gap-1 rounded border-l-4 px-1.5 py-0.5 text-xs hover:underline',
          ESTILO[o.estado].clases,
          s === 'vencida' && 'outline-2 outline-peligro',
          o.estado === 'cancelada' && 'line-through',
        )}
      >
        <IconoEstado estado={o.estado} className="size-3.5" />
        {s ? <Marca s={s} corta /> : null}
        <span className="numeros shrink-0 font-semibold">{o.programadaPara ? horaProgramada(o.programadaPara) : ''}</span>
        <span className="min-w-0 truncate" title={o.titulo}>{o.titulo}</span>
      </Link>
    </Arrastrable>
  );
}

/** Tarjeta de una OT (semana, día y listas): todo lo que hace falta para decidir sin abrirla. */
export function TarjetaOt({ o, ahora, conFecha = false, detalle = false }: { o: OrdenAgenda; ahora: number; conFecha?: boolean; detalle?: boolean }) {
  const { activo, cambiar } = useArrastre();
  const s = situacion(o, ahora);
  const e = ESTADO_ORDEN[o.estado];
  const fecha = o.programadaPara ? `${conFecha ? `${dm(diaDe(o.programadaPara))} ` : ''}${horaOt(o.programadaPara)}` : '';
  return (
    <Arrastrable id={o.id}>
      <article
        className={cx(
          'flex min-w-0 flex-col gap-1 rounded-md border border-borde border-l-4 p-2 text-sm',
          ESTILO[o.estado].clases,
          s === 'vencida' && 'outline-2 outline-peligro',
        )}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          {fecha ? <span className="numeros font-semibold">{fecha}</span> : null}
          <Link href={`/admin/ordenes/${o.id}`} className="numeros inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0">
            {codigoOrden(o.numero)}
          </Link>
          <span className="inline-flex items-center gap-1 text-xs font-semibold">
            <IconoEstado estado={o.estado} />
            {e.texto}
          </span>
          <Marca s={s} />
        </div>
        <p className={cx('font-semibold [overflow-wrap:anywhere]', o.estado === 'cancelada' && 'line-through')}>{o.titulo}</p>
        <p className="flex min-w-0 items-start gap-1 text-texto-2 [overflow-wrap:anywhere]">
          <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {o.localNombre}
        </p>
        <p className="flex min-w-0 items-start gap-1 text-texto-2 [overflow-wrap:anywhere]">
          <Users aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {[...o.tecnicos, ...(o.proveedor ? [textos.proveedores.enLista.replace('{nombre}', o.proveedor)] : [])].join(', ') || textos.etiquetas.sinAsignar}
        </p>
        {detalle ? (
          <>
            {o.equipos.length ? (
              <p className="text-texto-2 [overflow-wrap:anywhere]">
                {textos.etiquetas.equipos}: {o.equipos.map((x) => `${x.codigo} ${x.nombre}`).join(', ')}
              </p>
            ) : null}
            <p className="text-texto-2">
              {textos.etiquetas.prioridad}: {PRIORIDAD_ORDEN[o.prioridad].texto}
              {o.areaNombre ? ` · ${o.areaNombre}` : ''} · {o.tipo === 'preventiva' ? textos.estados.preventiva : textos.estados.correctiva}
            </p>
            {o.venceEn ? (
              <p className={cx('numeros', s === 'vencida' ? 'font-semibold text-peligro' : 'text-texto-2')}>
                {textos.etiquetas.venceEn}: {dm(diaDe(o.venceEn))} {horaDe(o.venceEn)}
              </p>
            ) : null}
          </>
        ) : null}
        {activo && detalle && o.estado !== 'validada' && o.estado !== 'cancelada' ? (
          <button
            type="button"
            onClick={() => cambiar({ id: o.id, codigo: codigoOrden(o.numero), dia: o.programadaPara ? diaDe(o.programadaPara) : null })}
            className="inline-flex min-h-11 items-center gap-1 self-start rounded px-2 font-semibold text-marca underline underline-offset-4 hover:bg-superficie-2 sm:min-h-9"
          >
            <CalendarClock aria-hidden="true" className="size-4" />
            {textos.botones.cambiarDia}
          </button>
        ) : null}
      </article>
    </Arrastrable>
  );
}

function CabeceraDia({ d, hoy, apagado = false }: { d: string; hoy: string; apagado?: boolean }) {
  const f = feriado(d);
  return (
    <div className="flex min-w-0 items-center justify-between gap-1">
      <Link
        href={urlDia(d)}
        aria-label={`${textos.botones.vistaDia} ${dm(d)}`}
        className={cx(
          'numeros inline-flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold hover:bg-superficie-2 sm:size-7',
          d === hoy && 'bg-marca text-sobre-marca hover:bg-marca-hover',
          apagado && d !== hoy && 'text-texto-2',
        )}
      >
        {Number(d.slice(8, 10))}
      </Link>
      {f ? (
        <span className="min-w-0 truncate text-xs text-texto-2" title={`${textos.etiquetas.feriado}: ${f}`}>
          {f}
        </span>
      ) : null}
    </div>
  );
}

const MAX_CHIPS = 3;

/** Mes: grilla de lunes a domingo. En el celular, cada día muestra puntos de color y al tocarlo se listan sus OT. */
export function VistaMes({ dias, hoy, ahora, ordenes, fecha }: DatosVista) {
  const mes = fecha.slice(0, 7);
  const enMes = dias.includes(hoy) && hoy.slice(0, 7) === mes ? hoy : `${mes}-01`;
  const [elegido, setElegido] = useState(enMes);
  const delElegido = delDia(ordenes, elegido);
  return (
    <div className="flex flex-col gap-4">
      {/* Compu y tablet */}
      <div className="hidden overflow-hidden rounded-md border border-borde bg-fondo md:block">
        <div className="grid grid-cols-7 bg-superficie-2">
          {DIAS_SEMANA.map((d) => (
            <div key={d} className="border-b border-borde px-2 py-1.5 text-sm font-semibold">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {dias.map((d, i) => {
            const lista = delDia(ordenes, d);
            const fuera = d.slice(0, 7) !== mes;
            return (
              <div
                key={d}
                className={cx(
                  'min-h-32 min-w-0 border-b border-borde p-1',
                  i % 7 !== 0 && 'border-l',
                  fuera && 'bg-superficie',
                  feriado(d) && 'bg-alerta-suave',
                  d === hoy && 'bg-marca-suave',
                )}
              >
                <CabeceraDia d={d} hoy={hoy} apagado={fuera} />
                <DiaDestino dia={d} className="mt-1 min-h-20">
                  {lista.slice(0, MAX_CHIPS).map((o) => (
                    <ChipOt key={o.id} o={o} ahora={ahora} />
                  ))}
                  {lista.length > MAX_CHIPS ? (
                    <Link href={urlDia(d)} className="px-1.5 text-xs font-semibold text-marca underline underline-offset-2">
                      +{lista.length - MAX_CHIPS} más
                    </Link>
                  ) : null}
                </DiaDestino>
              </div>
            );
          })}
        </div>
      </div>

      {/* Celular */}
      <div className="flex flex-col gap-3 md:hidden">
        <div className="rounded-md border border-borde bg-fondo">
          <div className="grid grid-cols-7 bg-superficie-2">
            {DIAS_SEMANA.map((d) => (
              <div key={d} className="py-1 text-center text-xs font-semibold">{d.charAt(0)}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {dias.map((d) => {
              const lista = delDia(ordenes, d);
              const fuera = d.slice(0, 7) !== mes;
              const demoradas = lista.some((o) => situacion(o, ahora) === 'vencida');
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setElegido(d)}
                  aria-pressed={d === elegido}
                  aria-label={`${dm(d)}: ${lista.length} OT`}
                  className={cx(
                    'relative flex min-h-14 min-w-0 items-center justify-center border-t border-borde',
                    fuera && 'text-texto-2',
                    feriado(d) && 'bg-alerta-suave',
                    d === elegido && 'bg-marca-suave outline-2 -outline-offset-2 outline-marca',
                  )}
                >
                  <span className={cx('numeros inline-flex size-6 items-center justify-center rounded-full text-sm font-semibold', d === hoy && 'bg-marca text-sobre-marca')}>
                    {Number(d.slice(8, 10))}
                  </span>
                  <span className="absolute inset-x-0 bottom-1 flex justify-center gap-0.5" aria-hidden="true">
                    {lista.slice(0, 4).map((o) => (
                      <span key={o.id} className={cx('size-1.5 rounded-full', ESTILO[o.estado].punto)} />
                    ))}
                  </span>
                  {demoradas ? <AlarmClock aria-hidden="true" className="absolute top-0.5 right-0.5 size-3 text-peligro" /> : null}
                </button>
              );
            })}
          </div>
        </div>
        <section aria-labelledby="dia-elegido" className="flex flex-col gap-2">
          <h3 id="dia-elegido" className="font-semibold first-letter:uppercase">
            <Link href={urlDia(elegido)} className="underline underline-offset-4">
              {new Date(`${elegido}T12:00:00Z`).toLocaleDateString('es-AR', { weekday: 'long', timeZone: 'UTC' })} {dm(elegido)}
            </Link>
          </h3>
          {feriado(elegido) ? <p className="text-sm text-texto-2">{textos.etiquetas.feriado}: {feriado(elegido)}</p> : null}
          {delElegido.length === 0 ? <p className="text-texto-2">—</p> : delElegido.map((o) => <TarjetaOt key={o.id} o={o} ahora={ahora} detalle />)}
        </section>
      </div>
    </div>
  );
}

/** Semana: una columna por día (en pantallas chicas, uno abajo del otro). */
export function VistaSemana({ dias, hoy, ahora, ordenes, turnos, general }: DatosVista) {
  return (
    <ol className="grid gap-3 lg:grid-cols-7 lg:gap-0 lg:overflow-hidden lg:rounded-md lg:border lg:border-borde lg:bg-fondo">
      {dias.map((d, i) => {
        const lista = delDia(ordenes, d);
        const deTurno = general ? [] : (turnos[d] ?? []);
        return (
          <li
            key={d}
            className={cx(
              'flex min-w-0 flex-col gap-2 rounded-md border border-borde bg-fondo p-2 lg:rounded-none lg:border-0',
              i > 0 && 'lg:border-l lg:border-borde',
              feriado(d) && 'bg-alerta-suave',
              d === hoy && 'bg-marca-suave',
            )}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-sm font-semibold">{DIAS_SEMANA[i]}</span>
              <CabeceraDia d={d} hoy={hoy} />
            </div>
            {deTurno.map((t) => (
              <p key={t.usuarioId + t.texto} className="text-xs text-texto-2 [overflow-wrap:anywhere]">{t.texto}</p>
            ))}
            <DiaDestino dia={d} className="min-h-16 gap-2">
              {lista.length === 0 ? <p className="text-texto-2 lg:hidden">—</p> : null}
              {lista.map((o) => (
                <TarjetaOt key={o.id} o={o} ahora={ahora} />
              ))}
            </DiaDestino>
          </li>
        );
      })}
    </ol>
  );
}

/** Semana por técnico: solo los que tienen OT o turno esos días (sin filas vacías de "Sin turno"). */
export function VistaPorTecnico({ dias, hoy, ahora, ordenes, turnos }: DatosVista) {
  const conTurno = new Map<string, string>();
  for (const d of dias) for (const t of turnos[d] ?? []) conTurno.set(t.usuarioId, t.nombre);
  const filas = filasPorTecnico(ordenes, [...conTurno].map(([id, nombre]) => ({ id, nombre })));
  return (
    <div className="overflow-x-auto rounded-md border border-borde bg-fondo">
      <table className="w-full min-w-[60rem] table-fixed border-collapse">
        <caption className="sr-only">{textos.titulos.agenda}</caption>
        <thead>
          <tr className="bg-superficie-2">
            <th scope="col" className="w-44 border-b border-borde px-3 py-2 text-left">{textos.etiquetas.tecnicos}</th>
            {dias.map((d, i) => (
              <th key={d} scope="col" className={cx('numeros border-b border-l border-borde px-2 py-2 text-left', feriado(d) && 'bg-alerta-suave', d === hoy && 'bg-marca-suave')}>
                {DIAS_SEMANA[i]} {dm(d)}
                {feriado(d) ? <span className="block truncate text-xs font-normal" title={`${textos.etiquetas.feriado}: ${feriado(d)}`}>{feriado(d)}</span> : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((p) => (
            <tr key={p.id} className="align-top">
              <th scope="row" className="border-b border-borde px-3 py-2 text-left font-semibold [overflow-wrap:anywhere]">
                {p.id === SIN_ASIGNAR ? textos.etiquetas.sinAsignar : p.nombre}
              </th>
              {dias.map((d) => (
                <td key={d} className="border-b border-l border-borde p-1.5">
                  <DiaDestino dia={d} className="min-h-12">
                    {(turnos[d] ?? []).filter((t) => t.usuarioId === p.id).map((t) => (
                      <span key={t.texto} className="text-xs text-texto-2 [overflow-wrap:anywhere]">{t.texto}</span>
                    ))}
                    {delDia(p.ordenes, d).map((o) => (
                      <ChipOt key={o.id} o={o} ahora={ahora} />
                    ))}
                  </DiaDestino>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Día: las OT por hora, con todo el detalle, y quién está de turno. */
export function VistaDia({ dias, ahora, ordenes, turnos, general }: DatosVista) {
  const d = dias[0]!;
  const lista = delDia(ordenes, d);
  const deTurno = turnos[d] ?? [];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <DiaDestino dia={d} className="min-h-24 gap-3">
        {feriado(d) ? <p className="text-sm font-semibold text-texto">{textos.etiquetas.feriado}: {feriado(d)}</p> : null}
        {lista.length === 0 ? <p className="text-texto-2">—</p> : null}
        {lista.map((o) => (
          <TarjetaOt key={o.id} o={o} ahora={ahora} detalle />
        ))}
      </DiaDestino>
      {general || deTurno.length ? (
        <aside aria-labelledby="turnos-dia" className="hoja flex flex-col gap-2 self-start p-4">
          <h3 id="turnos-dia" className="font-semibold">{textos.etiquetas.turnosDelDia}</h3>
          {deTurno.length === 0 ? (
            <p className="text-sm text-texto-2">{textos.mensajes.sinTurnosDia}</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm">
              {deTurno.map((t) => (
                <li key={t.usuarioId + t.texto} className="[overflow-wrap:anywhere]">
                  <span className="font-semibold">{t.nombre}</span> · <span className="text-texto-2">{t.texto}</span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      ) : null}
    </div>
  );
}

/** Referencias de colores: cada estado con su ícono, y las marcas de vencida y atrasada. */
export function Referencias() {
  return (
    <details className="text-sm">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold sm:min-h-9">{textos.etiquetas.referencias}</summary>
      <ul className="mt-2 flex flex-wrap gap-2">
        {(Object.keys(ESTILO) as EstadoOrden[]).map((e) => (
          <li key={e} className={cx('inline-flex items-center gap-1 rounded border-l-4 px-2 py-1', ESTILO[e].clases)}>
            <IconoEstado estado={e} />
            {ESTADO_ORDEN[e].texto}
          </li>
        ))}
        <li className="inline-flex items-center gap-1 rounded px-2 py-1 outline-2 outline-peligro">
          <Marca s="vencida" />
        </li>
        <li className="inline-flex items-center gap-1 rounded px-2 py-1">
          <Marca s="atrasada" />
        </li>
      </ul>
    </details>
  );
}

