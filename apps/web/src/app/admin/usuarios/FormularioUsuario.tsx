'use client';

import { useState } from 'react';
import { Save, Send } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Desplegable, Entrada, textos } from '@gior/ui';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import type { RolAsignable } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarUsuario, invitar, type EstadoUsuario } from './acciones';

interface Props {
  modo: 'invitar' | 'editar';
  roles: RolAsignable[];
  locales: Array<{ id: string; nombre: string }>;
  /** Técnicos que se le pueden poner a cargo (ADR 132). Solo al editar. */
  tecnicos?: Array<{ id: string; nombre: string }>;
  valores?: { membresiaId: string; version: number; rolId: string; locales: string[]; activo: boolean; tecnicos?: string[] };
  /** Al invitar desde la ficha de un local: rol y locales ya elegidos. */
  inicial?: { rolId: string; locales: string[] } | undefined;
  /** Editarse a uno mismo: no se cambia el rol ni se desactiva. */
  esVos?: boolean;
  puedeEditar?: boolean;
  puedeDesactivar?: boolean;
}

export function FormularioUsuario({ modo, roles, locales, tecnicos = [], valores, inicial, esVos = false, puedeEditar = true, puedeDesactivar = true }: Props) {
  const { estado, enviar, enviando } = useEnvio<EstadoUsuario>(modo === 'invitar' ? invitar : guardarUsuario, {});
  const e = estado.errores ?? {};
  // Rol y locales con el desplegable (ADR 058). Deshabilitado igual manda lo elegido (campos ocultos).
  const [rolId, setRolId] = useState(valores?.rolId ?? inicial?.rolId ?? '');
  const [localesElegidos, setLocalesElegidos] = useState(valores?.locales ?? inicial?.locales ?? []);
  const [tecnicosElegidos, setTecnicosElegidos] = useState(valores?.tecnicos ?? []);
  // Técnicos a cargo (ADR 132): para roles con locales a cargo (supervisor), o si ya tiene técnicos elegidos.
  const conTecnicos = modo === 'editar' && tecnicos.length > 0
    && (roles.some((r) => r.id === rolId && r.usaLocales) || tecnicosElegidos.length > 0);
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
      <div className={`grid gap-5 md:grid-cols-2 ${conTecnicos ? 'xl:grid-cols-3' : ''}`}>
        <Campo etiqueta={textos.etiquetas.rol} ayuda={textos.ayudas.rolInvitacion} error={e.rolId}>
          <DesplegableConAlta alta="rol"
            name="rolId"
            opciones={roles}
            valor={rolId ? [rolId] : []}
            alCambiar={(ids) => setRolId(ids[0] ?? rolId)}
            disabled={esVos || !puedeEditar}
          />
        </Campo>
        {locales.length > 0 ? (
          <Campo etiqueta={textos.etiquetas.localesACargo} ayuda={textos.ayudas.localesACargo} error={e.locales}>
            <DesplegableConAlta alta="local" name="locales" multiple opciones={locales} valor={localesElegidos} alCambiar={setLocalesElegidos} disabled={!puedeEditar} />
          </Campo>
        ) : null}
        {conTecnicos ? (
          <Campo etiqueta={textos.etiquetas.tecnicosACargo} ayuda={textos.ayudas.tecnicosACargo} error={e.tecnicos}>
            <Desplegable name="tecnicos" multiple opciones={tecnicos} valor={tecnicosElegidos} alCambiar={setTecnicosElegidos} disabled={!puedeEditar} />
          </Campo>
        ) : null}
        {conTecnicos ? <input type="hidden" name="conTecnicos" value="si" /> : null}
      </div>
      {modo === 'editar' ? (
        <>
          <Casilla
            name="activo"
            value="si"
            etiqueta={textos.etiquetas.puedeEntrar}
            defaultChecked={valores?.activo ?? true}
            disabled={esVos || !puedeDesactivar}
          />
          {esVos || !puedeDesactivar ? <input type="hidden" name="activo" value={valores?.activo ? 'si' : 'no'} /> : null}
        </>
      ) : null}
      <div>
        <Boton type="submit" icono={modo === 'invitar' ? <Send className="size-5" /> : <Save className="size-5" />} cargando={enviando}>
          {modo === 'invitar' ? textos.botones.invitar : textos.botones.guardar}
        </Boton>
      </div>
    </form>
  );
}
