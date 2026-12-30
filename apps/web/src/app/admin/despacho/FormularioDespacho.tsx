'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import { MODOS_DESPACHO } from '@gior/shared';
import { Alerta, Boton, Campo, Casilla, Entrada, Selector, textos } from '@gior/ui';
import type { ConfigDespachoGuardada } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarConfigDespacho, type EstadoDespacho } from './acciones';

const TEXTO_MODO = { manual: textos.estados.manual, automatico: textos.estados.automatico };

export function FormularioDespacho({ config }: { config: ConfigDespachoGuardada }) {
  const { estado, enviar, enviando } = useEnvio<EstadoDespacho>(guardarConfigDespacho, {});
  const e = estado.errores ?? {};
  const [modo, setModo] = useState(config.modo);
  const manual = modo === 'manual';
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={config.version ?? ''} />
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.modoDespacho} error={e.modo}>
          <Selector name="modo" value={modo} onChange={(ev) => setModo(ev.target.value as typeof modo)}>
            {MODOS_DESPACHO.map((m) => (
              <option key={m} value={m}>
                {TEXTO_MODO[m]}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.minutosRespuesta} ayuda={textos.ayudas.minutosRespuesta} error={e.minutosRespuesta}>
          <Entrada name="minutosRespuesta" type="number" inputMode="numeric" min={5} max={480} defaultValue={config.minutosRespuesta} className="w-32!" />
        </Campo>
      </div>
      <div className="flex flex-col gap-1">
        {manual ? (
          <>
            {/* En modo manual no se usa: se guarda como estaba y se ve apagado (informe de prueba del 15/12). */}
            {config.ticketsAOt ? <input type="hidden" name="ticketsAOt" value="si" /> : null}
            <Casilla etiqueta={textos.etiquetas.ticketsAOt} checked={false} disabled readOnly />
            <p className="text-sm text-texto-2">{textos.ayudas.soloAutomatico}</p>
          </>
        ) : (
          <>
            <Casilla name="ticketsAOt" value="si" etiqueta={textos.etiquetas.ticketsAOt} defaultChecked={config.ticketsAOt} />
            <p className="text-sm text-texto-2">{textos.ayudas.ticketsAOt}</p>
          </>
        )}
      </div>
      <div>
        <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
          {textos.botones.guardar}
        </Boton>
      </div>
    </form>
  );
}
