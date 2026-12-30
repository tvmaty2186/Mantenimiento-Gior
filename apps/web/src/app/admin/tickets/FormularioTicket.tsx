'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save, Send } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Desplegable, Entrada, Selector, Ventana, textos } from '@gior/ui';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import { PRIORIDADES_ORDEN, type Ticket } from '@/lib/datos/tipos';
import { TIPOS_ATENCION } from '@gior/shared';
import { ATENCION, PRIORIDAD_ORDEN } from '@/componentes/estados';
import { guardarBorrador, tomarBorrador, valoresFormulario } from '@/componentes/borrador';
import { NuevaEspecialidad } from '@/componentes/NuevaEspecialidad';
import { useEnvio } from '@/componentes/useEnvio';
import { rutaCrear } from '@/lib/volver';
import { clasificarTicket, crearTicket, type EstadoTicketForm } from './acciones';

type Opcion = { id: string; nombre: string };

/** Lo cargado en "Nuevo ticket" mientras se crea un equipo en otra pantalla (ADR 058). */
interface BorradorTicket {
  campos: Record<string, string | string[]>;
  localId: string;
  areaId: string;
}
const CLAVE_BORRADOR = 'ticket-nuevo';
const VOLVER = '/admin/tickets/nuevo?borrador=1';

/**
 * Alta de un ticket (local) o clasificación (administración). Listas con el desplegable de ADR 058:
 * el equipo es uno del local elegido (filtro estricto) y desde la lista se crea lo que falta.
 */
export function FormularioTicket({
  ticket,
  locales = [],
  equipos = [],
  areas,
  localInicial = '',
  equipoInicial = '',
  restaurar = false,
  puedeCrearEquipo = false,
  puedeCrearEspecialidad = false,
}: {
  ticket?: Ticket;
  locales?: Opcion[];
  equipos?: Array<Opcion & { localId: string }>;
  areas: Opcion[];
  localInicial?: string;
  equipoInicial?: string;
  /** Vuelve de crear un equipo: recupera lo que se había cargado. */
  restaurar?: boolean;
  puedeCrearEquipo?: boolean;
  puedeCrearEspecialidad?: boolean;
}) {
  const nuevo = !ticket;
  const { estado, enviar, enviando } = useEnvio<EstadoTicketForm>(nuevo ? crearTicket : clasificarTicket, {});
  const router = useRouter();
  const formulario = useRef<HTMLFormElement>(null);
  const [localId, setLocalId] = useState(localInicial || (locales.length === 1 ? locales[0]!.id : ''));
  const [equipoId, setEquipoId] = useState(equipoInicial);
  const [areaId, setAreaId] = useState(ticket?.areaId ?? '');
  const [opcionesAreas, setOpcionesAreas] = useState(areas);
  const [campos, setCampos] = useState<Record<string, string | string[]> | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const [creandoArea, setCreandoArea] = useState(false);
  const [nombreArea, setNombreArea] = useState('');
  const e = estado.errores ?? {};
  const equiposLocal = equipos.filter((x) => x.localId === localId);

  // Al volver de crear un equipo: lo cargado antes, más el equipo nuevo ya elegido.
  useEffect(() => {
    if (!restaurar) return;
    const b = tomarBorrador<BorradorTicket>(CLAVE_BORRADOR);
    if (!b) return;
    setLocalId(localInicial || b.localId);
    setAreaId(b.areaId);
    setCampos(b.campos);
    setVuelta((v) => v + 1);
    // Solo al llegar a la pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const valor = (nombre: string, delTicket: string) => {
    const v = campos?.[nombre];
    return typeof v === 'string' ? v : delTicket;
  };

  const crearEquipo = () => {
    if (formulario.current) {
      guardarBorrador(CLAVE_BORRADOR, { campos: valoresFormulario(formulario.current), localId, areaId } satisfies BorradorTicket);
    }
    router.push(rutaCrear('/admin/equipos/nuevo', VOLVER, { local: localId }));
  };

  return (
    <>
    <form ref={formulario} key={vuelta} onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.ticketActualizado}</Alerta> : null}
      {ticket ? (
        <>
          <input type="hidden" name="id" value={ticket.id} />
          <input type="hidden" name="version" value={ticket.version} />
        </>
      ) : null}
      <div className={nuevo ? 'grid gap-5 md:grid-cols-2' : 'grid gap-5'}>
        {nuevo ? (
          <>
            <Campo etiqueta={textos.etiquetas.local} error={e.localId}>
              <DesplegableConAlta alta="local"
                name="localId"
                opciones={locales}
                valor={localId ? [localId] : []}
                alCambiar={(ids) => {
                  const nuevo = ids[0] ?? '';
                  // El equipo es del local: si cambia el local, se elige de nuevo.
                  if (nuevo !== localId) setEquipoId('');
                  setLocalId(nuevo);
                }}
              />
            </Campo>
            <Campo etiqueta={textos.etiquetas.equipo} opcional ayuda={textos.ayudas.equipoTicket} error={e.equipoId}>
              {/* Filtro estricto (ADR 058): solo los equipos del local elegido. */}
              <Desplegable
                name="equipoId"
                opcional
                disabled={!localId}
                opciones={equiposLocal}
                valor={equipoId ? [equipoId] : []}
                alCambiar={(ids) => setEquipoId(ids[0] ?? '')}
                crear={puedeCrearEquipo && localId ? { texto: textos.botones.nuevoEquipo, alTocar: crearEquipo } : undefined}
              />
            </Campo>
          </>
        ) : null}
        {nuevo ? (
          <>
        <Campo etiqueta={textos.etiquetas.quePasa} error={e.titulo} className="md:col-span-2">
          <Entrada name="titulo" maxLength={120} defaultValue={valor('titulo', '')} placeholder="Por ejemplo: pierde agua la bacha" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.descripcion} opcional error={e.descripcion} className="md:col-span-2">
          <AreaTexto name="descripcion" maxLength={4000} defaultValue={valor('descripcion', '')} />
        </Campo>
          </>
        ) : null}
        <Campo
          etiqueta={nuevo ? textos.etiquetas.especialidadNecesaria : textos.etiquetas.especialidad}
          opcional
          ayuda={nuevo ? textos.ayudas.especialidadTicket : undefined}
          error={e.areaId}
        >
          <Desplegable
            name="areaId"
            opcional
            opciones={opcionesAreas}
            valor={areaId ? [areaId] : []}
            alCambiar={(ids) => setAreaId(ids[0] ?? '')}
            crear={puedeCrearEspecialidad ? { texto: textos.botones.nuevaEspecialidad, alTocar: (buscado) => {
                        setNombreArea(buscado);
                        setCreandoArea(true);
                      } } : undefined}
          />
        </Campo>
        <Campo etiqueta={textos.etiquetas.atencion} error={e.atencion} ayuda={textos.ayudas.atencion}>
          <Selector name="atencion" defaultValue={valor('atencion', ticket?.atencion ?? 'programada')}>
            {TIPOS_ATENCION.map((a) => (
              <option key={a} value={a}>
                {ATENCION[a].texto}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.urgencia} error={e.urgencia}>
          <Selector name="urgencia" defaultValue={valor('urgencia', ticket?.urgencia ?? 'media')}>
            {PRIORIDADES_ORDEN.map((p) => (
              <option key={p} value={p}>
                {PRIORIDAD_ORDEN[p].texto}
              </option>
            ))}
          </Selector>
        </Campo>
      </div>
      {nuevo ? null : (
        // Al clasificar, el texto del local queda a la vista arriba; corregirlo es la excepción (ADR 183).
        <details className="group rounded border border-borde" open={!!(e.titulo || e.descripcion)}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center px-3 font-semibold text-marca [&::-webkit-details-marker]:hidden">
            {textos.etiquetas.corregirTexto}
          </summary>
          <div className="flex flex-col gap-5 border-t border-borde p-3">
        <Campo etiqueta={textos.etiquetas.quePasa} error={e.titulo}>
          <Entrada name="titulo" maxLength={120} defaultValue={valor('titulo', ticket?.titulo ?? '')} placeholder="Por ejemplo: pierde agua la bacha" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.descripcion} opcional error={e.descripcion}>
          <AreaTexto name="descripcion" maxLength={4000} defaultValue={valor('descripcion', ticket?.descripcion ?? '')} />
        </Campo>
          </div>
        </details>
      )}
      <div>
        <Boton type="submit" variante={nuevo ? 'principal' : 'secundario'} icono={nuevo ? <Send className="size-5" /> : <Save className="size-5" />} cargando={enviando}>
          {nuevo ? textos.botones.enviarTicket : textos.botones.guardarCambios}
        </Boton>
      </div>
    </form>
    {puedeCrearEspecialidad ? (
      <Ventana abierta={creandoArea} titulo={textos.botones.nuevaEspecialidad} alCerrar={() => setCreandoArea(false)}>
        <NuevaEspecialidad
            key={nombreArea}
            nombreInicial={nombreArea}
          alCancelar={() => setCreandoArea(false)}
          alCrear={(area) => {
            setOpcionesAreas((lista) => [...lista, area].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
            setAreaId(area.id);
            setCreandoArea(false);
          }}
        />
      </Ventana>
    ) : null}
    </>
  );
}
