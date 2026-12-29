'use client';

import { Children, isValidElement, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cx } from '../../cx';
import { Desplegable } from './Desplegable';
import type { OpcionDesplegable } from './logica';

type SelectorProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'multiple' | 'size'> & { compacto?: boolean; children: ReactNode };

const useEfecto = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Lista de una sola opción. Se escribe como un `<select>` (con sus `<option>`), pero se ve y se usa como el
 * `Desplegable`: siempre con Buscar (ADR 171). El `<select>` real queda oculto: guarda el valor, viaja en el formulario
 * y avisa los cambios con `onChange`, como siempre.
 */
export function Selector({ className, compacto = false, children, id, value, defaultValue, onChange, disabled, ...props }: SelectorProps) {
  const ref = useRef<HTMLSelectElement>(null);
  const [propio, setPropio] = useState(String(defaultValue ?? ''));
  const opciones = leerOpciones(children);
  const pedido = value === undefined ? propio : String(value);
  // Si el valor no está en la lista, un `<select>` muestra la primera.
  const actual = opciones.some((o) => o.id === pedido) ? pedido : (opciones[0]?.id ?? '');

  // Si cambian las opciones, el `<select>` puede quedar en otra: se muestra la que de verdad se va a enviar.
  useEfecto(() => {
    if (value === undefined && ref.current && ref.current.value !== propio) setPropio(ref.current.value);
  });
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const alVaciar = () =>
      setTimeout(() => {
        if (!ref.current) return;
        if (value === undefined) setPropio(ref.current.value);
        else ref.current.value = String(value);
      });
    form.addEventListener('reset', alVaciar);
    return () => form.removeEventListener('reset', alVaciar);
  }, [value]);

  const { 'aria-label': ariaLabel, 'aria-describedby': describe, 'aria-invalid': invalido, title, ...resto } = props;
  return (
    // `minmax(0,1fr)`: un texto largo elegido se corta con "…" y no ensancha la pantalla.
    <div className={cx('grid min-w-0 grid-cols-[minmax(0,1fr)]', !/(^|\s)w-/.test(className ?? '') && 'w-full', className)} title={title}>
      <Desplegable
        id={id}
        opciones={opciones}
        valor={[actual]}
        alCambiar={([elegida]) => {
          const s = ref.current;
          if (!s || elegida === undefined || elegida === actual) return;
          s.value = elegida;
          s.dispatchEvent(new Event('change', { bubbles: true }));
        }}
        disabled={disabled}
        compacto={compacto}
        suelta
        aria-label={ariaLabel}
        aria-describedby={describe}
        aria-invalid={invalido === true || invalido === 'true' || undefined}
      />
      <select
        {...resto}
        ref={ref}
        hidden
        aria-hidden="true"
        tabIndex={-1}
        disabled={disabled}
        {...(value === undefined ? { defaultValue } : { value })}
        onChange={(e) => {
          setPropio(e.target.value);
          onChange?.(e);
        }}
      >
        {children}
      </select>
    </div>
  );
}

/** Los `<option>` escritos adentro, estén sueltos, en una lista o en un fragmento. */
function leerOpciones(children: ReactNode): OpcionDesplegable[] {
  return Children.toArray(children).flatMap((c) => {
    if (!isValidElement<{ value?: string | number; children?: ReactNode }>(c)) return [];
    if (c.type !== 'option') return leerOpciones(c.props.children);
    const nombre = texto(c.props.children);
    return [{ id: String(c.props.value ?? nombre), nombre }];
  });
}

const texto = (n: ReactNode): string =>
  Children.toArray(n)
    .map((x) => (typeof x === 'string' || typeof x === 'number' ? String(x) : ''))
    .join('');
