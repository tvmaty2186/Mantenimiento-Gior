'use client';

import { useState } from 'react';
import { Pencil, Plus, Save } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, GrupoBotones, Insignia, Selector, textos } from '@gior/ui';
import { CATEGORIAS_SOLICITUD, type AreaSolicitud, type TipoSolicitud } from '@/lib/datos/tipos';
import { CATEGORIA_SOLICITUD } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarAreaSolicitud, guardarTipoSolicitud, type EstadoSolicitudForm } from '../acciones';

type Opcion = { id: string; nombre: string };

/** Un tipo de pedido: se ve en una línea y se edita en el lugar. `tipo` null: alta. */
export function TipoSolicitudEditable({ tipo, areas, areaNombre }: { tipo: TipoSolicitud | null; areas: Opcion[]; areaNombre: string }) {
  const [editando, setEditando] = useState(false);
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(async (previo, datos) => {
    const r = await guardarTipoSolicitud(tipo?.id ?? null, previo, datos);
    if (r.guardado) setEditando(false);
    return r;
  }, {});
  const e = estado.errores ?? {};
  if (!editando) {
    if (!tipo) {
      return (
        <div className="flex flex-col gap-2">
          {estado.guardado ? <Alerta tono="exito">{textos.mensajes.tipoPedidoGuardado}</Alerta> : null}
          <div>
            <Boton variante="secundario" icono={<Plus className="size-5" />} onClick={() => setEditando(true)}>
              {textos.botones.nuevoTipoPedido}
            </Boton>
          </div>
        </div>
      );
    }
    return (
      <li className="flex min-h-14 flex-wrap items-center gap-3 px-4 py-2">
        <span className="min-w-32 flex-1 font-semibold [overflow-wrap:anywhere]">{tipo.nombre}</span>
        <span className="text-texto-2">
          {CATEGORIA_SOLICITUD[tipo.categoria]} · {textos.etiquetas.pideAprobacion}: {tipo.requiereAprobacion ? textos.botones.si : textos.botones.no} ·{' '}
          {textos.etiquetas.loAtiende}: {areaNombre}
        </span>
        {tipo.requiereLocal ? <Insignia tono="neutro">{textos.estados.conLocal}</Insignia> : null}
        {!tipo.activo ? <Insignia tono="neutro">{textos.estados.inactivo}</Insignia> : null}
        {estado.guardado ? <span className="sr-only" role="status">{textos.mensajes.tipoPedidoGuardado}</span> : null}
        <Boton variante="terciario" tamano="compacto" icono={<Pencil className="size-4" />} onClick={() => setEditando(true)}>
          {textos.botones.editar}
        </Boton>
      </li>
    );
  }
  const Contenedor = tipo ? 'li' : 'div';
  return (
    <Contenedor className={tipo ? 'px-4 py-4' : 'rounded-md border border-borde p-4'}>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {tipo ? <input type="hidden" name="version" value={tipo.version} /> : null}
        <div className="grid gap-5 md:grid-cols-3">
          <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
            <Entrada name="nombre" maxLength={60} defaultValue={tipo?.nombre ?? ''} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.categoria} error={e.categoria}>
            <Selector name="categoria" defaultValue={tipo?.categoria ?? ''}>
              <option value="">—</option>
              {CATEGORIAS_SOLICITUD.map((c) => (
                <option key={c} value={c}>
                  {CATEGORIA_SOLICITUD[c]}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.loAtiende} error={e.areaId}>
            <Selector name="areaId" defaultValue={tipo?.areaId ?? (areas.length === 1 ? areas[0]!.id : '')}>
              <option value="">—</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </Selector>
          </Campo>
        </div>
        <div className="flex flex-wrap gap-x-6">
          <Casilla name="requiereAprobacion" value="si" etiqueta={textos.etiquetas.necesitaAprobacion} defaultChecked={tipo?.requiereAprobacion ?? true} />
          <Casilla name="requiereLocal" value="si" etiqueta={textos.etiquetas.llevaLocal} defaultChecked={tipo?.requiereLocal ?? false} />
          {tipo ? <Casilla name="activo" value="si" etiqueta={textos.etiquetas.activo} defaultChecked={tipo.activo} /> : null}
        </div>
        <GrupoBotones alinear="inicio">
          <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
            {textos.botones.guardar}
          </Boton>
          <Boton variante="terciario" onClick={() => setEditando(false)} disabled={enviando}>
            {textos.botones.cancelar}
          </Boton>
        </GrupoBotones>
      </form>
    </Contenedor>
  );
}

/** Un área (Pañol, Compras, Suministro…) con sus integrantes. `area` null: alta. */
export function AreaSolicitudEditable({ area, personas }: { area: AreaSolicitud | null; personas: Opcion[] }) {
  const [editando, setEditando] = useState(false);
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(async (previo, datos) => {
    const r = await guardarAreaSolicitud(area?.id ?? null, previo, datos);
    if (r.guardado) setEditando(false);
    return r;
  }, {});
  const e = estado.errores ?? {};
  const nombres = (area?.miembros ?? []).map((m) => personas.find((p) => p.id === m)?.nombre).filter(Boolean);
  if (!editando) {
    if (!area) {
      return (
        <div className="flex flex-col gap-2">
          {estado.guardado ? <Alerta tono="exito">{textos.mensajes.areaPedidoGuardada}</Alerta> : null}
          <div>
            <Boton variante="secundario" icono={<Plus className="size-5" />} onClick={() => setEditando(true)}>
              {textos.botones.nuevaAreaPedido}
            </Boton>
          </div>
        </div>
      );
    }
    return (
      <li className="flex min-h-14 flex-wrap items-center gap-3 px-4 py-2">
        <span className="min-w-32 flex-1 font-semibold [overflow-wrap:anywhere]">{area.nombre}</span>
        <Insignia tono={area.funcion === 'compras' ? 'alerta' : 'info'}>
          {area.funcion === 'compras' ? textos.estados.compra : textos.estados.entrega}
        </Insignia>
        <span className="text-texto-2 [overflow-wrap:anywhere]">{nombres.length > 0 ? nombres.join(', ') : textos.etiquetas.avisaPorPermiso}</span>
        {!area.activo ? <Insignia tono="neutro">{textos.estados.inactivo}</Insignia> : null}
        {estado.guardado ? <span className="sr-only" role="status">{textos.mensajes.areaPedidoGuardada}</span> : null}
        <Boton variante="terciario" tamano="compacto" icono={<Pencil className="size-4" />} onClick={() => setEditando(true)}>
          {textos.botones.editar}
        </Boton>
      </li>
    );
  }
  const Contenedor = area ? 'li' : 'div';
  return (
    <Contenedor className={area ? 'px-4 py-4' : 'rounded-md border border-borde p-4'}>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {area ? <input type="hidden" name="version" value={area.version} /> : null}
        <div className="grid gap-5 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
            <Entrada name="nombre" maxLength={60} defaultValue={area?.nombre ?? ''} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.queHaceArea}>
            <Selector name="funcion" defaultValue={area?.funcion ?? 'entrega'}>
              <option value="entrega">{textos.etiquetas.entregaDelDeposito}</option>
              <option value="compras">{textos.etiquetas.loCompra}</option>
            </Selector>
          </Campo>
        </div>
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 font-semibold">{textos.etiquetas.integrantes}</legend>
          <div className="grid max-h-64 gap-x-6 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {personas.map((p) => (
              <Casilla key={p.id} name="miembros" value={p.id} etiqueta={p.nombre} defaultChecked={area?.miembros.includes(p.id) ?? false} />
            ))}
          </div>
        </fieldset>
        {area ? <Casilla name="activo" value="si" etiqueta={textos.etiquetas.activo} defaultChecked={area.activo} /> : null}
        <GrupoBotones alinear="inicio">
          <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
            {textos.botones.guardar}
          </Boton>
          <Boton variante="terciario" onClick={() => setEditando(false)} disabled={enviando}>
            {textos.botones.cancelar}
          </Boton>
        </GrupoBotones>
      </form>
    </Contenedor>
  );
}
