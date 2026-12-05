'use client';

import { useEffect, useState, type InputHTMLAttributes } from 'react';
import { Entrada } from '@gior/ui';

const aTexto = (n: number | undefined | null) => (n === undefined || n === null ? '' : String(n));

/** Lee "1,5" o "1.5". Vacío → undefined; texto que no es número → NaN. */
export const leerNumero = (t: string) => {
  const limpio = t.trim().replace(',', '.');
  if (limpio === '') return undefined;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : Number.NaN;
};

/**
 * Número con texto libre mientras se escribe ("-", "1," no se pierden).
 * Avisa el número leído (o NaN si no es un número) sin pisar lo que la persona está tipeando.
 */
export function EntradaNumero({
  valor,
  alCambiar,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  valor: number | undefined | null;
  alCambiar: (n: number | undefined) => void;
}) {
  const [texto, setTexto] = useState(aTexto(valor));
  useEffect(() => {
    // Si el valor cambia desde afuera (p. ej. "Borrar respuestas"), se muestra el nuevo.
    setTexto((t) => {
      const actual = leerNumero(t);
      return actual === valor || (actual === undefined && (valor === undefined || valor === null)) ? t : aTexto(valor);
    });
  }, [valor]);
  return (
    <Entrada
      {...props}
      type="text"
      inputMode="decimal"
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value);
        alCambiar(leerNumero(e.target.value));
      }}
    />
  );
}
