'use client';

import { useState } from 'react';
import { Ban, CheckCheck, ClipboardPlus, Combine, Eye, RotateCcw } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Desplegable, Entrada, GrupoBotones, Selector, textos } from '@gior/ui';
import type { EstadoTicket } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { cambiarEstadoTicket, convertirEnOt, type EstadoTicketForm } from './acciones';

type Paso = null | 'rechazado' | 'unido' | 'reabrir' | 'ot';

type OpcionFormulario = { id: string; nombre: string; sugerida?: boolean };
type OpcionTecnico = { id: string; nombre: string; sugerida?: boolean; motivos?: string[] };

/**
 * Acciones según el estado y los permisos:
 * administración revisa, crea la OT, rechaza o une; el local cierra o reabre un ticket resuelto.
 */
export function AccionesTicket({
  ticket,
  gestiona,
  puedeCrearOt,
  puedeCerrar,
  otros,
  tecnicos,
  formularios = [],
  preelegir = false,
  delLocal = [],
  otsDelLocal = [],
  portal = false,
}: {
  ticket: { id: string; version: number; estado: EstadoTicket };
  gestiona: boolean;
  puedeCrearOt: boolean;
  puedeCerrar: boolean;
  otros: Array<{ id: string; texto: string }>;
  /** Técnicos para asignar al crear la OT (sin permiso para asignar: no se muestra). */
  tecnicos?: OpcionTecnico[];
  /** Formularios publicados: la OT nueva lleva al menos uno (ADR 158). */
  formularios?: OpcionFormulario[];
  /** Con equipo, el formulario sugerido para su tipo ya viene elegido (ADR 183). Sin equipo no se adivina. */
  preelegir?: boolean;
  /** Otros tickets abiertos del mismo local, para juntarlos en la misma OT (ADR 118). */
  delLocal?: Array<{ id: string; nombre: string }>;
  /** OTs del local que todavía no empezaron, para sumarle el ticket. */
  otsDelLocal?: Array<{ id: string; nombre: string }>;
  /** En el portal del encargado (ADR 134): después de cerrar o reabrir vuelve al pedido del portal. */
  portal?: boolean;
}) {
  const estado = useEnvio<EstadoTicketForm>(cambiarEstadoTicket, {});
  const ot = useEnvio<EstadoTicketForm>(convertirEnOt, {});
  const [paso, setPaso] = useState<Paso>(null);
  const [elegidos, setElegidos] = useState<string[]>([]);
  // El formulario sugerido ya viene elegido (ADR 183): antes el campo invitaba a dejarlo vacío y era obligatorio.
  const [conFormularios, setConFormularios] = useState<string[]>(() => (preelegir ? formularios.filter((f) => f.sugerida).slice(0, 1).map((f) => f.id) : []));
  const [sumar, setSumar] = useState<string[]>([]);
  const [destino, setDestino] = useState<string[]>([]);
  const aExistente = destino.length > 0;
  const abierto = ticket.estado === 'abierto' || ticket.estado === 'en_revision';
  const e = estado.estado.errores ?? {};
  const mensaje = estado.estado.mensaje ?? ot.estado.mensaje;

  const ocultos = (
    <>
      <input type="hidden" name="id" value={ticket.id} />
      <input type="hidden" name="version" value={ticket.version} />
      {portal ? <input type="hidden" name="portal" value="1" /> : null}
    </>
  );

  // Crear OT: formulario corto con técnico y fecha (pedido de la prueba: antes salía sin asignar ni fecha).
  if (paso === 'ot') {
    const eo = ot.estado.errores ?? {};
    return (
      <form onSubmit={ot.enviar} noValidate className="flex flex-col gap-4">
        {ot.estado.mensaje ? <Alerta tono="peligro">{ot.estado.mensaje}</Alerta> : null}
        {ocultos}
        {aExistente ? null : (
          <Campo
            etiqueta={textos.titulos.formulariosOrden}
            error={eo.formularios}
            ayuda={formularios.length === 0 ? textos.mensajes.sinFormulariosPublicados : undefined}
            className="max-w-xl"
          >
            <Desplegable name="formularios" multiple disabled={formularios.length === 0} opciones={formularios} valor={conFormularios} alCambiar={setConFormularios} />
          </Campo>
        )}
        {delLocal.length > 0 ? (
          <Campo etiqueta={textos.etiquetas.sumarTickets} opcional ayuda={textos.ayudas.sumarTickets} className="max-w-xl">
            <Desplegable name="tickets" multiple opciones={delLocal} valor={sumar} alCambiar={setSumar} />
          </Campo>
        ) : null}
        {otsDelLocal.length > 0 ? (
          <Campo etiqueta={textos.etiquetas.otDestino} opcional ayuda={textos.ayudas.otDestino} className="max-w-xl">
            <Desplegable name="ot" opcional textoVacio={textos.etiquetas.otNueva} opciones={otsDelLocal} valor={destino} alCambiar={setDestino} />
          </Campo>
        ) : null}
        {!aExistente && sumar.length > 0 ? (
          <Campo etiqueta={textos.etiquetas.tituloOt} opcional ayuda={textos.ayudas.tituloOt} className="max-w-xl">
            <Entrada name="titulo" maxLength={120} />
          </Campo>
        ) : null}
        {aExistente ? null : <p className="text-texto-2">{textos.ayudas.otDesdeTicket}</p>}
        {aExistente ? null : tecnicos ? (
          <Campo etiqueta={textos.etiquetas.tecnicos} opcional ayuda={textos.ayudas.tecnicosAlCrear} className="max-w-xl">
            <Desplegable name="tecnicos" multiple sinTodos opciones={tecnicos} valor={elegidos} alCambiar={setElegidos} />
          </Campo>
        ) : null}
        {aExistente ? null : (
          <Campo etiqueta={textos.etiquetas.programadaPara} opcional error={eo.programadaPara} className="max-w-xl">
            <Entrada name="programadaPara" type="datetime-local" />
          </Campo>
        )}
        <GrupoBotones alinear="inicio">
          <Boton type="submit" icono={<ClipboardPlus className="size-5" />} cargando={ot.enviando}>
            {aExistente ? textos.botones.sumarAOt : textos.botones.crearOt}
          </Boton>
          <Boton variante="terciario" onClick={() => setPaso(null)} disabled={ot.enviando}>
            {textos.botones.cancelar}
          </Boton>
        </GrupoBotones>
      </form>
    );
  }

  if (paso) {
    return (
      <form onSubmit={estado.enviar} noValidate className="flex flex-col gap-4">
        {mensaje ? <Alerta tono="peligro">{mensaje}</Alerta> : null}
        {ocultos}
        <input type="hidden" name="estado" value={paso === 'reabrir' ? 'en_revision' : paso} />
        {paso === 'unido' ? (
          otros.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.sinOtrosTickets}</p>
          ) : (
            <Campo etiqueta={textos.etiquetas.ticketDestino} error={e.unidoA} className="max-w-xl">
              <Selector name="unidoA" defaultValue="">
                <option value="">—</option>
                {otros.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.texto}
                  </option>
                ))}
              </Selector>
            </Campo>
          )
        ) : null}
        <Campo etiqueta={textos.etiquetas.motivoCambio} opcional={paso === 'unido'} error={e.motivo} className="max-w-xl">
          <AreaTexto name="motivo" maxLength={500} />
        </Campo>
        <GrupoBotones alinear="inicio">
          <Boton
            type="submit"
            variante={paso === 'rechazado' ? 'peligro' : 'principal'}
            cargando={estado.enviando}
            disabled={paso === 'unido' && otros.length === 0}
          >
            {paso === 'rechazado' ? textos.botones.rechazarTicket : paso === 'unido' ? textos.botones.unirTickets : textos.botones.reabrir}
          </Boton>
          <Boton variante="terciario" onClick={() => setPaso(null)} disabled={estado.enviando}>
            {paso === 'rechazado' ? textos.botones.dejarComoEsta : textos.botones.cancelar}
          </Boton>
        </GrupoBotones>
      </form>
    );
  }

  const botones: React.ReactNode[] = [];
  if (gestiona && abierto && puedeCrearOt) {
    botones.push(
      <Boton key="ot" icono={<ClipboardPlus className="size-5" />} onClick={() => setPaso('ot')}>
        {textos.botones.crearOt}
      </Boton>,
    );
  }
  if (gestiona && ticket.estado === 'abierto') {
    botones.push(
      <form key="rev" onSubmit={estado.enviar} noValidate>
        {ocultos}
        <input type="hidden" name="estado" value="en_revision" />
        <Boton type="submit" variante="secundario" icono={<Eye className="size-5" />} cargando={estado.enviando} anchoCompleto>
          {textos.botones.pasarARevision}
        </Boton>
      </form>,
    );
  }
  if (gestiona && abierto) {
    botones.push(
      <Boton key="unir" variante="secundario" icono={<Combine className="size-5" />} onClick={() => setPaso('unido')}>
        {textos.botones.unir}
      </Boton>,
      <Boton key="rech" variante="terciario" icono={<Ban className="size-5" />} onClick={() => setPaso('rechazado')}>
        {textos.botones.rechazar}
      </Boton>,
    );
  }
  if (ticket.estado === 'resuelto' && puedeCerrar) {
    botones.push(
      <form key="cerrar" onSubmit={estado.enviar} noValidate>
        {ocultos}
        <input type="hidden" name="estado" value="cerrado" />
        <Boton type="submit" icono={<CheckCheck className="size-5" />} cargando={estado.enviando} anchoCompleto>
          {portal ? textos.portal.cerrarPedido : textos.botones.cerrarTicket}
        </Boton>
      </form>,
      <Boton key="reabrir" variante="secundario" icono={<RotateCcw className="size-5" />} onClick={() => setPaso('reabrir')}>
        {textos.botones.reabrir}
      </Boton>,
    );
  }
  if (botones.length === 0) return null;
  return (
    <div className="flex flex-col gap-4">
      {mensaje ? <Alerta tono="peligro">{mensaje}</Alerta> : null}
      {ticket.estado === 'resuelto' && puedeCerrar ? <p>{textos.mensajes.ticketResuelto}</p> : null}
      <GrupoBotones alinear="inicio">{botones}</GrupoBotones>
    </div>
  );
}
