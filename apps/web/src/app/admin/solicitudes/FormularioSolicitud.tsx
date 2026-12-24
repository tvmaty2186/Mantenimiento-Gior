'use client';

import { useState } from 'react';
import { Plus, Send, Trash2 } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Entrada, Selector, textos } from '@gior/ui';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import type { ArticuloCatalogo } from '@/lib/datos/tipos';
import { Miniatura, urlFoto } from '@/componentes/foto/Miniatura';
import { BotonIcono } from '@/componentes/BotonIcono';
import { useEnvio } from '@/componentes/useEnvio';
import { crearSolicitud, type EstadoSolicitudForm } from './acciones';

interface Renglon {
  clave: number;
  articuloId: string;
  descripcion: string;
  cantidad: string;
  talle: string;
}

/** Pedido de ropa, EPP, herramientas, repuestos, insumos o compras (ADR 035). */
export function FormularioSolicitud({
  tipos,
  articulos,
  stock,
  personas,
  locales,
  yo,
}: {
  /** Tipos de pedido activos (ADR 096). */
  tipos: Array<{ id: string; nombre: string; requiereLocal: boolean }>;
  articulos: ArticuloCatalogo[];
  /** Stock total por artículo; solo si quien pide puede ver el stock. */
  stock?: Record<string, number> | undefined;
  /** Vacío: solo puede pedir para sí. */
  personas: Array<{ id: string; nombre: string }>;
  locales: Array<{ id: string; nombre: string }>;
  yo: string;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(crearSolicitud, {});
  const e = estado.errores ?? {};
  const vacio = (clave: number): Renglon => ({
    clave,
    articuloId: '',
    descripcion: '',
    cantidad: '1',
    talle: '',
  });
  const [renglones, setRenglones] = useState<Renglon[]>([vacio(0)]);
  const [siguiente, setSiguiente] = useState(1);
  const [paraId, setParaId] = useState(yo);
  const [localId, setLocalId] = useState('');
  const [tipoId, setTipoId] = useState(tipos.length === 1 ? tipos[0]!.id : '');
  // El error de "qué tipo de pedido" se va apenas se elige uno (informe del 15/12).
  const [tipoTocado, setTipoTocado] = useState(false);
  const llevaLocal = tipos.find((t) => t.id === tipoId)?.requiereLocal ?? false;
  const opcionesArticulos = articulos.map((a) => ({
    id: a.id,
    nombre: `${a.codigo} · ${a.nombre}`,
    ...(a.fotoId ? { imagen: urlFoto(a.fotoId) } : {}),
    ...(stock ? { motivos: [`${textos.etiquetas.enStock}: ${(stock[a.id] ?? 0).toLocaleString('es-AR')} ${a.unidad}`] } : {}),
  }));
  // Al corregir un renglón se borran sus carteles rojos del último envío (si no, parecía trabado – informe 19/12).
  const [corregidos, setCorregidos] = useState<{ de: unknown; claves: number[] }>({ de: null, claves: [] });
  const errorDe = (campo: string, clave: number) =>
    corregidos.de === estado && corregidos.claves.includes(clave) ? undefined : e[`${campo}-${clave}`];
  const cambiar = (clave: number, cambios: Partial<Renglon>) => {
    setCorregidos((c) => ({ de: estado, claves: c.de === estado ? [...c.claves, clave] : [clave] }));
    setRenglones((rs) => rs.map((r) => (r.clave === clave ? { ...r, ...cambios } : r)));
  };

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-3">
        <Campo etiqueta={textos.etiquetas.tipoSolicitud} error={tipoTocado && tipoId ? undefined : e.tipoId}>
          <Selector name="tipoId" value={tipoId} onChange={(ev) => {
              setTipoId(ev.target.value);
              setTipoTocado(true);
            }}>
            <option value="">—</option>
            {tipos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        {personas.length > 0 ? (
          <Campo etiqueta={textos.etiquetas.paraQuien} error={e.paraId}>
            <DesplegableConAlta alta="persona" name="paraId" opciones={personas} valor={paraId ? [paraId] : []} alCambiar={(ids) => setParaId(ids[0] ?? paraId)} />
          </Campo>
        ) : null}
        <Campo etiqueta={textos.etiquetas.local} opcional={!llevaLocal} error={e.localId}>
          <DesplegableConAlta alta="local" name="localId" opcional={!llevaLocal} opciones={locales} valor={localId ? [localId] : []} alCambiar={(ids) => setLocalId(ids[0] ?? '')} />
        </Campo>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-xl font-semibold">{textos.etiquetas.queSePide}</legend>
        <p className="text-texto-2">{textos.ayudas.renglonSolicitud}</p>
        <ol className="flex flex-col gap-4">
          {renglones.map((r, n) => {
            const foto = articulos.find((a) => a.id === r.articuloId)?.fotoId;
            return (
            <li
              key={r.clave}
              className="grid items-end gap-3 rounded border border-borde p-3 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
            >
              <input type="hidden" name="renglon" value={r.clave} />
              {foto ? <Miniatura fotoId={foto} className="size-24 md:col-span-full" /> : null}
              <Campo etiqueta={`${textos.etiquetas.articulo} ${n + 1}`} opcional error={errorDe('articuloId', r.clave)}>
                <DesplegableConAlta alta="articulo"
                  name={`articuloId-${r.clave}`}
                  opcional
                  opciones={opcionesArticulos}
                  valor={r.articuloId ? [r.articuloId] : []}
                  alCambiar={(ids) => cambiar(r.clave, { articuloId: ids[0] ?? '' })}
                />
              </Campo>
              <Campo etiqueta={textos.etiquetas.descripcion} opcional={!!r.articuloId} error={errorDe('descripcion', r.clave)}>
                <Entrada
                  name={`descripcion-${r.clave}`}
                  maxLength={120}
                  disabled={!!r.articuloId}
                  value={r.articuloId ? '' : r.descripcion}
                  onChange={(ev) => cambiar(r.clave, { descripcion: ev.target.value })}
                />
              </Campo>
              <Campo etiqueta={etiquetaCantidad(articulos.find((a) => a.id === r.articuloId)?.unidad)} error={errorDe('cantidad', r.clave)}>
                <Entrada
                  name={`cantidad-${r.clave}`}
                  inputMode="decimal"
                  value={r.cantidad}
                  onChange={(ev) => cambiar(r.clave, { cantidad: ev.target.value })}
                />
              </Campo>
              <Campo etiqueta={textos.etiquetas.talle} opcional error={errorDe('talle', r.clave)}>
                <Entrada name={`talle-${r.clave}`} maxLength={10} value={r.talle} onChange={(ev) => cambiar(r.clave, { talle: ev.target.value })} />
              </Campo>
              <div className="flex md:pb-0.5">
                <BotonIcono
                  etiqueta={`${textos.botones.quitar} ${n + 1}`}
                  icono={<Trash2 className="size-5" />}
                  peligro
                  disabled={renglones.length === 1}
                  onClick={() => setRenglones((rs) => rs.filter((x) => x.clave !== r.clave))}
                />
              </div>
            </li>
            );
          })}
        </ol>
        <div>
          <Boton
            type="button"
            variante="secundario"
            icono={<Plus className="size-5" />}
            disabled={renglones.length >= 30}
            onClick={() => {
              setRenglones((rs) => [...rs, vacio(siguiente)]);
              setSiguiente((x) => x + 1);
            }}
          >
            {textos.botones.agregarRenglon}
          </Boton>
        </div>
      </fieldset>

      <Campo etiqueta={textos.etiquetas.motivo} opcional error={e.motivo}>
        <AreaTexto name="motivo" maxLength={500} />
      </Campo>
      <Casilla name="urgente" value="si" etiqueta={textos.etiquetas.esUrgente} />
      <div>
        <Boton type="submit" icono={<Send className="size-5" />} cargando={enviando}>
          {textos.botones.enviarSolicitud}
        </Boton>
      </div>
    </form>
  );
}

/** "Cantidad (caja)": la unidad del artículo a la vista, para no pedir cajas cuando se querían pares. */
function etiquetaCantidad(unidad?: string) {
  return unidad ? `${textos.etiquetas.cantidad} (${unidad})` : textos.etiquetas.cantidad;
}
