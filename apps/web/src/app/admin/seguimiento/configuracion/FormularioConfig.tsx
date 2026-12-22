'use client';

import { Save } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, textos } from '@gior/ui';
import type { ConfigSeguimientoGuardada } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarConfigSeguimiento, type EstadoSeguimiento } from '../acciones';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export function FormularioConfig({ config }: { config: ConfigSeguimientoGuardada }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSeguimiento>(guardarConfigSeguimiento, {});
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={config.version ?? ''} />
      <Casilla name="activo" value="si" etiqueta={textos.etiquetas.seguirTecnicos} defaultChecked={config.activo} />
      <Alerta tono="info">{textos.ayudas.horarioSinTurnos}</Alerta>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-base font-semibold">{textos.etiquetas.dias}</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {DIAS.map((d, i) => (
            <Casilla key={d} name="dias" value={String(i + 1)} etiqueta={d} defaultChecked={config.dias.includes(i + 1)} />
          ))}
        </div>
        {e.dias ? <p className="text-sm font-semibold text-peligro">{e.dias}</p> : null}
      </fieldset>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        <Campo etiqueta={textos.etiquetas.desde} error={e.horaDesde}>
          <Entrada name="horaDesde" type="time" defaultValue={config.horaDesde} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.hasta} error={e.horaHasta}>
          <Entrada name="horaHasta" type="time" defaultValue={config.horaHasta} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.intervaloSeg} ayuda={textos.ayudas.intervaloSeg} error={e.intervaloSeg}>
          <Entrada name="intervaloSeg" type="number" inputMode="numeric" min={30} max={120} defaultValue={config.intervaloSeg} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.distanciaM} error={e.distanciaM}>
          <Entrada name="distanciaM" type="number" inputMode="numeric" min={10} max={1000} defaultValue={config.distanciaM} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.distanciaMinimaM} ayuda={textos.ayudas.distanciaMinimaM} error={e.distanciaMinimaM}>
          <Entrada name="distanciaMinimaM" type="number" inputMode="numeric" min={10} max={500} defaultValue={config.distanciaMinimaM} />
        </Campo>
      </div>
      <div>
        <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
          {textos.botones.guardar}
        </Boton>
      </div>
    </form>
  );
}
