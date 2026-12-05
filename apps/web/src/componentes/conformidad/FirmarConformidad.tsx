'use client';

import { useState } from 'react';
import { PenLine } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Entrada, PanelFirma, Selector, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { firmarConformidad, type EstadoConformidad } from '@/app/admin/ordenes/conformidad';

const CALIFICACIONES = [
  ['5', '5 · Excelente'],
  ['4', '4 · Muy bien'],
  ['3', '3 · Bien'],
  ['2', '2 · Regular'],
  ['1', '1 · Mal'],
] as const;

/**
 * Formulario de conformidad (ADR 023). `enDispositivoTecnico`: lo completa el encargado en el celular
 * del técnico (no se precarga el nombre); si no, firma el encargado con su propia sesión.
 */
export function FirmarConformidad({
  ordenId,
  volverA,
  nombreInicial,
  enDispositivoTecnico,
}: {
  ordenId: string;
  volverA: string;
  nombreInicial?: string;
  enDispositivoTecnico: boolean;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoConformidad>(firmarConformidad.bind(null, ordenId, volverA), {});
  const e = estado.errores ?? {};
  const [conforme, setConforme] = useState('si');
  const [escrita, setEscrita] = useState(false);

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {enDispositivoTecnico ? <Alerta tono="info">{textos.ayudas.firmaDispositivo}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.nombreFirmante} error={e.nombre}>
          <Entrada name="nombre" maxLength={120} autoComplete="name" defaultValue={nombreInicial ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.cargo} opcional error={e.cargo}>
          <Entrada name="cargo" maxLength={80} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.quedoBien} error={e.conforme}>
          <Selector name="conforme" value={conforme} onChange={(ev) => setConforme(ev.target.value)}>
            <option value="si">{textos.etiquetas.siQuedoBien}</option>
            <option value="no">{textos.etiquetas.noQuedoBien}</option>
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.calificacion} opcional error={e.calificacion}>
          <Selector name="calificacion" defaultValue="">
            <option value="">—</option>
            {CALIFICACIONES.map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </Selector>
        </Campo>
      </div>
      <Campo etiqueta={textos.etiquetas.comentario} opcional={conforme === 'si'} error={e.comentario}>
        <AreaTexto name="comentario" maxLength={1000} />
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
      <p className="text-sm text-texto-2">{textos.ayudas.conformidadInmutable}</p>
      <div>
        <Boton type="submit" icono={<PenLine className="size-5" />} cargando={enviando}>
          {textos.botones.firmarConformidad}
        </Boton>
      </div>
    </form>
  );
}
