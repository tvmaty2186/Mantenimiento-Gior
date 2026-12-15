'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LocateFixed } from 'lucide-react';
import { Alerta, Boton, Campo, Selector, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { pedirUbicacion, type EstadoSeguimiento } from './acciones';

/** Cada cuánto se refresca la pantalla mientras algún celular no respondió (como mucho 10 minutos). */
const REFRESCO_MS = 10_000;
const ESPERA_MAXIMA_MS = 10 * 60_000;

/** Ubicación en vivo (ADR 095): elige el técnico y le pide la ubicación al celular. */
export function PedirUbicacion({ tecnicos, esperando }: { tecnicos: Array<{ id: string; nombre: string }>; esperando: boolean }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSeguimiento>(pedirUbicacion, {});
  const router = useRouter();
  const e = estado.errores ?? {};

  // Mientras haya pedidos esperando respuesta, la pantalla se actualiza sola.
  useEffect(() => {
    if (!esperando) return;
    const inicio = Date.now();
    const reloj = window.setInterval(() => {
      if (Date.now() - inicio > ESPERA_MAXIMA_MS) window.clearInterval(reloj);
      else router.refresh();
    }, REFRESCO_MS);
    return () => window.clearInterval(reloj);
  }, [esperando, router]);

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4" aria-label={textos.titulos.ubicacionEnVivo}>
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.aviso ? <Alerta tono="alerta">{estado.aviso}</Alerta> : null}
      {estado.exito ? <Alerta tono="exito">{estado.exito}</Alerta> : null}
      <div className="flex flex-wrap items-end gap-4">
        <Campo etiqueta={textos.etiquetas.tecnicoAPedir} error={e.tecnicoId} className="w-full sm:w-72">
          <Selector name="tecnicoId" defaultValue="">
            <option value="">—</option>
            {tecnicos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Boton type="submit" icono={<LocateFixed className="size-5" />} cargando={enviando}>
          {textos.botones.pedirUbicacion}
        </Boton>
      </div>
    </form>
  );
}
