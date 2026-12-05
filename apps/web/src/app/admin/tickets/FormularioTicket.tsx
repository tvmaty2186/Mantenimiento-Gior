'use client';

import { useState } from 'react';
import { Save, Send } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Selector, textos } from '@gior/ui';
import { PRIORIDADES_ORDEN, type Ticket } from '@/lib/datos/tipos';
import { TIPOS_ATENCION } from '@gior/shared';
import { ATENCION, PRIORIDAD_ORDEN } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { clasificarTicket, crearTicket, type EstadoTicketForm } from './acciones';

type Opcion = { id: string; nombre: string };

/** Alta de un ticket (local) o clasificación (administración). */
export function FormularioTicket({
  ticket,
  locales = [],
  equipos = [],
  areas,
  localInicial = '',
  equipoInicial = '',
}: {
  ticket?: Ticket;
  locales?: Opcion[];
  equipos?: Array<Opcion & { localId: string }>;
  areas: Opcion[];
  localInicial?: string;
  equipoInicial?: string;
}) {
  const nuevo = !ticket;
  const { estado, enviar, enviando } = useEnvio<EstadoTicketForm>(nuevo ? crearTicket : clasificarTicket, {});
  const [localId, setLocalId] = useState(localInicial || (locales.length === 1 ? locales[0]!.id : ''));
  const e = estado.errores ?? {};
  const equiposLocal = equipos.filter((x) => x.localId === localId);
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.ticketActualizado}</Alerta> : null}
      {ticket ? (
        <>
          <input type="hidden" name="id" value={ticket.id} />
          <input type="hidden" name="version" value={ticket.version} />
        </>
      ) : null}
      <div className="grid gap-5 md:grid-cols-2">
        {nuevo ? (
          <>
            <Campo etiqueta={textos.etiquetas.local} error={e.localId}>
              <Selector name="localId" value={localId} onChange={(ev) => setLocalId(ev.target.value)}>
                <option value="">—</option>
                {locales.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nombre}
                  </option>
                ))}
              </Selector>
            </Campo>
            <Campo etiqueta={textos.etiquetas.equipo} opcional ayuda={textos.ayudas.equipoTicket} error={e.equipoId}>
              <Selector name="equipoId" defaultValue={equipoInicial} key={localId} disabled={!localId}>
                <option value="">—</option>
                {equiposLocal.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nombre}
                  </option>
                ))}
              </Selector>
            </Campo>
          </>
        ) : null}
        <Campo etiqueta={textos.etiquetas.quePasa} error={e.titulo} className="md:col-span-2">
          <Entrada name="titulo" maxLength={120} defaultValue={ticket?.titulo ?? ''} placeholder="Por ejemplo: pierde agua la bacha" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.descripcion} opcional error={e.descripcion} className="md:col-span-2">
          <AreaTexto name="descripcion" maxLength={4000} defaultValue={ticket?.descripcion ?? ''} />
        </Campo>
        <Campo
          etiqueta={nuevo ? textos.etiquetas.especialidadNecesaria : textos.etiquetas.especialidad}
          opcional
          ayuda={nuevo ? textos.ayudas.especialidadTicket : undefined}
          error={e.areaId}
        >
          <Selector name="areaId" defaultValue={ticket?.areaId ?? ''}>
            <option value="">—</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.atencion} error={e.atencion} ayuda={textos.ayudas.atencion}>
          <Selector name="atencion" defaultValue={ticket?.atencion ?? 'programada'}>
            {TIPOS_ATENCION.map((a) => (
              <option key={a} value={a}>
                {ATENCION[a].texto}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.urgencia} error={e.urgencia}>
          <Selector name="urgencia" defaultValue={ticket?.urgencia ?? 'media'}>
            {PRIORIDADES_ORDEN.map((p) => (
              <option key={p} value={p}>
                {PRIORIDAD_ORDEN[p].texto}
              </option>
            ))}
          </Selector>
        </Campo>
      </div>
      <div>
        <Boton type="submit" icono={nuevo ? <Send className="size-5" /> : <Save className="size-5" />} cargando={enviando}>
          {nuevo ? textos.botones.enviarTicket : textos.botones.guardarCambios}
        </Boton>
      </div>
    </form>
  );
}
