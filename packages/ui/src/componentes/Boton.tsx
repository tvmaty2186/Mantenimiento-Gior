import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cx } from '../cx';

/** `barra`: para usar sobre la barra superior de color marca. */
export type VarianteBoton = 'principal' | 'secundario' | 'terciario' | 'peligro' | 'barra';
export type TamanoBoton = 'compacto' | 'normal' | 'grande';

export interface BotonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  variante?: VarianteBoton;
  tamano?: TamanoBoton;
  /** Ícono a la izquierda del texto. */
  icono?: ReactNode;
  /** Muestra un indicador y bloquea el botón sin cambiar su ancho. */
  cargando?: boolean;
  anchoCompleto?: boolean;
  /** Texto del botón: máximo 22 caracteres, empezando con un verbo (doc 11 §4.1). */
  children: ReactNode;
}

const VARIANTES: Record<VarianteBoton, string> = {
  principal: 'bg-marca text-sobre-marca hover:bg-marca-hover border border-transparent',
  // Estilo Odoo: secundario gris con texto oscuro (ADR 018).
  secundario: 'bg-superficie-2 text-texto border border-borde hover:bg-borde',
  terciario: 'bg-transparent text-marca border border-transparent hover:bg-marca-suave',
  peligro: 'bg-peligro text-fondo hover:bg-peligro-hover border border-transparent',
  barra: 'bg-transparent text-sobre-marca border border-sobre-marca/40 hover:bg-marca-hover',
};

// Alto: 44 px en pantallas chicas (área táctil) y 40 px en escritorio; relleno horizontal ≥ 16 px.
const TAMANOS: Record<TamanoBoton, string> = {
  compacto: 'h-11 sm:h-8 px-4 sm:px-3 text-sm',
  normal: 'h-11 sm:h-10 px-4 text-base',
  grande: 'h-14 px-5 text-lg',
};

const BASE =
  'relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded font-semibold ' +
  'min-w-[88px] select-none transition-colors';

/** Clases de botón para usar en enlaces que se ven como botones (p. ej. `next/link`). */
export function clasesBoton({
  variante = 'principal',
  tamano = 'normal',
  anchoCompleto = false,
}: { variante?: VarianteBoton; tamano?: TamanoBoton; anchoCompleto?: boolean } = {}) {
  return cx(BASE, VARIANTES[variante], TAMANOS[tamano], anchoCompleto && 'w-full');
}

/**
 * Botón del sistema de diseño.
 * Reglas: texto en una sola línea, centrado, nunca pegado al borde; el ancho crece con el texto.
 */
export function Boton({
  variante = 'principal',
  tamano = 'normal',
  icono,
  cargando = false,
  anchoCompleto = false,
  disabled,
  className,
  type = 'button',
  children,
  ...resto
}: BotonProps) {
  return (
    <button
      type={type}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={cx(
        clasesBoton({ variante, tamano, anchoCompleto }),
        'disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
      {...resto}
    >
      <span className={cx('inline-flex items-center justify-center gap-2', cargando && 'invisible')}>
        {icono ? <span aria-hidden="true" className="inline-flex size-5 shrink-0 items-center justify-center">{icono}</span> : null}
        <span>{children}</span>
      </span>
      {cargando ? (
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
          <Loader2 className="size-5 animate-spin" />
        </span>
      ) : null}
    </button>
  );
}
