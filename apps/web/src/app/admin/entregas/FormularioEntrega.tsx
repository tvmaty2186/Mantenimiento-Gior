'use client';

import { useState } from 'react';
import { Plus, Send, Trash2 } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Desplegable, Entrada, Selector, Ventana, textos } from '@gior/ui';
import { CATEGORIAS_ARTICULO, type Entrega, type ItemEntrega } from '@/lib/datos/tipos';
import { CATEGORIA_ARTICULO } from '@/componentes/estados';
import { BotonIcono } from '@/componentes/BotonIcono';
import { useEnvio } from '@/componentes/useEnvio';
import { FormularioSitio } from '../sitios/FormularioSitio';
import { guardarEntrega, type EstadoEntrega } from './acciones';

type Renglon = ItemEntrega & { clave: number };

export function FormularioEntrega({
  entrega,
  tecnicos,
  sitios,
  puedeCrearSitio = false,
  articulos,
}: {
  entrega?: Entrega;
  tecnicos: Array<{ id: string; nombre: string }>;
  sitios: Array<{ id: string; nombre: string }>;
  /** Con permiso de configuración: "+ Nuevo sitio" al final de "Retira en". */
  puedeCrearSitio?: boolean;
  articulos: Array<{
    id: string;
    nombre: string;
    codigo: string;
    unidad: string;
  }>;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoEntrega>(guardarEntrega, {});
  const e = estado.errores ?? {};
  const vacio = (clave: number): Renglon => ({
    clave,
    articuloId: null,
    descripcion: null,
    categoria: 'otro',
    cantidad: 1,
  });
  const [renglones, setRenglones] = useState<Renglon[]>(entrega?.items.map((i, clave) => ({ ...i, clave })) ?? [vacio(0)]);
  const [siguiente, setSiguiente] = useState(renglones.length);
  const [tecnicoId, setTecnicoId] = useState(entrega?.tecnicoId ?? '');
  const [opcionesSitios, setOpcionesSitios] = useState(sitios);
  const [creandoSitio, setCreandoSitio] = useState(false);
  const [nombreSitio, setNombreSitio] = useState('');
  const [sitioId, setSitioId] = useState(entrega?.sitioId ?? (sitios.length === 1 ? sitios[0]!.id : ''));
  const opcionesArticulos = articulos.map((a) => ({
    id: a.id,
    nombre: `${a.codigo} · ${a.nombre}`,
  }));
  const cambiar = (clave: number, cambios: Partial<Renglon>) => setRenglones((rs) => rs.map((r) => (r.clave === clave ? { ...r, ...cambios } : r)));

  return (
    <>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {entrega ? (
          <>
            <input type="hidden" name="id" value={entrega.id} />
            <input type="hidden" name="version" value={entrega.version} />
          </>
        ) : null}
        <div className="grid gap-5 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.tecnico} error={e.tecnicoId}>
            <Desplegable name="tecnicoId" opciones={tecnicos} valor={tecnicoId ? [tecnicoId] : []} alCambiar={(ids) => setTecnicoId(ids[0] ?? '')} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.retiraEn} error={e.sitioId}>
            <Desplegable
              name="sitioId"
              opciones={opcionesSitios}
              valor={sitioId ? [sitioId] : []}
              alCambiar={(ids) => setSitioId(ids[0] ?? '')}
              crear={
                puedeCrearSitio
                  ? {
                      texto: textos.botones.nuevoSitio,
                      alTocar: (buscado) => {
                        setNombreSitio(buscado);
                        setCreandoSitio(true);
                      },
                    }
                  : undefined
              }
            />
          </Campo>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1.5 text-xl font-semibold">{textos.titulos.queSeEntrega}</legend>
          <p className="text-texto-2">{textos.ayudas.renglonEntrega}</p>
          <ol className="flex flex-col gap-4">
            {renglones.map((r, n) => (
              <li
                key={r.clave}
                className="grid items-end gap-3 rounded border border-borde p-3 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
              >
                <input type="hidden" name="renglon" value={r.clave} />
                <Campo etiqueta={`${textos.etiquetas.articulo} ${n + 1}`} opcional error={e[`articuloId-${r.clave}`]}>
                  <Desplegable
                    name={`articuloId-${r.clave}`}
                    opcional
                    opciones={opcionesArticulos}
                    valor={r.articuloId ? [r.articuloId] : []}
                    alCambiar={(ids) => cambiar(r.clave, { articuloId: ids[0] ?? null })}
                  />
                </Campo>
                <Campo etiqueta={textos.etiquetas.descripcion} opcional={!!r.articuloId} error={e[`descripcion-${r.clave}`]}>
                  <Entrada
                    name={`descripcion-${r.clave}`}
                    maxLength={120}
                    disabled={!!r.articuloId}
                    value={r.articuloId ? '' : (r.descripcion ?? '')}
                    onChange={(ev) => cambiar(r.clave, { descripcion: ev.target.value })}
                  />
                </Campo>
                <Campo etiqueta={textos.etiquetas.categoria}>
                  <Selector
                    name={`categoria-${r.clave}`}
                    value={r.categoria}
                    disabled={!!r.articuloId}
                    onChange={(ev) =>
                      cambiar(r.clave, {
                        categoria: ev.target.value as Renglon['categoria'],
                      })
                    }
                  >
                    {CATEGORIAS_ARTICULO.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORIA_ARTICULO[c]}
                      </option>
                    ))}
                  </Selector>
                </Campo>
                <Campo etiqueta={etiquetaCantidad(articulos.find((a) => a.id === r.articuloId)?.unidad)} error={e[`cantidad-${r.clave}`]}>
                  <Entrada
                    name={`cantidad-${r.clave}`}
                    inputMode="decimal"
                    value={String(r.cantidad)}
                    onChange={(ev) =>
                      cambiar(r.clave, {
                        cantidad: ev.target.value as unknown as number,
                      })
                    }
                  />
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
            ))}
          </ol>
          <div>
            <Boton
              type="button"
              variante="secundario"
              icono={<Plus className="size-5" />}
              disabled={renglones.length >= 50}
              onClick={() => {
                setRenglones((rs) => [...rs, vacio(siguiente)]);
                setSiguiente((s) => s + 1);
              }}
            >
              {textos.botones.agregarRenglon}
            </Boton>
          </div>
        </fieldset>

        <Campo etiqueta={textos.etiquetas.nota} opcional error={e.nota}>
          <AreaTexto name="nota" maxLength={500} defaultValue={entrega?.nota ?? ''} />
        </Campo>
        <div>
          <Boton type="submit" icono={<Send className="size-5" />} cargando={enviando}>
            {entrega ? textos.botones.guardar : textos.botones.nuevaEntrega}
          </Boton>
        </div>
      </form>
      {puedeCrearSitio ? (
        <Ventana abierta={creandoSitio} titulo={textos.botones.nuevoSitio} alCerrar={() => setCreandoSitio(false)}>
          <FormularioSitio
            key={nombreSitio}
            enVentana={{
              nombreInicial: nombreSitio,
              alCancelar: () => setCreandoSitio(false),
              alCrear: (sitio) => {
                setOpcionesSitios((lista) => [...lista, sitio].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
                setSitioId(sitio.id);
                setCreandoSitio(false);
              },
            }}
          />
        </Ventana>
      ) : null}
    </>
  );
}

/** "Cantidad (caja)": la unidad del artículo a la vista, para no pedir cajas cuando se querían pares. */
function etiquetaCantidad(unidad?: string) {
  return unidad ? `${textos.etiquetas.cantidad} (${unidad})` : textos.etiquetas.cantidad;
}
