'use client';

import { useState } from 'react';
import { ArrowRightLeft, Hammer, MessageSquare } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Selector, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { TIPO_ENTREGA_HERRAMIENTA } from '@/componentes/estados';
import { comentarSolicitud, derivarSolicitud, entregarHerramientaSolicitud, type EstadoSolicitudForm } from './acciones';

/** Dejar algo escrito en el pedido: lo ve quien lo pidió y queda en el historial. */
export function ComentarSolicitud({ id, version }: { id: string; version: number }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(comentarSolicitud.bind(null, id), {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={version} />
      <Campo etiqueta={textos.etiquetas.comentario} ayuda={textos.ayudas.accionesSolicitud} error={estado.errores?.comentario}>
        <AreaTexto name="comentario" maxLength={500} />
      </Campo>
      <div>
        <Boton type="submit" variante="secundario" icono={<MessageSquare className="size-5" />} cargando={enviando}>
          {textos.botones.comentar}
        </Boton>
      </div>
    </form>
  );
}

/** Pasar la solicitud a otra área (ADR 096): el estado sigue a lo que hace el área. */
export function DerivarSolicitud({ id, version, areas }: { id: string; version: number; areas: Array<{ id: string; nombre: string }> }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(derivarSolicitud.bind(null, id), {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={version} />
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.areaDestino} error={estado.errores?.areaId}>
          <Selector name="areaId" defaultValue={areas.length === 1 ? areas[0]!.id : ''}>
            <option value="">—</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.comentario} opcional>
          <Entrada name="comentarioArea" maxLength={500} />
        </Campo>
      </div>
      <div>
        <Boton type="submit" variante="secundario" icono={<ArrowRightLeft className="size-5" />} cargando={enviando}>
          {textos.botones.pasarAOtraArea}
        </Boton>
      </div>
    </form>
  );
}

type HerramientaDisponible = { id: string; nombre: string; modalidad: 'asignacion' | 'prestamo' | 'ambas'; plazoDias: number };

/** Fecha y hora local para un datetime-local, a N días. */
function enDias(dias: number) {
  const d = new Date(Date.now() + dias * 86_400_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Entregar una herramienta disponible desde la solicitud (ADR 097): el técnico la firma en su app (ADR 159). */
export function EntregarHerramientaSolicitud({
  id,
  version,
  herramientas,
}: {
  id: string;
  version: number;
  herramientas: HerramientaDisponible[];
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(entregarHerramientaSolicitud.bind(null, id), {});
  const e = estado.errores ?? {};
  const [herrId, setHerrId] = useState('');
  const herr = herramientas.find((h) => h.id === herrId);
  const opciones = (['prestamo', 'asignacion'] as const).filter((m) => !herr || herr.modalidad === 'ambas' || herr.modalidad === m);
  const [tipo, setTipo] = useState<'prestamo' | 'asignacion'>('prestamo');
  const tipoValido = opciones.includes(tipo) ? tipo : opciones[0];
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={version} />
      <p className="text-texto-2">{textos.ayudas.herramientaDesdeSolicitud}</p>
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.herramienta} error={e.herramientaId}>
          <Selector name="herramientaId" value={herrId} onChange={(ev) => setHerrId(ev.target.value)}>
            <option value="">{textos.etiquetas.elegir}</option>
            {herramientas.map((h) => (
              <option key={h.id} value={h.id}>
                {h.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.tipoEntregaHerr} error={e.modalidad}>
          <Selector name="modalidad" value={tipoValido} onChange={(ev) => setTipo(ev.target.value as 'prestamo' | 'asignacion')}>
            {opciones.map((m) => (
              <option key={m} value={m}>
                {TIPO_ENTREGA_HERRAMIENTA[m]}
              </option>
            ))}
          </Selector>
        </Campo>
        {tipoValido === 'prestamo' ? (
          <Campo etiqueta={textos.etiquetas.devolverAntes} error={e.vence}>
            <Entrada name="vence" type="datetime-local" defaultValue={enDias(herr?.plazoDias ?? 7)} key={herrId} />
          </Campo>
        ) : null}
      </div>
      <div>
        <Boton type="submit" icono={<Hammer className="size-5" />} cargando={enviando}>
          {textos.botones.entregarHerramienta}
        </Boton>
      </div>
    </form>
  );
}
