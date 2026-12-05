'use client';

import { MapPin } from 'lucide-react';
import { Alerta, Boton, Campo, Selector, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { simularLlegada, type EstadoSeguimiento } from './acciones';

export function FormularioSimular({
  tecnicos,
  lugares,
}: {
  tecnicos: Array<{ id: string; nombre: string }>;
  lugares: Array<{ id: string; nombre: string; lat: number; lng: number }>;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoSeguimiento>(simularLlegada, {});
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.exito ? <Alerta tono="exito">{estado.exito}</Alerta> : null}
      <p className="text-texto-2">{textos.ayudas.simular}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.tecnico} error={e.tecnicoId}>
          <Selector name="tecnicoId" defaultValue="">
            <option value="">—</option>
            {tecnicos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.lugar} error={e.lugar}>
          <Selector name="lugar" defaultValue="">
            <option value="">—</option>
            {lugares.map((l) => (
              <option key={l.id} value={`${l.lat},${l.lng}`}>
                {l.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
      </div>
      <div>
        <Boton type="submit" variante="secundario" icono={<MapPin className="size-5" />} cargando={enviando}>
          {textos.botones.simularLlegada}
        </Boton>
      </div>
    </form>
  );
}
