'use client';

import { Building2, Save, Send } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { crearEmpresa, guardarEmpresa, invitarAdministrador, type EstadoEmpresa } from './acciones';

interface Props {
  modo: 'nueva' | 'editar';
  valores?: { id: string; nombre: string; cuit: string | null; activo: boolean; version: number };
}

/** Alta (con el primer administrador) o edición de una empresa (ADR 034). */
export function FormularioEmpresa({ modo, valores }: Props) {
  const { estado, enviar, enviando } = useEnvio<EstadoEmpresa>(modo === 'nueva' ? crearEmpresa : guardarEmpresa, {});
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {valores ? (
        <>
          <input type="hidden" name="id" value={valores.id} />
          <input type="hidden" name="version" value={valores.version} />
        </>
      ) : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.nombreEmpresa} error={e.nombre}>
          <Entrada name="nombre" autoComplete="off" maxLength={120} required defaultValue={valores?.nombre ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.cuit} ayuda={textos.ayudas.cuit} error={e.cuit}>
          <Entrada name="cuit" inputMode="numeric" autoComplete="off" maxLength={13} defaultValue={valores?.cuit ?? ''} />
        </Campo>
      </div>
      {modo === 'nueva' ? (
        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-1 text-lg font-semibold">{textos.titulos.primerAdministrador}</legend>
          <p className="text-sm text-texto-2">{textos.ayudas.primerAdministrador}</p>
          <CamposAdministrador errores={e} />
        </fieldset>
      ) : (
        <Casilla name="activo" value="si" etiqueta={textos.etiquetas.empresaActiva} defaultChecked={valores?.activo ?? true} />
      )}
      <div>
        <Boton
          type="submit"
          icono={modo === 'nueva' ? <Building2 className="size-5" /> : <Save className="size-5" />}
          cargando={enviando}
        >
          {modo === 'nueva' ? textos.botones.crearEmpresa : textos.botones.guardar}
        </Boton>
      </div>
    </form>
  );
}

function CamposAdministrador({ errores }: { errores: Record<string, string> }) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Campo etiqueta={textos.etiquetas.emailAdmin} error={errores.email}>
        <Entrada name="email" type="email" inputMode="email" autoComplete="off" maxLength={254} />
      </Campo>
      <Campo etiqueta={textos.etiquetas.nombreAdmin} error={errores.nombreAdmin}>
        <Entrada name="nombreAdmin" autoComplete="off" maxLength={80} />
      </Campo>
    </div>
  );
}

/** Invitar a otro administrador a una empresa existente. */
export function FormularioInvitarAdmin({ empresaId }: { empresaId: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoEmpresa>(invitarAdministrador, {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="id" value={empresaId} />
      <CamposAdministrador errores={estado.errores ?? {}} />
      <div>
        <Boton type="submit" variante="secundario" icono={<Send className="size-5" />} cargando={enviando}>
          {textos.botones.invitarAdmin}
        </Boton>
      </div>
    </form>
  );
}
