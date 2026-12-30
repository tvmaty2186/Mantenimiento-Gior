'use client';

import { useState } from 'react';
import { HandHelping, Plus, Send, Trash2 } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Desplegable, Entrada, Selector, Ventana, textos } from '@gior/ui';
import { ElegirConAlta } from '@/componentes/crear/DesplegableConAlta';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import { CATEGORIAS_ARTICULO, type Entrega, type ItemEntrega, type ModoEntrega } from '@/lib/datos/tipos';
import { CATEGORIA_ARTICULO } from '@/componentes/estados';
import { BotonIcono } from '@/componentes/BotonIcono';
import { useEnvio } from '@/componentes/useEnvio';
import { FormularioSitio } from '../sitios/FormularioSitio';
import { guardarEntrega, type EstadoEntrega } from './acciones';

type Renglon = ItemEntrega & { clave: number };

/** En pantalla hay un solo campo (descripcion); la acción decide si son observaciones (ADR 167). */
export function FormularioEntrega({
  entrega,
  tecnicos,
  sitios,
  puedeCrearSitio = false,
  articulos,
  usaStock = false,
  depositos = [],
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
    categoria: Renglon['categoria'];
  }>;
  /** Con control de stock, la entrega en mano descuenta del depósito elegido (ADR 083). */
  usaStock?: boolean;
  depositos?: Array<{ id: string; nombre: string }>;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoEntrega>(guardarEntrega, {});
  const e = estado.errores ?? {};
  const vacio = (clave: number): Renglon => ({
    clave,
    articuloId: null,
    descripcion: null,
    observaciones: null,
    categoria: 'otro',
    cantidad: 1,
  });
  const [renglones, setRenglones] = useState<Renglon[]>(entrega?.items.map((i, clave) => ({ ...i, descripcion: i.descripcion ?? i.observaciones, clave })) ?? [vacio(0)]);
  const [siguiente, setSiguiente] = useState(renglones.length);
  const [tecnicoId, setTecnicoId] = useState(entrega?.tecnicoId ?? '');
  const [opcionesSitios, setOpcionesSitios] = useState(sitios);
  const [creandoSitio, setCreandoSitio] = useState(false);
  const [nombreSitio, setNombreSitio] = useState('');
  const [sitioId, setSitioId] = useState(entrega?.sitioId ?? (sitios.length === 1 ? sitios[0]!.id : ''));
  // Alta: por defecto se entrega en mano y el técnico confirma con su firma (ADR 083). Al editar, sigue como está.
  const [modo, setModo] = useState<ModoEntrega>(entrega?.modo ?? 'en_mano');
  const enMano = modo === 'en_mano';
  // Sin elegir, sale del que tenga (ADR 169). Con uno solo no hay nada que elegir.
  const pideDeposito = enMano && usaStock && depositos.length > 1 && renglones.some((r) => r.articuloId);
  const opcionesArticulos = articulos.map((a) => ({
    id: a.id,
    nombre: `${a.codigo} · ${a.nombre}`,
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
    <>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {entrega ? (
          <>
            <input type="hidden" name="id" value={entrega.id} />
            <input type="hidden" name="version" value={entrega.version} />
          </>
        ) : null}
        <input type="hidden" name="modo" value={modo} />
        {entrega ? null : (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-base font-semibold">{textos.etiquetas.comoSeEntrega}</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              {(['en_mano', 'retiro'] as const).map((m) => (
                <label key={m} className="flex min-h-11 cursor-pointer items-center gap-3 sm:min-h-10">
                  <input type="radio" name="modoElegido" value={m} checked={modo === m} onChange={() => setModo(m)} className="size-5 shrink-0 accent-marca" />
                  <span className="font-semibold">{m === 'en_mano' ? textos.etiquetas.enManoConfirma : textos.etiquetas.retiraEnPanol}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="grid gap-5 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.tecnico} error={e.tecnicoId}>
            <DesplegableConAlta alta="persona" name="tecnicoId" opciones={tecnicos} valor={tecnicoId ? [tecnicoId] : []} alCambiar={(ids) => setTecnicoId(ids[0] ?? '')} />
          </Campo>
          {enMano ? (
            pideDeposito ? (
              <Campo etiqueta={textos.etiquetas.saleDelDeposito} opcional ayuda={textos.pedidos.depositoSolo} error={e.depositoId}>
                <ElegirConAlta alta="deposito" name="depositoId" opciones={depositos} opcional />
              </Campo>
            ) : null
          ) : (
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
          )}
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
                <Campo etiqueta={textos.etiquetas.articuloDelStock.replace('{n}', String(n + 1))} ayuda={n === 0 ? textos.ayudas.articuloODescripcion : undefined} error={errorDe('articuloId', r.clave)}>
                  <DesplegableConAlta alta="articulo"
                    name={`articuloId-${r.clave}`}
                    opcional
                    opciones={opcionesArticulos}
                    valor={r.articuloId ? [r.articuloId] : []}
                    alCambiar={(ids) => {
                      // Elegir un artículo trae su categoría (informe de prueba 15/12).
                      const art = articulos.find((a) => a.id === ids[0]);
                      cambiar(r.clave, { articuloId: ids[0] ?? null, ...(art ? { categoria: art.categoria } : {}) });
                    }}
                  />
                </Campo>
                <Campo etiqueta={textos.etiquetas.descripcionObservaciones} opcional={!!r.articuloId} error={errorDe('descripcion', r.clave)}>
                  <Entrada
                    name={`descripcion-${r.clave}`}
                    maxLength={120}
                    value={r.descripcion ?? ''}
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
                <Campo etiqueta={etiquetaCantidad(articulos.find((a) => a.id === r.articuloId)?.unidad)} error={errorDe('cantidad', r.clave)}>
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
                {/* Con un solo renglón no hay nada que quitar: el tacho no se muestra (auditoría, hallazgo 17). */}
                <div className={renglones.length === 1 ? 'hidden' : 'flex md:pb-0.5'}>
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
          <Boton type="submit" icono={enMano && !entrega ? <HandHelping className="size-5" /> : <Send className="size-5" />} cargando={enviando}>
            {entrega ? textos.botones.guardar : enMano ? textos.botones.entregarAhora : textos.botones.crearEntrega}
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
