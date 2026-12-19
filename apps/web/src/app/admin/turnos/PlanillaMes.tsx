'use client';

import { useState, useTransition } from 'react';
import { Eraser, Undo2 } from 'lucide-react';
import { Alerta, Boton, cx, textos } from '@gior/ui';
import type { FichaTurno } from '@/lib/datos/tipos';
import { diaConAnio } from '@/lib/fechas';
import { inicialDia, letraSobre, textoHorarioFicha } from '@/lib/turnos';
import { asignarFicha } from './acciones';

type Persona = { id: string; nombre: string };
const BORRAR = '__borrar__';
const clave = (usuarioId: string, dia: string) => `${usuarioId}|${dia}`;
const feriadoDe = (dia: string) => {
  const f = inicialDia(dia).feriado;
  return f ? ` (${textos.etiquetas.feriado.toLowerCase()}: ${f})` : '';
};

function Ficha({ f, className }: { f: Pick<FichaTurno, 'sigla' | 'color'>; className?: string }) {
  return (
    <span
      className={cx('inline-flex min-w-7 items-center justify-center rounded px-0.5 text-sm font-semibold', className)}
      style={{ backgroundColor: f.color, color: letraSobre(f.color) }}
    >
      {f.sigla}
    </span>
  );
}

/**
 * Planilla del mes (ADR 092): una fila por técnico y una columna por día. Se elige una ficha de la paleta
 * y se toca cada día para cargarla; tocar de nuevo con la misma ficha (o con "Borrar") deja el día vacío.
 * Ninguna ficha viene elegida y cada cambio se puede deshacer: antes un clic sin querer cambiaba el turno
 * real de alguien (informe de prueba del 15/12, ADR 103).
 * `celdas` = ficha de cada "persona|día"; `otros` = turnos cargados a mano ese día (se ven en gris).
 */
export function PlanillaMes({
  dias,
  hoy,
  personas,
  fichas,
  celdas: iniciales,
  otros,
  editable,
}: {
  dias: string[];
  hoy: string;
  personas: Persona[];
  fichas: FichaTurno[];
  celdas: Record<string, string>;
  otros: Record<string, string>;
  editable: boolean;
}) {
  const activas = fichas.filter((f) => f.activo);
  const porId = new Map(fichas.map((f) => [f.id, f]));
  const [elegida, setElegida] = useState<string | null>(null);
  const [celdas, setCeldas] = useState(iniciales);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ultimo, setUltimo] = useState<{ usuarioId: string; dia: string; antes: string | null; texto: string } | null>(null);
  const [, iniciar] = useTransition();
  const nombreDe = (id: string) => personas.find((p) => p.id === id)?.nombre ?? '';

  const poner = (usuarioId: string, dia: string, nueva: string | null, deshaciendo: boolean) => {
    const k = clave(usuarioId, dia);
    const antes = celdas[k] ?? null;
    if (nueva === antes) return;
    setError(null);
    setAviso(null);
    setUltimo(deshaciendo ? null : { usuarioId, dia, antes, texto: `${nombreDe(usuarioId)}, ${diaConAnio(dia)}` });
    setCeldas((c) => {
      const copia = { ...c };
      if (nueva) copia[k] = nueva;
      else delete copia[k];
      return copia;
    });
    iniciar(async () => {
      const r = await asignarFicha(usuarioId, dia, nueva);
      if (!r.ok) {
        setError(r.mensaje ?? textos.mensajes.errorInesperado);
        setUltimo(null);
        setCeldas((c) => {
          const copia = { ...c };
          if (antes) copia[k] = antes;
          else delete copia[k];
          return copia;
        });
      }
    });
  };

  const tocar = (usuarioId: string, dia: string) => {
    if (!elegida) {
      setAviso(textos.mensajes.elegiFicha);
      return;
    }
    const antes = celdas[clave(usuarioId, dia)] ?? null;
    poner(usuarioId, dia, elegida === BORRAR || elegida === antes ? null : elegida, false);
  };

  return (
    <div className="flex flex-col gap-4">
      {editable ? (
        activas.length === 0 ? (
          <Alerta tono="info">{textos.mensajes.sinFichas}</Alerta>
        ) : (
          <div role="group" aria-label={textos.titulos.fichasTurno} className="flex flex-wrap gap-2">
            {activas.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={elegida === f.id}
                onClick={() => setElegida(f.id)}
                className={cx(
                  'flex min-h-11 items-center gap-2 rounded-md border bg-fondo px-2 py-1 text-left text-sm',
                  elegida === f.id ? 'border-marca ring-2 ring-marca' : 'border-borde hover:bg-superficie',
                )}
              >
                <Ficha f={f} />
                <span className="whitespace-nowrap font-semibold">{f.nombre}</span>
                <span className="numeros whitespace-nowrap text-texto-2">{textoHorarioFicha(f)}</span>
              </button>
            ))}
            <button
              type="button"
              aria-pressed={elegida === BORRAR}
              onClick={() => setElegida(BORRAR)}
              className={cx(
                'flex min-h-11 items-center gap-2 rounded-md border bg-fondo px-3 py-1 text-sm font-semibold',
                elegida === BORRAR ? 'border-marca ring-2 ring-marca' : 'border-borde hover:bg-superficie',
              )}
            >
              <Eraser className="size-5" aria-hidden />
              {textos.botones.borrarCelda}
            </button>
          </div>
        )
      ) : null}
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      {aviso ? <Alerta tono="info">{aviso}</Alerta> : null}
      {ultimo ? (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-md border border-borde bg-superficie px-3 py-2">
          <span>{`${textos.mensajes.turnoCambiado} ${ultimo.texto}.`}</span>
          <Boton variante="secundario" icono={<Undo2 className="size-5" />} onClick={() => poner(ultimo.usuarioId, ultimo.dia, ultimo.antes, true)}>
            {textos.botones.deshacer}
          </Boton>
        </div>
      ) : null}

      <div className="relative w-full overflow-x-auto rounded-md border border-borde bg-fondo">
        <table className="border-collapse text-sm">
          <caption className="sr-only">{textos.titulos.turnos}</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 min-w-32 border-b border-r border-borde bg-fondo px-2 py-1 text-left">
                {textos.etiquetas.tecnico}
              </th>
              {dias.map((d) => {
                const { inicial, finDeSemana, feriado } = inicialDia(d);
                return (
                  <th
                    key={d}
                    scope="col"
                    aria-label={feriado ? `${diaConAnio(d)}, ${textos.etiquetas.feriado}: ${feriado}` : diaConAnio(d)}
                    title={feriado ? `${textos.etiquetas.feriado}: ${feriado}` : undefined}
                    className={cx(
                      'numeros min-w-8 border-b border-r border-borde px-0.5 py-1 text-center font-semibold',
                      // Un solo fondo: cx no resuelve choques y "hoy" un sábado quedaba blanco sobre gris.
                      d === hoy ? 'bg-marca text-fondo' : feriado ? 'bg-alerta-suave' : finDeSemana && 'bg-superficie',
                    )}
                  >
                    <span className="block">{Number(d.slice(8))}</span>
                    <span className={cx('block text-xs', d === hoy ? 'text-fondo' : 'text-texto-2')}>{feriado ? textos.etiquetas.feriadoCorto : inicial}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {personas.map((p) => (
              <tr key={p.id}>
                <th scope="row" className="sticky left-0 z-10 min-w-32 border-b border-r border-borde bg-fondo px-2 py-1 text-left font-semibold">
                  {p.nombre}
                </th>
                {dias.map((d) => {
                  const k = clave(p.id, d);
                  const f = celdas[k] ? porId.get(celdas[k]) : undefined;
                  const otro = otros[k];
                  const descripcion = f ? `${f.nombre} (${textoHorarioFicha(f)})` : otro ?? 'vacío';
                  const etiqueta = `${p.nombre}, ${diaConAnio(d)}${feriadoDe(d)}: ${descripcion}`;
                  const contenido = f ? (
                    <Ficha f={f} />
                  ) : otro ? (
                    <span className="inline-flex min-w-8 justify-center rounded bg-neutro-suave px-1 text-xs" aria-hidden>
                      •
                    </span>
                  ) : null;
                  const info = inicialDia(d);
                  const fondo = d === hoy ? 'bg-marca-suave' : info.feriado ? 'bg-alerta-suave' : info.finDeSemana ? 'bg-superficie' : '';
                  return (
                    <td key={d} className={cx('border-b border-r border-borde p-0 text-center', fondo)}>
                      {editable ? (
                        <button
                          type="button"
                          aria-label={etiqueta}
                          title={descripcion}
                          onClick={() => tocar(p.id, d)}
                          className="flex h-10 w-full min-w-8 items-center justify-center hover:bg-marca-suave focus-visible:outline-2"
                        >
                          {contenido}
                        </button>
                      ) : (
                        <span className="flex h-10 items-center justify-center" title={descripcion}>
                          {contenido}
                          <span className="sr-only">{etiqueta}</span>
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
