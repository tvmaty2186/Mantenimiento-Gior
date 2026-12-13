'use client';

import { useState } from 'react';
import { PackageCheck, XCircle } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Entrada, PanelFirma, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { cancelarEntrega, confirmarEntrega, rechazarEntrega, registrarEntrega, type EstadoEntrega } from './acciones';

/** El técnico firma al recibir (en la pantalla del pañol o en su celular). */
export function RecibirEntrega({ id, nombreTecnico }: { id: string; nombreTecnico: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoEntrega>(registrarEntrega.bind(null, id), {});
  const e = estado.errores ?? {};
  const [escrita, setEscrita] = useState(false);
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.nombreRecibe} error={e.nombre}>
        <Entrada name="nombre" maxLength={120} defaultValue={nombreTecnico} autoComplete="off" />
      </Campo>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-base font-semibold">{textos.etiquetas.firma}</legend>
        <PanelFirma
          name="firma"
          etiqueta={textos.etiquetas.firma}
          textoBorrar={textos.botones.borrarFirma}
          error={escrita ? undefined : e.firma}
          deshabilitado={escrita}
        />
        <Casilla
          name="firmaEscrita"
          value="si"
          etiqueta={textos.etiquetas.firmarConNombre}
          ayuda={textos.ayudas.firmarConNombre}
          checked={escrita}
          onChange={(ev) => setEscrita(ev.target.checked)}
        />
      </fieldset>
      <div>
        <Boton type="submit" icono={<PackageCheck className="size-5" />} cargando={enviando}>
          {textos.botones.registrarEntrega}
        </Boton>
      </div>
    </form>
  );
}

export function CancelarEntrega({ id, version }: { id: string; version: number }) {
  const { estado, enviar, enviando } = useEnvio<EstadoEntrega>(cancelarEntrega.bind(null, id, version), {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.motivo} ayuda={textos.ayudas.cancelar} error={estado.errores?.motivo}>
        <AreaTexto name="motivo" maxLength={300} />
      </Campo>
      <div>
        <Boton type="submit" variante="peligro" icono={<XCircle className="size-5" />} cargando={enviando}>
          {textos.botones.cancelarEntrega}
        </Boton>
      </div>
    </form>
  );
}

/** El técnico confirma la entrega en mano con su firma (ADR 083). */
export function ConfirmarEntrega({ id }: { id: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoEntrega>(confirmarEntrega.bind(null, id), {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <p className="text-texto-2">{textos.ayudas.confirmarEntrega}</p>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-base font-semibold">{textos.etiquetas.firma}</legend>
        <PanelFirma name="firma" etiqueta={textos.etiquetas.firma} textoBorrar={textos.botones.borrarFirma} error={estado.errores?.firma} />
      </fieldset>
      <div>
        <Boton type="submit" icono={<PackageCheck className="size-5" />} cargando={enviando}>
          {textos.botones.confirmarYFirmar}
        </Boton>
      </div>
    </form>
  );
}

/** "No lo recibí": se cancela la entrega y se avisa a quien la registró. */
export function RechazarEntrega({ id }: { id: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoEntrega>(rechazarEntrega.bind(null, id), {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.quePaso} error={estado.errores?.motivo}>
        <AreaTexto name="motivo" maxLength={250} />
      </Campo>
      <div>
        <Boton type="submit" variante="peligro" icono={<XCircle className="size-5" />} cargando={enviando}>
          {textos.botones.avisarNoRecibi}
        </Boton>
      </div>
    </form>
  );
}
