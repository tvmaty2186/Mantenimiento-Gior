'use client';

import { useEffect, useRef, useState, type ChangeEvent, type InputHTMLAttributes } from 'react';
import { CalendarDays } from 'lucide-react';
import { FORMATO_FECHA, latinoAValor, mascaraFecha, valorALatino, type TipoFecha } from '@gior/shared';
import { cx } from '../cx';
import { textos } from '../textos/es-AR';

export type TipoNativoFecha = 'date' | 'time' | 'datetime-local';

const TIPOS: Record<TipoNativoFecha, TipoFecha> = { date: 'fecha', time: 'hora', 'datetime-local': 'fecha_hora' };

/**
 * Fecha, hora o fecha y hora SIEMPRE en dd/mm/aaaa y 24 h (ADR 082), aunque el navegador esté en otro idioma.
 * Se escribe con máscara (las barras y los dos puntos se ponen solos) o se elige en el calendario.
 * El formulario recibe el mismo valor que un <input type="date|time|datetime-local">
 * ("aaaa-mm-dd", "hh:mm", "aaaa-mm-ddThh:mm"), en un campo oculto con el mismo `name`:
 * el servidor no cambia. Si lo escrito no es una fecha válida, el campo oculto lo lleva tal cual (para que el
 * servidor avise), `onChange` recibe "" (como un campo nativo) y el cuadro se marca en rojo al salir.
 */
export function EntradaFecha({
  tipoNativo,
  className,
  name,
  value,
  defaultValue,
  onChange,
  min,
  max,
  disabled,
  ...resto
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { tipoNativo: TipoNativoFecha }) {
  const tipo = TIPOS[tipoNativo];
  const controlado = value !== undefined;
  const externo = String((controlado ? value : defaultValue) ?? '');
  const [texto, setTexto] = useState(() => valorALatino(externo, tipo));
  const [mal, setMal] = useState(false);
  const ultimo = useRef(externo);
  const inicial = useRef(externo);
  const nativo = useRef<HTMLInputElement>(null);

  // Valor que cambia desde afuera (una sugerencia, o un atajo que recarga la página con otro defaultValue): se muestra.
  useEffect(() => {
    if (controlado ? externo !== ultimo.current : externo !== inicial.current) {
      ultimo.current = externo;
      inicial.current = externo;
      setTexto(valorALatino(externo, tipo));
      setMal(false);
    }
  }, [controlado, externo, tipo]);

  const tecnico = (t: string) => {
    const v = latinoAValor(t, tipo);
    return v === null ? '' : (v ?? t.trim());
  };
  const valido = (t: string) => latinoAValor(t, tipo) ?? '';

  const cambiar = (t: string) => {
    setTexto(t);
    setMal(false);
    const v = valido(t);
    if (v === ultimo.current) return;
    ultimo.current = v;
    onChange?.({ target: { value: v, name }, currentTarget: { value: v, name } } as unknown as ChangeEvent<HTMLInputElement>);
  };

  const conCalendario = tipo !== 'hora';
  const campo = (
    <input
      {...resto}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder={FORMATO_FECHA[tipo]}
      maxLength={FORMATO_FECHA[tipo].length}
      disabled={disabled}
      value={texto}
      aria-invalid={resto['aria-invalid'] ?? (mal || undefined)}
      onChange={(e) => cambiar(mascaraFecha(e.target.value, tipo))}
      onBlur={(e) => {
        // Completa los ceros: "7/1/2027" → "07/01/2027".
        const v = latinoAValor(texto, tipo);
        if (v) setTexto(valorALatino(v, tipo));
        setMal(v === undefined);
        resto.onBlur?.(e);
      }}
      className={
        conCalendario
          ? 'numeros h-11 min-w-0 flex-1 rounded-l-lg border-0 bg-transparent px-3 text-base text-texto placeholder:text-texto-2/70 disabled:cursor-not-allowed sm:h-auto'
          : cx(
              'numeros block h-11 w-full min-w-0 rounded border border-borde-campo bg-fondo px-3 text-base text-texto sm:h-10',
              'placeholder:text-texto-2/70 aria-[invalid=true]:border-2 aria-[invalid=true]:border-peligro',
              'disabled:cursor-not-allowed disabled:bg-superficie-2',
              className,
            )
      }
    />
  );
  const oculto = name ? <input type="hidden" name={name} value={tecnico(texto)} /> : null;

  if (!conCalendario) {
    return (
      <>
        {campo}
        {oculto}
      </>
    );
  }

  return (
    <div
      className={cx(
        'relative flex w-full min-w-0 items-stretch rounded border border-borde-campo bg-fondo sm:h-10',
        'has-[[aria-invalid=true]]:border-2 has-[[aria-invalid=true]]:border-peligro',
        'has-[:disabled]:bg-superficie-2',
        className,
      )}
    >
      {campo}
      <button
        type="button"
        onClick={() => {
          const el = nativo.current;
          if (!el) return;
          try {
            el.showPicker();
          } catch {
            el.focus();
          }
        }}
        aria-label={textos.botones.elegirFecha}
        title={textos.botones.elegirFecha}
        disabled={disabled}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-r-lg text-texto-2 hover:bg-superficie-2 hover:text-texto sm:h-auto"
      >
        <CalendarDays aria-hidden="true" className="size-5" />
      </button>
      {/* Calendario del navegador: solo para elegir; lo que se ve y se guarda es el texto de al lado. */}
      <input
        ref={nativo}
        type={tipoNativo}
        tabIndex={-1}
        aria-hidden="true"
        value={valido(texto)}
        min={min}
        max={max}
        onChange={(e) => cambiar(valorALatino(e.target.value, tipo))}
        className="pointer-events-none absolute right-0 bottom-0 h-px w-px opacity-0"
      />
      {oculto}
    </div>
  );
}
