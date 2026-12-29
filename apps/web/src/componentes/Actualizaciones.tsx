'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { Boton, textos } from '@gior/ui';
import { VERSION_CARGADA } from '@/lib/reportar-cliente';
import { EVENTO_VERSION_VIEJA } from '@/lib/versionVieja';

const CADA_MS = 5 * 60_000;

async function versionPublicada(): Promise<string | null> {
  try {
    const r = await fetch('/api/version', { cache: 'no-store' });
    if (!r.ok) return null;
    const d = (await r.json()) as { version?: unknown };
    return typeof d.version === 'string' ? d.version : null;
  } catch {
    return null;
  }
}

/**
 * Actualizaciones automáticas del panel (ADR 064): cada 5 minutos y al volver a la pestaña mira si hay
 * una versión nueva. Si la pestaña no se está usando, recarga sola; si se está usando, avisa con un botón.
 * Con algo escrito en la pantalla nunca recarga sola: se perdería (ADR 168).
 * Al pie: la versión y el botón "Buscar actualizaciones".
 */
export function Actualizaciones() {
  const [hayNueva, setHayNueva] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const nueva = useRef(false);
  const escribio = useRef(false);
  const ruta = usePathname();
  useEffect(() => {
    escribio.current = false;
  }, [ruta]);

  const revisar = useCallback(async (manual: boolean) => {
    const v = await versionPublicada();
    if (v && v !== VERSION_CARGADA) {
      nueva.current = true;
      setHayNueva(true);
      if (document.visibilityState === 'hidden' && !escribio.current) window.location.reload();
      return;
    }
    if (manual) setMensaje(v ? textos.mensajes.ultimaVersion : textos.mensajes.sinConexion);
  }, []);

  useEffect(() => {
    const intervalo = window.setInterval(() => void revisar(false), CADA_MS);
    const alCambiarVisibilidad = () => {
      // Si ya se sabe que hay versión nueva y la persona se fue de la pestaña, se recarga sola.
      if (document.visibilityState === 'hidden' && nueva.current && !escribio.current) window.location.reload();
      if (document.visibilityState === 'visible') void revisar(false);
    };
    const alEscribir = () => {
      escribio.current = true;
    };
    const alQuedarVieja = () => {
      nueva.current = true;
      setHayNueva(true);
    };
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    document.addEventListener('input', alEscribir);
    window.addEventListener(EVENTO_VERSION_VIEJA, alQuedarVieja);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      document.removeEventListener('input', alEscribir);
      window.removeEventListener(EVENTO_VERSION_VIEJA, alQuedarVieja);
    };
  }, [revisar]);

  async function buscar() {
    setBuscando(true);
    setMensaje(null);
    await revisar(true);
    setBuscando(false);
  }

  return (
    <>
      {hayNueva ? (
        <div role="status" className="sticky bottom-0 z-40 flex flex-wrap items-center justify-center gap-3 border-t border-info bg-info-suave px-4 py-3 text-base print:hidden">
          <p>{textos.mensajes.hayVersionNueva}</p>
          <Boton type="button" icono={<RefreshCw className="size-5" />} onClick={() => window.location.reload()}>
            {textos.botones.actualizarAhora}
          </Boton>
        </div>
      ) : null}
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-borde px-4 py-3 text-sm text-texto-2 sm:px-6 lg:px-8 print:hidden">
        <p>
          {textos.etiquetas.versionSistema}: <span className="numeros">{VERSION_CARGADA}</span>
        </p>
        <Boton type="button" variante="terciario" tamano="compacto" cargando={buscando} icono={<RefreshCw className="size-4" />} onClick={() => void buscar()}>
          {textos.botones.buscarActualizaciones}
        </Boton>
        {mensaje ? (
          <p role="status" aria-live="polite">
            {mensaje}
          </p>
        ) : null}
      </footer>
    </>
  );
}
