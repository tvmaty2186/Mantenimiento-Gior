import Link from '@/componentes/Enlace';
import { Insignia, cx, textos } from '@gior/ui';
import type { Turno } from '@/lib/datos/tipos';
import { TIPO_TURNO } from '@/componentes/estados';
import { diaCorto, diaLargo, horaDe, inicioDia, sumarDias } from '@/lib/fechas';
import { horarioTurno, tocaDia } from '@/lib/turnos';
import { feriado } from '@gior/shared';

type Persona = { id: string; nombre: string };

/** Parte del turno que cae en ese día: "08:00–16:00", "20:00–24:00", "Todo el día". */
function horasDelDia(t: Turno, dia: string): string {
  const ini = Math.max(Date.parse(t.inicio), Date.parse(inicioDia(dia)));
  const finDia = Date.parse(inicioDia(sumarDias(dia, 1)));
  const fin = Math.min(Date.parse(t.fin), finDia);
  if (ini === Date.parse(inicioDia(dia)) && fin === finDia) return 'Todo el día';
  const hf = fin === finDia ? '24:00' : horaDe(new Date(fin).toISOString());
  return `${horaDe(new Date(ini).toISOString())}–${hf}`;
}

function Bloque({ t, dia, enlace }: { t: Turno; dia: string; enlace: string | null }) {
  const contenido = (
    <>
      <span className="block font-semibold">{TIPO_TURNO[t.tipo].texto}</span>
      <span className="numeros block">{horasDelDia(t, dia)}</span>
    </>
  );
  const clases = cx('block rounded-md border border-borde border-l-4 px-2 py-1 text-sm', TIPO_TURNO[t.tipo].bloque);
  return enlace ? (
    <Link href={enlace} className={cx(clases, 'hover:underline')} aria-label={`${t.usuarioNombre}: ${TIPO_TURNO[t.tipo].texto} ${horasDelDia(t, dia)}`}>
      {contenido}
    </Link>
  ) : (
    <div className={clases}>{contenido}</div>
  );
}

/**
 * Semana de turnos: grilla personas × días en pantallas medianas o más, y lista por día en el celular.
 * `enlace(t)` devuelve a dónde lleva cada turno (null = no se puede abrir).
 */
export function Semana({
  lunes,
  personas,
  turnos,
  enlace,
  mostrarPersona = true,
}: {
  lunes: string;
  personas: Persona[];
  turnos: Turno[];
  enlace: (t: Turno) => string | null;
  mostrarPersona?: boolean;
}) {
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  return (
    <>
      {mostrarPersona ? (
        <div className="hidden overflow-x-auto rounded-md border border-borde bg-fondo md:block">
          <table className="w-full min-w-[60rem] table-fixed border-collapse">
            <caption className="sr-only">{textos.titulos.turnos}</caption>
            <thead>
              <tr className="bg-superficie-2">
                <th scope="col" className="w-44 border-b border-borde px-3 py-2 text-left">{textos.etiquetas.persona}</th>
                {dias.map((d) => {
                  const f = feriado(d);
                  return (
                    <th key={d} scope="col" className={cx('numeros border-b border-l border-borde px-2 py-2 text-left', f && 'bg-alerta-suave')}>
                      {diaCorto(d)}
                      {f ? <span className="block text-xs font-normal">{textos.etiquetas.feriado}: {f}</span> : null}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {personas.map((p) => (
                <tr key={p.id} className="align-top">
                  <th scope="row" className="border-b border-borde px-3 py-2 text-left font-semibold [overflow-wrap:anywhere]">
                    {p.nombre}
                  </th>
                  {dias.map((d) => (
                    <td key={d} className="border-b border-l border-borde p-1.5">
                      <div className="flex flex-col gap-1">
                        {turnos
                          .filter((t) => t.usuarioId === p.id && tocaDia(t, d))
                          .map((t) => (
                            <Bloque key={t.id} t={t} dia={d} enlace={enlace(t)} />
                          ))}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <ol className={cx('flex flex-col gap-4', mostrarPersona && 'md:hidden')}>
        {dias.map((d) => {
          const delDia = turnos.filter((t) => tocaDia(t, d));
          return (
            <li key={d} className="rounded-md border border-borde bg-fondo p-4">
              <h3 className="font-semibold first-letter:uppercase">{diaLargo(d)}</h3>
              {feriado(d) ? <p className="text-sm text-texto-2">{textos.etiquetas.feriado}: {feriado(d)}</p> : null}
              {delDia.length === 0 ? (
                <p className="mt-1 text-texto-2">—</p>
              ) : (
                <ul className="mt-2 flex flex-col gap-2">
                  {delDia.map((t) => {
                    const destino = enlace(t);
                    return (
                      <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        {mostrarPersona ? <span className="font-semibold [overflow-wrap:anywhere]">{t.usuarioNombre}</span> : null}
                        <Insignia tono={TIPO_TURNO[t.tipo].tono}>{TIPO_TURNO[t.tipo].texto}</Insignia>
                        {destino ? (
                          <Link href={destino} className="numeros inline-flex min-h-11 items-center text-marca underline underline-offset-4">
                            {horasDelDia(t, d)}
                          </Link>
                        ) : (
                          <span className="numeros">{horasDelDia(t, d)}</span>
                        )}
                        {t.nota ? <span className="min-w-0 basis-full text-sm text-texto-2 [overflow-wrap:anywhere]">{t.nota}</span> : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** Quién está de guardia en este momento. */
export function DeGuardia({ turnos }: { turnos: Turno[] }) {
  return (
    <section aria-labelledby="de-guardia" className="hoja p-5">
      <h2 id="de-guardia" className="text-xl font-semibold">{textos.titulos.deGuardia}</h2>
      {turnos.length === 0 ? (
        <p className="mt-2 text-texto-2">{textos.mensajes.nadieDeGuardia}</p>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-borde">
          {turnos.map((t) => (
            <li key={t.id} className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <span className="font-semibold [overflow-wrap:anywhere]">{t.usuarioNombre}</span>
              <Insignia tono={TIPO_TURNO[t.tipo].tono}>{TIPO_TURNO[t.tipo].texto}</Insignia>
              <span className="numeros">{horarioTurno(t)}</span>
              {t.areaNombre ? <span className="text-texto-2">{t.areaNombre}</span> : null}
              {t.nota ? <span className="min-w-0 basis-full text-sm text-texto-2 [overflow-wrap:anywhere]">{t.nota}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
