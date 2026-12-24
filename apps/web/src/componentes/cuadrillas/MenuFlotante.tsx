'use client';

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@gior/ui';

export interface ItemMenuFlotante {
  id: string;
  texto: string;
  icono?: ReactNode;
  /** Título chico arriba del ítem (empieza un grupo). */
  grupo?: string;
  peligro?: boolean;
  alElegir: () => void;
}

export interface PuntoMenu {
  x: number;
  y: number;
}

/** Menú que se abre donde se hizo clic derecho o al lado de los tres puntos. Flechas, Escape y clic afuera, como siempre. */
export function MenuFlotante({ titulo, punto, items, alCerrar }: { titulo: string; punto: PuntoMenu; items: ItemMenuFlotante[]; alCerrar: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [lugar, setLugar] = useState<{ left: number; top: number } | null>(null);
  const cerrar = useRef(alCerrar);
  useEffect(() => {
    cerrar.current = alCerrar;
  }, [alCerrar]);

  // Siempre entero dentro de la pantalla.
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const { width, height } = m.getBoundingClientRect();
    setLugar({
      left: Math.max(8, Math.min(punto.x, window.innerWidth - width - 8)),
      top: Math.max(8, Math.min(punto.y, window.innerHeight - height - 8)),
    });
  }, [punto.x, punto.y]);

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    const afuera = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) cerrar.current();
    };
    // El aviso de un movimiento que ya había terminado al abrirlo llega después: ese no lo cierra.
    const alAbrir = { x: window.scrollX, y: window.scrollY };
    const seMovio = (e: Event) => {
      if (e.target === document && window.scrollX === alAbrir.x && window.scrollY === alAbrir.y) return;
      afuera(e);
    };
    document.addEventListener('pointerdown', afuera, true);
    window.addEventListener('resize', afuera);
    window.addEventListener('scroll', seMovio, true);
    return () => {
      document.removeEventListener('pointerdown', afuera, true);
      window.removeEventListener('resize', afuera);
      window.removeEventListener('scroll', seMovio, true);
      antes?.focus({ preventScroll: true });
    };
  }, []);

  const teclas = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      alCerrar();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const botones = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = botones.indexOf(document.activeElement as HTMLElement);
    botones[(i + (e.key === 'ArrowDown' ? 1 : -1) + botones.length) % botones.length]?.focus();
  };

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={titulo}
      onKeyDown={teclas}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-50 max-h-[calc(100dvh-1rem)] w-[min(22rem,calc(100vw-1rem))] overflow-y-auto rounded-lg border border-borde bg-fondo py-2 text-texto shadow-xl"
      style={lugar ?? { left: 0, top: 0, opacity: 0 }}
    >
      <p className="border-b border-borde px-4 pb-2 font-semibold [overflow-wrap:anywhere]">{titulo}</p>
      {items.map((i) => (
        <div key={i.id} role="none">
          {i.grupo ? <p className="px-4 pb-1 pt-3 text-sm font-semibold text-texto-2">{i.grupo}</p> : null}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              alCerrar();
              i.alElegir();
            }}
            className={cx(
              'flex min-h-11 w-full items-center gap-3 px-4 py-2 text-left hover:bg-marca-suave focus-visible:bg-marca-suave',
              i.peligro && 'text-peligro',
            )}
          >
            {i.icono ? <span aria-hidden="true" className="inline-flex size-5 shrink-0 items-center justify-center">{i.icono}</span> : null}
            <span className="min-w-0 [overflow-wrap:anywhere]">{i.texto}</span>
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}
