'use client';

import { Save, Send } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, Selector, textos } from '@gior/ui';
import type { RolAsignable } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarUsuario, invitar, type EstadoUsuario } from './acciones';

interface Props {
  modo: 'invitar' | 'editar';
  roles: RolAsignable[];
  locales: Array<{ id: string; nombre: string }>;
  valores?: { membresiaId: string; version: number; rolId: string; locales: string[]; activo: boolean };
  /** Editarse a uno mismo: no se cambia el rol ni se desactiva. */
  esVos?: boolean;
  puedeEditar?: boolean;
  puedeDesactivar?: boolean;
}

export function FormularioUsuario({ modo, roles, locales, valores, esVos = false, puedeEditar = true, puedeDesactivar = true }: Props) {
  const { estado, enviar, enviando } = useEnvio<EstadoUsuario>(modo === 'invitar' ? invitar : guardarUsuario, {});
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {valores ? (
        <>
          <input type="hidden" name="membresiaId" value={valores.membresiaId} />
          <input type="hidden" name="version" value={valores.version} />
        </>
      ) : null}
      {modo === 'invitar' ? (
        <div className="grid gap-5 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.email} error={e.email}>
            <Entrada name="email" type="email" inputMode="email" autoComplete="off" required />
          </Campo>
          <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
            <Entrada name="nombre" autoComplete="off" maxLength={80} />
          </Campo>
        </div>
      ) : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.rol} ayuda={textos.ayudas.rolInvitacion} error={e.rolId}>
          <Selector name="rolId" defaultValue={valores?.rolId ?? ''} disabled={esVos || !puedeEditar}>
            {modo === 'invitar' ? <option value="">—</option> : null}
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        {esVos || !puedeEditar ? <input type="hidden" name="rolId" value={valores?.rolId ?? ''} /> : null}
      </div>
      {locales.length > 0 ? (
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-1 font-semibold">{textos.etiquetas.localesACargo}</legend>
          <p className="text-sm text-texto-2">{textos.ayudas.localesACargo}</p>
          <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
            {locales.map((l) => (
              <Casilla
                key={l.id}
                name="locales"
                value={l.id}
                etiqueta={l.nombre}
                defaultChecked={valores?.locales.includes(l.id) ?? false}
                disabled={!puedeEditar}
              />
            ))}
          </div>
          {!puedeEditar ? valores?.locales.map((l) => <input key={l} type="hidden" name="locales" value={l} />) : null}
        </fieldset>
      ) : null}
      {modo === 'editar' ? (
        <>
          <Casilla name="activo" value="si" etiqueta={textos.etiquetas.puedeEntrar} defaultChecked={valores?.activo ?? true} disabled={esVos || !puedeDesactivar} />
          {esVos || !puedeDesactivar ? <input type="hidden" name="activo" value={valores?.activo ? 'si' : 'no'} /> : null}
        </>
      ) : null}
      <div>
        <Boton
          type="submit"
          icono={modo === 'invitar' ? <Send className="size-5" /> : <Save className="size-5" />}
          cargando={enviando}
        >
          {modo === 'invitar' ? textos.botones.invitar : textos.botones.guardar}
        </Boton>
      </div>
    </form>
  );
}
