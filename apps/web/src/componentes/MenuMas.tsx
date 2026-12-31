'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { coincideTexto } from '@gior/shared';
import { clasesBoton, cx, textos } from '@gior/ui';

export interface OpcionMenu {
  id: string;
  texto: string;
  icono?: ReactNode;
  /** Lo destructivo (Rechazar) en rojo. */
  peligro?: boolean;
  /** Botón que envía el formulario donde está el menú, con `name="accion"` y este valor. */
  enviar?: string;
  alElegir?: () => void;
  disabled?: boolean;
}

/** Con más opciones que esto, el menú lleva buscador (regla del dueño: toda lista desplegable se puede buscar). */
const CON_BUSCADOR = 7;

/**
 * "Más ▾" (ADR 187): las acciones que no son la principal, en un menú. Se abre con clic o con Enter / flecha abajo;
 * las flechas recorren las opciones, Inicio/Fin van a la primera/última, Escape o tocar afuera lo cierran y el foco vuelve
 * al botón. Dos formas: `opciones` (un menú de acciones) o `children` (botones y enlaces ya armados, por ejemplo los
 * de un encabezado en el celular).
 */
export function MenuMas({
  opciones,
  children,
  texto = textos.oficina.mas,
  etiqueta = textos.oficina.masAcciones,
  className,
  alinear = 'derecha',
  disabled,
}: {
  opciones?: OpcionMenu[];
  children?: ReactNode;
  texto?: string;
  etiqueta?: string;
  className?: string;
  alinear?: 'izquierda' | 'derecha';
  disabled?: boolean;
}) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);
  const [buscado, setBuscado] = useState('');
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const esMenu = !!opciones;
  // Nunca sale de la pantalla: se abre del lado pedido y se corre lo justo (en el celular el botón puede estar al medio).
  const [izquierda, setIzquierda] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!abierto || !lista.current || !caja.current) return;
    const c = caja.current.getBoundingClientRect();
    const w = lista.current.offsetWidth;
    const ancho = document.documentElement.clientWidth;
    // Posición (respecto del botón) del lado pedido, corrida lo justo para no salir de la pantalla.
    const deseada = alinear === 'izquierda' ? 0 : c.width - w;
    setIzquierda(Math.max(8 - c.left, Math.min(deseada, ancho - 8 - w - c.left)));
  }, [abierto, alinear]);
  const visibles = (opciones ?? []).filter((o) => coincideTexto(o.texto, buscado));

  const cerrar = (foco = true) => {
    setAbierto(false);
    setBuscado('');
    if (foco) boton.current?.focus();
  };

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) cerrar(false);
    };
    const tecla = (e: globalThis.KeyboardEvent) => {
      // Si adentro hay una ventana abierta, Escape cierra primero esa.
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) cerrar();
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    // Al abrir, el foco va a la primera opción (o al buscador).
    lista.current?.querySelector<HTMLElement>('input, [role="menuitem"]:not([disabled]), a, button')?.focus();
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  const mover = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!esMenu) {
      if (e.key === 'Tab' && !e.shiftKey) {
        const focos = [...(lista.current?.querySelectorAll<HTMLElement>('a, button, input') ?? [])];
        if (focos.at(-1) === document.activeElement) cerrar(false);
      }
      return;
    }
    const items = [...(lista.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    const ir = (n: number) => {
      e.preventDefault();
      items[(n + items.length) % items.length]?.focus();
    };
    if (e.key === 'ArrowDown') ir(i + 1);
    else if (e.key === 'ArrowUp') ir(i <= 0 ? items.length - 1 : i - 1);
    else if (e.key === 'Home') ir(0);
    else if (e.key === 'End') ir(items.length - 1);
    else if (e.key === 'Tab') cerrar(false);
  };

  return (
    <div ref={caja} className={cx('relative', className)}>
      <button
        ref={boton}
        type="button"
        disabled={disabled}
        aria-haspopup={esMenu ? 'menu' : 'true'}
        aria-expanded={abierto}
        aria-controls={abierto ? id : undefined}
        aria-label={texto === etiqueta ? undefined : etiqueta}
        onClick={() => (abierto ? cerrar() : setAbierto(true))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !abierto) {
            e.preventDefault();
            setAbierto(true);
          }
        }}
        className={cx(clasesBoton({ variante: 'secundario' }), 'w-full')}
      >
        {texto}
        <ChevronDown aria-hidden="true" className={cx('size-4 shrink-0 transition-transform', abierto && 'rotate-180')} />
      </button>
      {abierto ? (
        <div
          ref={lista}
          id={id}
          data-flotante=""
          role={esMenu ? 'menu' : undefined}
          aria-label={etiqueta}
          onKeyDown={mover}
          style={izquierda === null ? undefined : { left: izquierda, right: 'auto' }}
          className={cx(
            'absolute top-full z-50 mt-1 flex w-64 max-w-[calc(100vw-2rem)] flex-col gap-1 rounded-md border border-borde bg-fondo p-2 text-texto shadow-lg',
            alinear === 'derecha' ? 'right-0' : 'left-0',
            !esMenu && '*:w-full [&_a]:w-full [&_a]:justify-start [&_button]:w-full [&_button]:justify-start',
          )}
        >
          {esMenu && (opciones?.length ?? 0) > CON_BUSCADOR ? (
            <label className="relative mb-1 flex items-center">
              <span className="sr-only">{textos.oficina.buscarEnMenu}</span>
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 size-4 text-texto-2" />
              <input
                type="search"
                value={buscado}
                onChange={(e) => setBuscado(e.target.value)}
                placeholder={textos.oficina.buscarEnMenu}
                className="h-11 w-full rounded border border-borde-campo bg-fondo pl-9 pr-3 sm:h-10"
              />
            </label>
          ) : null}
          {esMenu
            ? visibles.map((o) => (
                <button
                  key={o.id}
                  role="menuitem"
                  type={o.enviar ? 'submit' : 'button'}
                  name={o.enviar ? 'accion' : undefined}
                  value={o.enviar}
                  disabled={o.disabled}
                  tabIndex={-1}
                  onClick={() => {
                    o.alElegir?.();
                    // Si envía el formulario, el menú se cierra después (el botón tiene que seguir en la página).
                    if (o.enviar) setTimeout(() => cerrar(false), 0);
                    else cerrar(false);
                  }}
                  className={cx(
                    'flex min-h-11 w-full items-center gap-3 whitespace-nowrap rounded px-3 text-left hover:bg-superficie-2 focus-visible:bg-superficie-2 disabled:opacity-60 sm:min-h-10',
                    o.peligro && 'text-peligro hover:bg-peligro-suave',
                  )}
                >
                  {o.icono ? <span aria-hidden="true" className="inline-flex shrink-0">{o.icono}</span> : null}
                  {o.texto}
                </button>
              ))
            : children}
        </div>
      ) : null}
    </div>
  );
}
