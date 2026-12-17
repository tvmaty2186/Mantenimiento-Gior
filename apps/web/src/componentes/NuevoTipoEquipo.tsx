'use client';

import { useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, GrupoBotones, textos } from '@gior/ui';
import { crearTipoEquipo, type EstadoTipoEquipo } from '@/app/admin/tipos-equipo/acciones';
import { useEnvio } from './useEnvio';

/** Alta de un tipo de equipo (ADR 111): en la pantalla Tipos de equipo y en la ventana "+ Nuevo tipo de equipo". */
export function NuevoTipoEquipo({
  alCrear,
  alCancelar,
  nombreInicial = '',
}: {
  alCrear?: (tipo: { id: string; nombre: string }) => void;
  alCancelar?: () => void;
  /** Lo que se escribió en Buscar antes de tocar "+ Nuevo tipo de equipo". */
  nombreInicial?: string;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoTipoEquipo>(crearTipoEquipo, {});
  const e = estado.errores ?? {};
  useEffect(() => {
    if (estado.creado) alCrear?.(estado.creado);
    // Solo cuando llega uno nuevo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.creado]);
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok && !alCrear ? <Alerta tono="exito">{textos.mensajes.tipoEquipoCreado}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre} className="min-w-0 max-w-md">
        <Entrada name="nombre" maxLength={60} placeholder="Por ejemplo: Cámara frigorífica" defaultValue={nombreInicial} autoFocus={!!alCrear} />
      </Campo>
      <GrupoBotones alinear="inicio">
        <Boton type="submit" icono={<Plus className="size-5" />} cargando={enviando}>
          {textos.botones.crear}
        </Boton>
        {alCancelar ? (
          <Boton type="button" variante="secundario" onClick={alCancelar}>
            {textos.botones.cancelar}
          </Boton>
        ) : null}
      </GrupoBotones>
    </form>
  );
}
