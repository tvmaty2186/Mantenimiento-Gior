import { useEffect, useRef, type RefObject } from 'react';

const TOPE = 120; // alto aproximado de la barra de arriba, que queda fija

const visible = (n: Element) => {
  const r = n.getBoundingClientRect();
  return r.height > 0 && r.top >= TOPE && r.bottom <= window.innerHeight;
};

/**
 * Después de guardar, lleva la pantalla hasta lo que hay que ver (ADR 158): el primer campo con error o, si no hay,
 * el cartel nuevo ("Guardado" o qué pasó). Si ya está a la vista, no se mueve.
 */
export function irAlMensaje(formulario: HTMLElement, antes: ReadonlySet<Element>) {
  if (!formulario.isConnected) return;
  const zona = formulario.closest('dialog, section, article') ?? formulario;
  const carteles = [...formulario.querySelectorAll('[data-cartel]'), ...zona.querySelectorAll('[data-cartel]')];
  const destino =
    formulario.querySelector('[data-error-campo]') ??
    carteles.find((c) => !antes.has(c)) ??
    carteles.find((c) => c.getAttribute('data-cartel') === 'peligro');
  if (!destino) return;
  // Del campo se muestra todo (nombre, valor y error), no solo la línea roja.
  const objetivo = destino.hasAttribute('data-error-campo') ? (destino.parentElement ?? destino) : destino;
  if (visible(objetivo)) return;
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  objetivo.scrollIntoView({ block: 'center', behavior: quieto ? 'auto' : 'smooth' });
}

const cartelesDe = (f: HTMLElement) => new Set((f.closest('dialog, section, article') ?? f).querySelectorAll('[data-cartel]'));

/** Para los formularios que no usan `useEnvio`: poner `ref` en el `<form>` y listo. */
export function useIrAlMensaje(estado: object, enviando: boolean): RefObject<HTMLFormElement | null> {
  const ref = useRef<HTMLFormElement>(null);
  const antes = useRef<ReadonlySet<Element>>(new Set());
  const visto = useRef(estado);
  useEffect(() => {
    if (!ref.current) return;
    if (enviando) {
      antes.current = cartelesDe(ref.current);
    } else if (visto.current !== estado) {
      visto.current = estado;
      irAlMensaje(ref.current, antes.current);
    }
  }, [estado, enviando]);
  return ref;
}
