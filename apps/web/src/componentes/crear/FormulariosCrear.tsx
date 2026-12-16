'use client';

import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, GrupoBotones, Selector, textos } from '@gior/ui';
import { CATEGORIAS_ARTICULO } from '@/lib/datos/tipos';
import { CATEGORIA_ARTICULO, TIPO_DEPOSITO } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { SelectorUnidad } from '@/componentes/SelectorUnidad';
import {
  crearArticuloRapido,
  crearDepositoRapido,
  crearLocalRapido,
  crearRolRapido,
  invitarRapido,
  rolesParaInvitar,
  type EstadoCrearRapido,
} from '@/app/admin/crear-rapido/acciones';

export interface Creado {
  id: string;
  nombre: string;
}

export type TipoRapido = 'deposito' | 'articulo' | 'local' | 'rol' | 'persona';

const ACCIONES = {
  deposito: crearDepositoRapido,
  articulo: crearArticuloRapido,
  local: crearLocalRapido,
  rol: crearRolRapido,
  persona: invitarRapido,
} as const;

/** Formulario chico de la ventana "+ Nuevo …": lo mínimo para crear; el resto se completa en su ficha (ADR 086). */
export function FormularioCrear({
  tipo,
  nombreInicial,
  alCrear,
  alCancelar,
}: {
  tipo: TipoRapido;
  nombreInicial: string;
  alCrear: (c: Creado) => void;
  alCancelar: () => void;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoCrearRapido>(ACCIONES[tipo], {});
  const e = estado.errores ?? {};
  const [roles, setRoles] = useState<Creado[]>([]);
  useEffect(() => {
    if (tipo === 'persona') void rolesParaInvitar().then(setRoles);
  }, [tipo]);
  useEffect(() => {
    if (estado.creado) alCrear(estado.creado);
    // Solo cuando llega lo creado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.creado]);

  if (estado.invitado) {
    return (
      <div className="flex flex-col gap-5">
        <Alerta tono="exito">{textos.mensajes.invitacionEnLista}</Alerta>
        <div>
          <Boton type="button" variante="secundario" onClick={alCancelar}>
            {textos.botones.cerrar}
          </Boton>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        {tipo === 'articulo' ? (
          <Campo etiqueta={textos.etiquetas.codigo} error={e.codigo}>
            <Entrada name="codigo" maxLength={30} autoComplete="off" className="max-w-48" autoFocus />
          </Campo>
        ) : null}
        {tipo === 'persona' ? (
          <Campo etiqueta={textos.etiquetas.email} error={e.email}>
            <Entrada name="email" type="email" inputMode="email" autoComplete="off" autoFocus />
          </Campo>
        ) : null}
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre} opcional={tipo === 'persona'}>
          <Entrada name="nombre" maxLength={120} defaultValue={nombreInicial} autoFocus={tipo !== 'articulo' && tipo !== 'persona'} />
        </Campo>
        {tipo === 'articulo' ? (
          <>
            <Campo etiqueta={textos.etiquetas.categoria} error={e.categoria}>
              <Selector name="categoria" defaultValue="repuesto">
                {CATEGORIAS_ARTICULO.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORIA_ARTICULO[c]}
                  </option>
                ))}
              </Selector>
            </Campo>
            <Campo etiqueta={textos.etiquetas.unidad} error={e.unidad}>
              <SelectorUnidad className="max-w-56" />
            </Campo>
          </>
        ) : null}
        {tipo === 'deposito' ? (
          <Campo etiqueta={textos.etiquetas.tipo} error={e.tipo}>
            <Selector name="tipo" defaultValue="central">
              {(['central', 'secundario'] as const).map((t) => (
                <option key={t} value={t}>
                  {TIPO_DEPOSITO[t]}
                </option>
              ))}
            </Selector>
          </Campo>
        ) : null}
        {tipo === 'local' ? (
          <>
            <Campo etiqueta={textos.etiquetas.marca} opcional error={e.marca}>
              <Entrada name="marca" maxLength={60} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.direccion} opcional error={e.direccion} className="sm:col-span-2">
              <Entrada name="direccion" maxLength={250} autoComplete="street-address" />
            </Campo>
          </>
        ) : null}
        {tipo === 'rol' ? (
          <Campo etiqueta={textos.etiquetas.descripcion} opcional error={e.descripcion} className="sm:col-span-2">
            <Entrada name="descripcion" maxLength={250} />
          </Campo>
        ) : null}
        {tipo === 'persona' ? (
          <Campo etiqueta={textos.etiquetas.rol} error={e.rolId}>
            <Selector name="rolId" defaultValue="">
              <option value="">—</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre}
                </option>
              ))}
            </Selector>
          </Campo>
        ) : null}
      </div>
      <GrupoBotones>
        <Boton type="submit" icono={<Plus className="size-5" />} cargando={enviando}>
          {tipo === 'persona' ? textos.botones.invitar : textos.botones.crear}
        </Boton>
        <Boton type="button" variante="secundario" onClick={alCancelar}>
          {textos.botones.cancelar}
        </Boton>
      </GrupoBotones>
    </form>
  );
}
