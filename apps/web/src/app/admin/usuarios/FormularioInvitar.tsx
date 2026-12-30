'use client';

import { useState } from 'react';
import { KeyRound, Mail, MessageCircle, Send, UserPlus } from 'lucide-react';
import { Alerta, Boton, Campo, Desplegable, textos } from '@gior/ui';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import { CamposLegajo } from '@/componentes/legajo/CamposLegajo';
import { CompartirInvitacion, UsuarioCreado } from '@/componentes/legajo/CompartirInvitacion';
import type { RolAsignable } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { invitarConLegajo, type EstadoLegajo } from './legajo';

type Canal = 'mail' | 'whatsapp' | 'contrasena';

/**
 * Invitar a una persona con su legajo (ADR 093): por mail o con un enlace para mandar por WhatsApp.
 * "Con contraseña" (ADR 112): la cuenta queda creada de punta a punta con la contraseña que se escribe acá.
 */
export function FormularioInvitar({
  roles,
  locales,
  inicial,
  sectores,
  rolesTecnico = [],
  areas = [],
}: {
  roles: RolAsignable[];
  locales: Array<{ id: string; nombre: string }>;
  inicial?: { rolId: string; locales: string[] } | undefined;
  sectores: string[];
  /** Roles de técnico: con ellos se piden también especialidades y locales donde trabaja (ADR 184). */
  rolesTecnico?: string[];
  /** Especialidades de la empresa; vacío si quien invita no puede editar técnicos. */
  areas?: Array<{ id: string; nombre: string }>;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoLegajo>(invitarConLegajo, {});
  const [canal, setCanal] = useState<Canal>('whatsapp');
  const [rolId, setRolId] = useState(inicial?.rolId ?? '');
  const [localesElegidos, setLocalesElegidos] = useState(inicial?.locales ?? []);
  const [especialidades, setEspecialidades] = useState<string[]>([]);
  const [localesTrabajo, setLocalesTrabajo] = useState<string[]>([]);
  const esTecnico = rolesTecnico.includes(rolId);
  const usaLocales = !rolId || !!roles.find((r) => r.id === rolId)?.usaLocales;
  const e = estado.errores ?? {};
  if (estado.compartir) return <CompartirInvitacion {...estado.compartir} />;
  if (estado.creado) return <UsuarioCreado {...estado.creado} />;
  const opcion = (valor: Canal, texto: string, icono: React.ReactNode) => (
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
          {opcion('contrasena', textos.etiquetas.conContrasena, <KeyRound className="size-5" />)}
        </div>
        <p className="text-sm text-texto-2">{canal === 'contrasena' ? textos.ayudas.conContrasena : textos.ayudas.comoLlega}</p>
      </fieldset>
      <CamposLegajo
        modo="invitar"
        errores={e}
        sectores={sectores}
        emailObligatorio={canal === 'mail'}
        ponerContrasena={canal === 'contrasena'}
        extraTrabajo={
          <>
            <Campo etiqueta={textos.etiquetas.rol} ayuda={textos.ayudas.rolInvitacion} error={e.rolId}>
              <DesplegableConAlta alta="rol" name="rolId" opciones={roles} valor={rolId ? [rolId] : []} alCambiar={(ids) => setRolId(ids[0] ?? rolId)} />
            </Campo>
            {esTecnico && areas.length > 0 ? (
              <>
                <Campo etiqueta={textos.etiquetas.especialidades} opcional error={e.especialidades}>
                  <Desplegable name="especialidades" multiple opciones={areas} valor={especialidades} alCambiar={setEspecialidades} />
                </Campo>
                {locales.length > 0 ? (
                  <Campo etiqueta={textos.etiquetas.localesTrabajo} opcional ayuda={textos.ayudas.localesTrabajoInvitar} error={e.localesTrabajo}>
                    <DesplegableConAlta alta="local" name="localesTrabajo" multiple opciones={locales} valor={localesTrabajo} alCambiar={setLocalesTrabajo} />
                  </Campo>
                ) : null}
              </>
            ) : null}
            {locales.length > 0 && (usaLocales || !esTecnico) ? (
              <Campo etiqueta={textos.etiquetas.localesACargo} ayuda={textos.ayudas.localesACargo} error={e.locales}>
                <DesplegableConAlta alta="local" name="locales" multiple opciones={locales} valor={localesElegidos} alCambiar={setLocalesElegidos} />
              </Campo>
            ) : null}
          </>
        }
      />
      <div>
        {canal === 'contrasena' ? (
          <Boton type="submit" icono={<UserPlus className="size-5" />} cargando={enviando}>
            {textos.botones.crearUsuario}
          </Boton>
        ) : (
          <Boton type="submit" icono={<Send className="size-5" />} cargando={enviando}>
            {textos.botones.invitar}
          </Boton>
        )}
      </div>
    </form>
  );
}
