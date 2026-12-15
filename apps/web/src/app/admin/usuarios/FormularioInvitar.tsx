'use client';

import { useState } from 'react';
import { Mail, MessageCircle, Send } from 'lucide-react';
import { Alerta, Boton, Campo, textos } from '@gior/ui';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import { CamposLegajo } from '@/componentes/legajo/CamposLegajo';
import { CompartirInvitacion } from '@/componentes/legajo/CompartirInvitacion';
import type { RolAsignable } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { invitarConLegajo, type EstadoLegajo } from './legajo';

/** Invitar a una persona con su legajo (ADR 093): por mail o con un enlace para mandar por WhatsApp. */
export function FormularioInvitar({
  roles,
  locales,
  inicial,
  sectores,
}: {
  roles: RolAsignable[];
  locales: Array<{ id: string; nombre: string }>;
  inicial?: { rolId: string; locales: string[] } | undefined;
  sectores: string[];
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoLegajo>(invitarConLegajo, {});
  const [canal, setCanal] = useState<'mail' | 'whatsapp'>('whatsapp');
  const [rolId, setRolId] = useState(inicial?.rolId ?? '');
  const [localesElegidos, setLocalesElegidos] = useState(inicial?.locales ?? []);
  const e = estado.errores ?? {};
  if (estado.compartir) return <CompartirInvitacion {...estado.compartir} />;
  const opcion = (valor: 'mail' | 'whatsapp', texto: string, icono: React.ReactNode) => (
    <label
      className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 font-semibold ${
        canal === valor ? 'border-marca ring-2 ring-marca' : 'border-borde-campo'
      }`}
    >
      <input type="radio" name="canal" value={valor} checked={canal === valor} onChange={() => setCanal(valor)} className="size-5 accent-marca" />
      <span aria-hidden="true">{icono}</span>
      {texto}
    </label>
  );
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-lg font-semibold">{textos.etiquetas.comoLlega}</legend>
        <div className="flex flex-wrap gap-3">
          {opcion('whatsapp', textos.etiquetas.porWhatsapp, <MessageCircle className="size-5" />)}
          {opcion('mail', textos.etiquetas.porMail, <Mail className="size-5" />)}
        </div>
        <p className="text-sm text-texto-2">{textos.ayudas.comoLlega}</p>
      </fieldset>
      <CamposLegajo
        modo="invitar"
        errores={e}
        sectores={sectores}
        emailObligatorio={canal === 'mail'}
        extraTrabajo={
          <>
            <Campo etiqueta={textos.etiquetas.rol} ayuda={textos.ayudas.rolInvitacion} error={e.rolId}>
              <DesplegableConAlta alta="rol" name="rolId" opciones={roles} valor={rolId ? [rolId] : []} alCambiar={(ids) => setRolId(ids[0] ?? rolId)} />
            </Campo>
            {locales.length > 0 ? (
              <Campo etiqueta={textos.etiquetas.localesACargo} ayuda={textos.ayudas.localesACargo} error={e.locales}>
                <DesplegableConAlta alta="local" name="locales" multiple opciones={locales} valor={localesElegidos} alCambiar={setLocalesElegidos} />
              </Campo>
            ) : null}
          </>
        }
      />
      <div>
        <Boton type="submit" icono={<Send className="size-5" />} cargando={enviando}>
          {textos.botones.invitar}
        </Boton>
      </div>
    </form>
  );
}
