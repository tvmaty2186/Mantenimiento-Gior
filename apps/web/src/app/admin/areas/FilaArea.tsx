'use client';

import { useState } from 'react';
import { Pencil, Save } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, GrupoBotones, Insignia, textos } from '@gior/ui';
import type { Area } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarArea, type EstadoArea } from './acciones';

/** Una especialidad de la lista: se ve o se edita en el lugar. */
export function FilaArea({ area, detalle, editable }: { area: Area; detalle: string; editable: boolean }) {
  const [editando, setEditando] = useState(false);
  const { estado, enviar, enviando } = useEnvio<EstadoArea>(async (previo, datos) => {
    const r = await guardarArea(previo, datos);
    if (r.ok) setEditando(false);
    return r;
  }, {});
  const e = estado.errores ?? {};
  if (!editando) {
    return (
      <li className="flex min-h-14 flex-wrap items-center gap-3 px-4 py-2">
        <span aria-hidden="true" className="size-5 shrink-0 rounded-full border border-borde" style={{ backgroundColor: area.color }} />
        <span className="min-w-32 flex-1 font-semibold [overflow-wrap:anywhere]">{area.nombre}</span>
        <span className="numeros text-texto-2">{detalle}</span>
        {!area.activo ? <Insignia tono="neutro">{textos.estados.inactivo}</Insignia> : null}
        {estado.ok ? <span className="sr-only" role="status">{textos.mensajes.areaGuardada}</span> : null}
        {editable ? (
          <Boton variante="terciario" tamano="compacto" icono={<Pencil className="size-4" />} onClick={() => setEditando(true)}>
            {textos.botones.editar}
          </Boton>
        ) : null}
      </li>
    );
  }
  return (
    <li className="px-4 py-4">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        <input type="hidden" name="id" value={area.id} />
        <input type="hidden" name="version" value={area.version} />
        <div className="flex flex-wrap items-start gap-5">
          <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre} className="min-w-0 flex-1 basis-48">
            <Entrada name="nombre" maxLength={60} defaultValue={area.nombre} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.color} error={e.color}>
            <Entrada name="color" type="color" defaultValue={area.color} className="w-20 p-1" />
          </Campo>
        </div>
        <Casilla name="activo" etiqueta={textos.etiquetas.activo} defaultChecked={area.activo} />
        <GrupoBotones alinear="inicio">
          <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
            {textos.botones.guardarArea}
          </Boton>
          <Boton variante="terciario" onClick={() => setEditando(false)} disabled={enviando}>
            {textos.botones.cancelar}
          </Boton>
        </GrupoBotones>
      </form>
    </li>
  );
}
