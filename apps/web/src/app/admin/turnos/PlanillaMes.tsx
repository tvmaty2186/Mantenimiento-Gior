'use client';

import { useState, useTransition } from 'react';
import { Eraser } from 'lucide-react';
import { Alerta, cx, textos } from '@gior/ui';
import type { FichaTurno } from '@/lib/datos/tipos';
import { diaConAnio } from '@/lib/fechas';
import { inicialDia, letraSobre, textoHorarioFicha } from '@/lib/turnos';
import { asignarFicha } from './acciones';

type Persona = { id: string; nombre: string };
const BORRAR = '__borrar__';
const clave = (usuarioId: string, dia: string) => `${usuarioId}|${dia}`;

function Ficha({ f, className }: { f: Pick<FichaTurno, 'sigla' | 'color'>; className?: string }) {
  return (
    <span
      className={cx('inline-flex min-w-8 items-center justify-center rounded px-1 text-sm font-semibold', className)}
      style={{ backgroundColor: f.color, color: letraSobre(f.color) }}
    >
      {f.sigla}
    </span>
  );
}

/**
 * Planilla del mes (ADR 092): una fila por técnico y una columna por día. Se elige una ficha de la paleta
 * y se toca cada día para cargarla; tocar de nuevo con la misma ficha (o con "Borrar") deja el día vacío.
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
  const [elegida, setElegida] = useState<string>(activas[0]?.id ?? BORRAR);
  const [celdas, setCeldas] = useState(iniciales);
  const [error, setError] = useState<string | null>(null);
  const [, iniciar] = useTransition();

  const tocar = (usuarioId: string, dia: string) => {
    const k = clave(usuarioId, dia);
    const antes = celdas[k] ?? null;
    const nueva = elegida === BORRAR || elegida === antes ? null : elegida;
    if (nueva === antes) return;
    setError(null);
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
        setCeldas((c) => {
          const copia = { ...c };
          if (antes) copia[k] = antes;
          else delete copia[k];
          return copia;
        });
      }
    });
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
                <span>
                  <span className="block font-semibold">{f.nombre}</span>
                  <span className="numeros block text-texto-2">{textoHorarioFicha(f)}</span>
                </span>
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

      <div className="w-full overflow-x-auto rounded-md border border-borde bg-fondo">
        <table className="border-collapse text-sm">
          <caption className="sr-only">{textos.titulos.turnos}</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 min-w-40 border-b border-r border-borde bg-fondo px-2 py-1 text-left">
                {textos.etiquetas.tecnico}
              </th>
              {dias.map((d) => {
                const { inicial, finDeSemana } = inicialDia(d);
                return (
                  <th
                    key={d}
                    scope="col"
                    aria-label={diaConAnio(d)}
                    className={cx(
                      'numeros min-w-10 border-b border-r border-borde px-0.5 py-1 text-center font-semibold',
                      finDeSemana && 'bg-superficie',
                      d === hoy && 'text-marca underline',
                    )}
                  >
                    <span className="block">{Number(d.slice(8))}</span>
                    <span className="block text-xs text-texto-2">{inicial}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {personas.map((p) => (
              <tr key={p.id}>
                <th scope="row" className="sticky left-0 z-10 min-w-40 border-b border-r border-borde bg-fondo px-2 py-1 text-left font-semibold">
                  {p.nombre}
                </th>
                {dias.map((d) => {
                  const k = clave(p.id, d);
                  const f = celdas[k] ? porId.get(celdas[k]) : undefined;
                  const otro = otros[k];
                  const descripcion = f ? `${f.nombre} (${textoHorarioFicha(f)})` : otro ?? 'vacío';
                  const etiqueta = `${p.nombre}, ${diaConAnio(d)}: ${descripcion}`;
                  const contenido = f ? (
                    <Ficha f={f} />
                  ) : otro ? (
                    <span className="inline-flex min-w-8 justify-center rounded bg-neutro-suave px-1 text-xs" aria-hidden>
                      •
                    </span>
                  ) : null;
                  const fondo = inicialDia(d).finDeSemana ? 'bg-superficie' : '';
                  return (
                    <td key={d} className={cx('border-b border-r border-borde p-0 text-center', fondo)}>
                      {editable ? (
                        <button
                          type="button"
                          aria-label={etiqueta}
                          title={descripcion}
                          onClick={() => tocar(p.id, d)}
                          className="flex h-10 w-full min-w-10 items-center justify-center hover:bg-marca-suave focus-visible:outline-2"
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
