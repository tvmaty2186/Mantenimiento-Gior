'use client';

import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { AlertCircle, Eye, EyeOff, Paperclip } from 'lucide-react';
import { cx } from '../cx';
import { textos } from '../textos/es-AR';
import { EntradaFecha, type TipoNativoFecha } from './EntradaFecha';
import { clasesBoton } from './Boton';

interface CampoProps {
  /** Etiqueta siempre visible, arriba del campo, en una línea (≤ 32 caracteres). */
  etiqueta: string;
  /** Explicación adicional debajo del campo. */
  ayuda?: string;
  /** Mensaje de error: qué pasó y cómo corregirlo. */
  error?: string | undefined;
  opcional?: boolean;
  className?: string;
  /** Un único control (Entrada, Selector…). Recibe id y aria-* automáticamente. */
  children: ReactElement;
}

export function Campo({ etiqueta, ayuda, error, opcional, className, children }: CampoProps) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  const idError = `${id}-error`;
  const describe = [ayuda ? idAyuda : null, error ? idError : null].filter(Boolean).join(' ') || undefined;

  const control = isValidElement<Record<string, unknown>>(children)
    ? cloneElement(children, {
        id,
        'aria-describedby': describe,
        'aria-invalid': error ? true : undefined,
      })
    : children;

  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', className)}>
      {/* Una línea por presupuesto de texto (≤ 32); si la letra está muy agrandada, baja de línea en vez de salirse. */}
      <label htmlFor={id} className="text-base font-semibold text-texto [overflow-wrap:anywhere]">
        {etiqueta}
        {opcional ? <span className="font-normal text-texto-2"> (opcional)</span> : null}
      </label>
      {control}
      {ayuda ? (
        <p id={idAyuda} className="text-sm text-texto-2">
          {ayuda}
        </p>
      ) : null}
      {error ? (
        <p id={idError} role="alert" data-error-campo="" className="flex items-start gap-1.5 text-sm font-semibold text-peligro">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

const BASE_CONTROL =
  'block w-full min-w-0 rounded border border-borde-campo bg-fondo px-3 text-base text-texto ' +
  'placeholder:text-texto-2/70 aria-[invalid=true]:border-peligro aria-[invalid=true]:border-2 ' +
  'disabled:cursor-not-allowed disabled:bg-superficie-2';

/**
 * Campo de texto. Si es `type="password"`, siempre se dibuja con el botón para ver la contraseña
 * (regla del doc 11 §6): no hay forma de hacer un campo de contraseña sin ese botón.
 * Si es `date`, `time` o `datetime-local`, se dibuja como `EntradaFecha` (dd/mm/aaaa y 24 h, ADR 082).
 */
export function Entrada({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  if (props.type === 'password') return <EntradaContrasena className={className} {...props} />;
  // Fechas y horas siempre en dd/mm/aaaa y 24 h, sin depender del idioma del navegador (ADR 082).
  if (props.type === 'date' || props.type === 'time' || props.type === 'datetime-local') {
    const { type, ...resto } = props;
    return <EntradaFecha tipoNativo={type as TipoNativoFecha} className={className} {...resto} />;
  }
  // El botón del navegador decía "Choose File" en inglés (informe de prueba del 15/12): se dibuja uno propio.
  if (props.type === 'file') {
    const { type: _t, ...resto } = props;
    return <EntradaArchivo className={className} {...resto} />;
  }
  return <input className={cx(BASE_CONTROL, 'h-11 sm:h-10', className)} {...props} />;
}

/**
 * Elegir un archivo con el botón "Elegir archivo" en castellano y el nombre de lo elegido al lado. Si es una sola
 * imagen, la muestra chica abajo para ver cómo queda. El campo real queda oculto pero sigue en el formulario.
 */
export function EntradaArchivo({ className: _c, id, onChange, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const idPropio = useId();
  const idInput = id ?? idPropio;
  const ref = useRef<HTMLInputElement>(null);
  const [nombres, setNombres] = useState<string[]>([]);
  const [vista, setVista] = useState<string | null>(null);
  useEffect(() => () => (vista ? URL.revokeObjectURL(vista) : undefined), [vista]);
  useEffect(() => {
    // Al vaciar el formulario (después de subir) se borra también el nombre que se mostraba.
    const form = ref.current?.form;
    if (!form) return;
    const limpiar = () => {
      setNombres([]);
      setVista(null);
    };
    form.addEventListener('reset', limpiar);
    return () => form.removeEventListener('reset', limpiar);
  }, []);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <input
          {...props}
          ref={ref}
          id={idInput}
          type="file"
          className="peer sr-only"
          onChange={(e) => {
            const archivos = [...(e.target.files ?? [])];
            setNombres(archivos.map((a) => a.name));
            const uno = archivos.length === 1 ? archivos[0]! : null;
            setVista(uno && uno.type.startsWith('image/') && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(uno) : null);
            onChange?.(e);
          }}
        />
        <label
          htmlFor={idInput}
          aria-hidden="true"
          className={cx(
            clasesBoton({ variante: 'secundario' }),
            'cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marca',
            'peer-disabled:cursor-not-allowed peer-disabled:opacity-60',
          )}
        >
          <Paperclip aria-hidden="true" className="size-5" />
          {textos.botones.elegirArchivo}
        </label>
        <span className="min-w-0 text-texto-2 [overflow-wrap:anywhere]">{nombres.length ? nombres.join(', ') : textos.etiquetas.ningunArchivo}</span>
      </div>
      {vista ? <img src={vista} alt="" className="max-h-40 w-auto max-w-full self-start rounded border border-borde object-contain" /> : null}
    </div>
  );
}

/** Contraseña con botón "Mostrar / Ocultar" (ojo) dentro del mismo cuadro, sin encimarse con el texto. */
export function EntradaContrasena({ className, id, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false);
  const idPropio = useId();
  const idInput = id ?? idPropio;
  const etiqueta = visible ? textos.botones.ocultarContrasena : textos.botones.mostrarContrasena;
  const Icono = visible ? EyeOff : Eye;
  return (
    <div
      className={cx(
        'flex w-full min-w-0 items-stretch rounded border border-borde-campo bg-fondo sm:h-10',
        'has-[[aria-invalid=true]]:border-2 has-[[aria-invalid=true]]:border-peligro',
        'has-[:disabled]:bg-superficie-2',
        className,
      )}
    >
      <input
        {...props}
        id={idInput}
        type={visible ? 'text' : 'password'}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        className="h-11 min-w-0 flex-1 rounded-l-lg border-0 sm:h-auto bg-transparent px-3 text-base text-texto placeholder:text-texto-2/70 disabled:cursor-not-allowed"
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={etiqueta}
        aria-pressed={visible}
        aria-controls={idInput}
        title={etiqueta}
        disabled={props.disabled}
        className="flex h-11 w-11 shrink-0 items-center sm:h-auto justify-center rounded-r-lg text-texto-2 hover:bg-superficie-2 hover:text-texto"
      >
        <Icono aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}

/** Casilla sí/no con su texto al lado; toda la fila es tocable (≥ 44 px de alto en celular). */
export function Casilla({
  etiqueta,
  ayuda,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { etiqueta: string; ayuda?: string }) {
  const id = useId();
  return (
    <div className={cx('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-3 sm:min-h-10">
        <input id={id} type="checkbox" className="size-5 shrink-0 accent-marca" {...props} />
        <span className="font-semibold">{etiqueta}</span>
      </label>
      {ayuda ? <p className="pl-8 text-sm text-texto-2">{ayuda}</p> : null}
    </div>
  );
}

/** Texto largo: crece solo con el contenido (doc 11 §4.2), nunca se sale de la caja. */
export function AreaTexto({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={3}
      className={cx(BASE_CONTROL, 'min-h-24 py-2 [field-sizing:content]', className)}
      {...props}
    />
  );
}

export function Selector({
  className,
  compacto = false,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { compacto?: boolean; children: ReactNode }) {
  return (
    <select
      className={cx(BASE_CONTROL, 'selector-gior pr-9', compacto ? 'h-11 sm:h-9 text-sm sm:text-base' : 'h-11 sm:h-10', className)}
      {...props}
    >
      {children}
    </select>
  );
}
