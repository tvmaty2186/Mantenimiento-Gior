'use client';

import { useState } from 'react';
import { Pencil, Save } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, GrupoBotones, Insignia, textos } from '@gior/ui';
import type { TipoEquipo } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarTipoEquipo, type EstadoTipoEquipo } from './acciones';

/** Un tipo de equipo de la lista: se ve o se edita en el lugar (como las especialidades). */
export function FilaTipoEquipo({ tipo, detalle }: { tipo: TipoEquipo; detalle: string }) {
  const [editando, setEditando] = useState(false);
  const { estado, enviar, enviando } = useEnvio<EstadoTipoEquipo>(async (previo, datos) => {
    const r = await guardarTipoEquipo(previo, datos);
    if (r.ok) setEditando(false);
    return r;
  }, {});
  const e = estado.errores ?? {};
  if (!editando) {
    return (
      <li className="flex min-h-14 flex-wrap items-center gap-3 px-4 py-2">
        <span className="min-w-32 flex-1 font-semibold [overflow-wrap:anywhere]">{tipo.nombre}</span>
        <span className="numeros text-texto-2">{detalle}</span>
        {!tipo.activo ? <Insignia tono="neutro">{textos.estados.inactivo}</Insignia> : null}
        {estado.ok ? <span className="sr-only" role="status">{textos.mensajes.tipoEquipoGuardado}</span> : null}
        <Boton variante="terciario" tamano="compacto" icono={<Pencil className="size-4" />} onClick={() => setEditando(true)} aria-label={`${textos.botones.editar} ${tipo.nombre}`}>
          {textos.botones.editar}
        </Boton>
      </li>
    );
  }
  return (
    <li className="px-4 py-4">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        <input type="hidden" name="id" value={tipo.id} />
        <input type="hidden" name="version" value={tipo.version} />
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre} className="min-w-0 max-w-md">
          <Entrada name="nombre" maxLength={60} defaultValue={tipo.nombre} />
        </Campo>
        <Casilla name="activo" etiqueta={textos.etiquetas.activo} defaultChecked={tipo.activo} />
        <GrupoBotones alinear="inicio">
          <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
            {textos.botones.guardarTipoEquipo}
          </Boton>
          <Boton variante="terciario" onClick={() => setEditando(false)} disabled={enviando}>
            {textos.botones.cancelar}
          </Boton>
        </GrupoBotones>
      </form>
    </li>
  );
}
