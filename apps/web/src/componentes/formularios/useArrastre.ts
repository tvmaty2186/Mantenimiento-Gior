'use client';

import { useEffect, useRef, useState, type PointerEvent as PunteroReact } from 'react';

export interface Destino {
  id: string;
  antes: boolean;
}

/**
 * Arrastrar para ordenar, con mouse o con el dedo (ADR 175). Mientras se arrastra no se mueve nada: una línea muestra dónde
 * va a quedar y se ordena al soltar. `atributo`: el data-… de cada elemento que se puede ordenar.
 */
export function useArrastre(atributo: string, alSoltar: (id: string, destino: Destino) => void) {
  const [arrastrado, setArrastrado] = useState<string | null>(null);
  const [destino, setDestino] = useState<Destino | null>(null);
  const soltar = useRef(alSoltar);
  useEffect(() => {
    soltar.current = alSoltar;
  });
  const limpiar = useRef<(() => void) | null>(null);
  useEffect(() => () => limpiar.current?.(), []);

  const empezar = (id: string) => (e: PunteroReact<HTMLElement>) => {
    if (e.button !== 0) return;
    const mango = e.currentTarget;
    const lista = mango.closest('[data-lista-arrastre]') ?? document.body;
    let ultimo: Destino | null = null;
    let y = e.clientY;
    const inicio = e.clientY;
    let activo = false;

    const calcular = () => {
      const candidatos = [...lista.querySelectorAll<HTMLElement>(`[${atributo}]`)];
      let mejor: Destino | null = null;
      for (const el of candidatos) {
        const r = el.getBoundingClientRect();
        const suyo = el.getAttribute(atributo)!;
        if (y < r.top + r.height / 2) {
          mejor = { id: suyo, antes: true };
          break;
        }
        mejor = { id: suyo, antes: false };
      }
      ultimo = mejor && mejor.id !== id ? mejor : null;
      setDestino(ultimo);
    };
    const mover = (ev: PointerEvent) => {
      y = ev.clientY;
      if (!activo && Math.abs(y - inicio) < 5) return;
      if (!activo) {
        activo = true;
        setArrastrado(id);
      }
      calcular();
    };
    // Cerca del borde de la pantalla, la página acompaña.
    const paso = window.setInterval(() => {
      if (!activo) return;
      const d = y < 140 ? -14 : y > window.innerHeight - 100 ? 14 : 0;
      if (d) {
        window.scrollBy(0, d);
        calcular();
      }
    }, 16);
    const terminar = (aplicar: boolean) => {
      limpiar.current?.();
      if (aplicar && activo && ultimo) soltar.current(id, ultimo);
    };
    const arriba = () => terminar(true);
    const cancelar = () => terminar(false);
    const tecla = (ev: KeyboardEvent) => ev.key === 'Escape' && terminar(false);
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', arriba);
    window.addEventListener('pointercancel', cancelar);
    window.addEventListener('keydown', tecla);
    limpiar.current = () => {
      window.clearInterval(paso);
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', arriba);
      window.removeEventListener('pointercancel', cancelar);
      window.removeEventListener('keydown', tecla);
      limpiar.current = null;
      setArrastrado(null);
      setDestino(null);
    };
  };

  return { arrastrado, destino, empezar };
}
