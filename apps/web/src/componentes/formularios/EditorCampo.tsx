'use client';

import { useEffect, useRef, useState, type TextareaHTMLAttributes } from 'react';
import { ArrowDown, ArrowUp, Copy, GripVertical, MessageSquareText, Plus, Split, Trash2, X } from 'lucide-react';
import {
  EXTENSIONES_ARCHIVO,
  INFO_TIPO_CAMPO,
  LIMITES_FORMULARIO,
  TIPOS_CONDICIONABLES,
  nuevoId,
  type Campo as CampoFormulario,
  type Condicion,
  type ExtensionArchivo,
  type Operador,
  type TipoCampo,
} from '@gior/shared';
import { Campo, Casilla, Desplegable, Entrada, Selector, cx, textos } from '@gior/ui';
import type { ItemMenuFlotante } from '../cuadrillas/MenuFlotante';
import { BotonIcono } from '../BotonIcono';
import { BotonMenu } from './BotonMenu';
import { EntradaNumero } from './EntradaNumero';
import { Marca, MuestraPregunta } from './MuestraPregunta';
import { OPCIONES_TIPO } from './iconosTipo';
import { useArrastre } from './useArrastre';

type Opcion = { id: string; texto: string };

/** Operadores que tienen sentido según el tipo de la pregunta de la que se depende. */
function operadoresPara(ref: CampoFormulario): Operador[] {
  switch (ref.tipo) {
    case 'si_no':
      return ['igual', 'tiene_valor'];
    case 'lista':
    case 'opcion_unica':
      return ['igual', 'distinto', 'es_alguno_de', 'tiene_valor'];
    case 'opcion_multiple':
      return ['es_alguno_de', 'tiene_valor'];
    case 'medicion':
      return ['fuera_de_rango', 'igual', 'tiene_valor'];
    case 'checklist':
      return ['fuera_de_rango', 'tiene_valor'];
    default:
      return ['igual', 'distinto', 'tiene_valor'];
  }
}

const NOMBRE_OPERADOR: Record<Operador, string> = {
  igual: textos.etiquetas.opIgual,
  distinto: textos.etiquetas.opDistinto,
  es_alguno_de: textos.etiquetas.opAlgunoDe,
  tiene_valor: textos.etiquetas.opTieneValor,
  fuera_de_rango: textos.etiquetas.opFueraDeRango,
};

const valorInicial = (ref: CampoFormulario, op: Operador): Condicion['valor'] => {
  if (op === 'tiene_valor' || op === 'fuera_de_rango') return undefined;
  if (op === 'es_alguno_de') return [];
  if (ref.tipo === 'si_no') return false;
  if ('opciones' in ref.config) return ref.config.opciones[0]?.id;
  return undefined;
};

/**
 * Tarjeta abierta de una pregunta (ADR 175): el texto, el tipo al lado, sus opciones y, al pie, lo de siempre.
 * El texto de ayuda y la condición se agregan desde los tres puntos: casi nunca hacen falta.
 * `anteriores`: preguntas que están antes en el formulario (las únicas que pueden usarse en una condición).
 */
export function EditorCampo({
  campo: c,
  anteriores,
  alCambiar,
  alCambiarTipo,
  alDuplicar,
  alEliminar,
  mover,
}: {
  campo: CampoFormulario;
  anteriores: CampoFormulario[];
  alCambiar: (c: CampoFormulario) => void;
  alCambiarTipo: (t: TipoCampo) => void;
  alDuplicar: () => void;
  alEliminar: () => void;
  mover: { subir?: (() => void) | undefined; bajar?: (() => void) | undefined };
}) {
  // Cambia una clave de la configuración manteniendo el tipo exacto del campo.
  const config = (cambios: Record<string, unknown>) => {
    const nueva = { ...c.config, ...cambios } as Record<string, unknown>;
    for (const [k, v] of Object.entries(nueva)) if (v === undefined) delete nueva[k];
    alCambiar({ ...c, config: nueva } as CampoFormulario);
  };
  const [verAyuda, setVerAyuda] = useState(Boolean(c.ayuda));
  const [verCondicion, setVerCondicion] = useState(Boolean(c.condicion));
  const conAyuda = verAyuda || Boolean(c.ayuda);
  const conCondicion = verCondicion || Boolean(c.condicion);
  const nombre = c.etiqueta || textos.editor.sinTitulo;

  const menu: ItemMenuFlotante[] = [
    {
      id: 'ayuda',
      texto: conAyuda ? textos.editor.quitarAyuda : textos.editor.textoAyuda,
      icono: <MessageSquareText />,
      alElegir: () => {
        setVerAyuda(!conAyuda);
        if (conAyuda && c.ayuda !== undefined) {
          const { ayuda: _a, ...resto } = c;
          alCambiar(resto as CampoFormulario);
        }
      },
    },
    {
      id: 'condicion',
      texto: conCondicion ? textos.editor.quitarCondicion : textos.editor.condicion,
      icono: <Split />,
      alElegir: () => {
        setVerCondicion(!conCondicion);
        if (conCondicion && c.condicion) {
          const { condicion: _c, ...resto } = c;
          alCambiar(resto as CampoFormulario);
        }
      },
    },
    ...(mover.subir ? [{ id: 'subir', texto: textos.botones.subir, icono: <ArrowUp />, alElegir: mover.subir }] : []),
    ...(mover.bajar ? [{ id: 'bajar', texto: textos.botones.bajar, icono: <ArrowDown />, alElegir: mover.bajar }] : []),
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        <TextoQueCrece
          aria-label={textos.editor.pregunta}
          placeholder={textos.editor.pregunta}
          data-texto-pregunta={c.id}
          value={c.etiqueta}
          maxLength={LIMITES_FORMULARIO.etiqueta}
          alCambiar={(v) => alCambiar({ ...c, etiqueta: v })}
          className="flex-1 rounded-b-none border-0 border-b-2 border-marca bg-superficie px-4 py-3 text-lg"
        />
        <div className="shrink-0 sm:w-60 sm:pt-1.5">
          <Desplegable
            aria-label={textos.editor.tipo}
            opciones={OPCIONES_TIPO}
            valor={[c.tipo]}
            alCambiar={([t]) => t && alCambiarTipo(t as TipoCampo)}
          />
        </div>
      </div>
      {conAyuda ? (
        <Campo etiqueta={textos.etiquetas.textoAyuda} opcional>
          <Entrada
            value={c.ayuda ?? ''}
            maxLength={LIMITES_FORMULARIO.ayuda}
            onChange={(e) => {
              const { ayuda: _a, ...resto } = c;
              alCambiar((e.target.value ? { ...resto, ayuda: e.target.value } : resto) as CampoFormulario);
            }}
          />
        </Campo>
      ) : null}

      <ConfigPorTipo campo={c} config={config} />

      {conCondicion ? <EditorCondicion campo={c} anteriores={anteriores} alCambiar={alCambiar} /> : null}

      <div className="flex flex-wrap items-center justify-end gap-x-1 gap-y-2 border-t border-borde pt-2">
        <BotonIcono etiqueta={`${textos.botones.duplicar}: ${nombre}`} icono={<Copy />} className="border-transparent bg-transparent" onClick={alDuplicar} />
        <BotonIcono etiqueta={`${textos.botones.eliminar}: ${nombre}`} icono={<Trash2 />} className="border-transparent bg-transparent" onClick={alEliminar} />
        <span aria-hidden="true" className="mx-2 h-7 border-l border-borde" />
        <Interruptor etiqueta={textos.etiquetas.obligatoria} checked={c.obligatorio} alCambiar={(v) => alCambiar({ ...c, obligatorio: v })} />
        <BotonMenu etiqueta={`${textos.editor.opcionesPregunta}: ${nombre}`} titulo={nombre} items={menu} />
      </div>
    </div>
  );
}

/** Texto de varias líneas que crece solo; Enter no agrega renglones (es un título). */
export function TextoQueCrece({
  alCambiar,
  className,
  ...props
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> & { alCambiar: (v: string) => void }) {
  return (
    <textarea
      rows={1}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.preventDefault();
      }}
      onChange={(e) => alCambiar(e.target.value.replace(/\s*\n\s*/g, ' '))}
      className={cx('block w-full min-w-0 resize-none overflow-hidden rounded text-texto placeholder:text-texto-2 [field-sizing:content]', className)}
      {...props}
    />
  );
}

/** Llave de sí o no con su texto; toda la zona se puede tocar. */
function Interruptor({ etiqueta, checked, alCambiar }: { etiqueta: string; checked: boolean; alCambiar: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 px-1 font-semibold sm:min-h-10">
      {etiqueta}
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => alCambiar(e.target.checked)}
        className="relative h-6 w-11 shrink-0 cursor-pointer appearance-none rounded-full bg-borde-campo transition-colors before:absolute before:left-1 before:top-1 before:size-4 before:rounded-full before:bg-fondo before:transition-transform checked:bg-acento checked:before:translate-x-5"
      />
    </label>
  );
}

function Fila({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-end gap-5 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:basis-40">{children}</div>;
}

function Num({
  etiqueta,
  valor,
  alCambiar,
  opcional = true,
}: {
  etiqueta: string;
  valor: number | undefined;
  alCambiar: (n: number | undefined) => void;
  opcional?: boolean;
}) {
  return (
    <Campo etiqueta={etiqueta} opcional={opcional}>
      <EntradaNumero valor={valor} alCambiar={(n) => alCambiar(Number.isNaN(n) ? undefined : n)} />
    </Campo>
  );
}

function ConfigPorTipo({
  campo: c,
  config,
}: {
  campo: CampoFormulario;
  config: (cambios: Record<string, unknown>) => void;
}) {
  switch (c.tipo) {
    case 'texto_corto':
    case 'texto_largo':
      return (
        <Fila>
          <Num
            etiqueta={textos.etiquetas.maxCaracteres}
            valor={c.config.max_largo}
            opcional={false}
            alCambiar={(n) => config({ max_largo: n === undefined ? undefined : Math.round(n) })}
          />
        </Fila>
      );
    case 'numero':
      return (
        <Fila>
          <Num etiqueta={textos.etiquetas.minimo} valor={c.config.min} alCambiar={(n) => config({ min: n })} />
          <Num etiqueta={textos.etiquetas.maximo} valor={c.config.max} alCambiar={(n) => config({ max: n })} />
          <Decimales valor={c.config.decimales} alCambiar={(d) => config({ decimales: d })} />
          <Campo etiqueta={textos.etiquetas.unidad} opcional>
            <Entrada value={c.config.unidad ?? ''} maxLength={12} onChange={(e) => config({ unidad: e.target.value || undefined })} />
          </Campo>
        </Fila>
      );
    case 'medicion':
      return (
        <Fila>
          <Campo etiqueta={textos.etiquetas.unidad}>
            <Entrada value={c.config.unidad} maxLength={12} onChange={(e) => config({ unidad: e.target.value })} />
          </Campo>
          <Num etiqueta={textos.etiquetas.minimoAceptable} valor={c.config.min_ok} alCambiar={(n) => config({ min_ok: n })} />
          <Num etiqueta={textos.etiquetas.maximoAceptable} valor={c.config.max_ok} alCambiar={(n) => config({ max_ok: n })} />
          <Decimales valor={c.config.decimales} alCambiar={(d) => config({ decimales: d })} />
        </Fila>
      );
    case 'escala':
      return (
        <Fila>
          <Campo etiqueta={textos.etiquetas.escala}>
            <Selector value={c.config.max} onChange={(e) => config({ max: Number(e.target.value) })}>
              <option value={5}>1 a 5</option>
              <option value={10}>1 a 10</option>
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.textoMinimo} opcional>
            <Entrada value={c.config.etiqueta_min ?? ''} maxLength={30} onChange={(e) => config({ etiqueta_min: e.target.value || undefined })} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.textoMaximo} opcional>
            <Entrada value={c.config.etiqueta_max ?? ''} maxLength={30} onChange={(e) => config({ etiqueta_max: e.target.value || undefined })} />
          </Campo>
        </Fila>
      );
    case 'lista':
    case 'opcion_unica':
      return <EditorOpciones tipo={c.tipo} titulo={textos.etiquetas.opciones} opciones={c.config.opciones} alCambiar={(o) => config({ opciones: o })} />;
    case 'opcion_multiple':
      return (
        <>
          <EditorOpciones tipo={c.tipo} titulo={textos.etiquetas.opciones} opciones={c.config.opciones} alCambiar={(o) => config({ opciones: o })} />
          <Fila>
            <Num
              etiqueta={textos.etiquetas.minSelecciones}
              valor={c.config.min_selecciones}
              alCambiar={(n) => config({ min_selecciones: n === undefined ? undefined : Math.max(0, Math.round(n)) })}
            />
            <Num
              etiqueta={textos.etiquetas.maxSelecciones}
              valor={c.config.max_selecciones}
              alCambiar={(n) => config({ max_selecciones: n === undefined ? undefined : Math.max(1, Math.round(n)) })}
            />
          </Fila>
        </>
      );
    case 'checklist':
      return (
        <>
          <EditorOpciones tipo={c.tipo} titulo={textos.etiquetas.items} de="item" opciones={c.config.items} alCambiar={(o) => config({ items: o })} />
          <Casilla
            etiqueta={textos.etiquetas.permitirNa}
            checked={c.config.permitir_na}
            onChange={(e) => config({ permitir_na: e.target.checked })}
          />
        </>
      );
    case 'tareas_hechas':
      return (
        <>
          <p className="text-texto-2">{textos.ayudas.campoTareasHechas}</p>
          <EditorOpciones tipo={c.tipo} titulo={textos.etiquetas.tareasParaTildar} de="tarea" opciones={c.config.items} alCambiar={(o) => config({ items: o })} />
        </>
      );
    case 'archivo': {
      const ext = c.config.extensiones;
      return (
        <>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1.5 font-semibold">{textos.etiquetas.tiposArchivo}</legend>
            <div className="flex flex-wrap gap-x-6">
              {EXTENSIONES_ARCHIVO.map((x) => (
                <Casilla
                  key={x}
                  etiqueta={x.toUpperCase()}
                  checked={ext.includes(x)}
                  onChange={(e) =>
                    config({ extensiones: e.target.checked ? [...ext, x] : ext.filter((y: ExtensionArchivo) => y !== x) })
                  }
                />
              ))}
            </div>
          </fieldset>
          <Fila>
            <Num etiqueta={textos.etiquetas.maxMb} opcional={false} valor={c.config.max_mb} alCambiar={(n) => config({ max_mb: n === undefined ? undefined : Math.round(n) })} />
            <Num etiqueta={textos.etiquetas.cantidadMaxima} opcional={false} valor={c.config.max} alCambiar={(n) => config({ max: n === undefined ? undefined : Math.round(n) })} />
          </Fila>
        </>
      );
    }
    case 'imagen': {
      const origen = c.config.origen;
      return (
        <>
          <Fila>
            <Num etiqueta={textos.etiquetas.cantidadMaxima} opcional={false} valor={c.config.max} alCambiar={(n) => config({ max: n === undefined ? undefined : Math.round(n) })} />
          </Fila>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1.5 font-semibold">{textos.etiquetas.origenFoto}</legend>
            <div className="flex flex-wrap gap-x-6">
              {(
                [
                  ['camara', textos.etiquetas.camara],
                  ['galeria', textos.etiquetas.galeria],
                ] as const
              ).map(([o, t]) => (
                <Casilla
                  key={o}
                  etiqueta={t}
                  checked={origen.includes(o)}
                  onChange={(e) => config({ origen: e.target.checked ? [...origen, o] : origen.filter((y) => y !== o) })}
                />
              ))}
            </div>
          </fieldset>
        </>
      );
    }
    case 'tareas':
      return (
        <>
          <p className="text-texto-2">{textos.ayudas.campoTareas}</p>
          <Fila>
            <Num
              etiqueta={textos.etiquetas.cantidadMaxima}
              opcional={false}
              valor={c.config.max}
              alCambiar={(n) => config({ max: n === undefined ? undefined : Math.min(50, Math.max(1, Math.round(n))) })}
            />
          </Fila>
        </>
      );
    case 'equipos_local':
      return (
        <>
          <p className="text-texto-2">{textos.ayudas.campoEquiposLocal}</p>
          <Casilla
            etiqueta={textos.etiquetas.crearTicketPorEquipo}
            checked={c.config.crear_tickets}
            onChange={(e) => config({ crear_tickets: e.target.checked })}
          />
          <Casilla
            etiqueta={textos.etiquetas.marcarFueraDeServicio}
            checked={c.config.marcar_fuera_de_servicio}
            onChange={(e) => config({ marcar_fuera_de_servicio: e.target.checked })}
          />
        </>
      );
    default:
      return <MuestraPregunta campo={c} />;
  }
}

function Decimales({ valor, alCambiar }: { valor: number; alCambiar: (d: number) => void }) {
  return (
    <Campo etiqueta={textos.etiquetas.decimales}>
      <Selector value={valor} onChange={(e) => alCambiar(Number(e.target.value))}>
        {[0, 1, 2, 3, 4].map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </Selector>
    </Campo>
  );
}

const NOMBRE_OPCION = {
  opcion: { nombre: textos.etiquetas.opcion, agregar: textos.botones.agregarOpcion, max: LIMITES_FORMULARIO.opciones },
  item: { nombre: textos.etiquetas.item, agregar: textos.botones.agregarItem, max: LIMITES_FORMULARIO.itemsChecklist },
  tarea: { nombre: textos.etiquetas.tarea, agregar: textos.botones.agregarTarea, max: LIMITES_FORMULARIO.itemsChecklist },
};

/**
 * Las opciones se escriben directo en su renglón: Enter agrega la siguiente, borrar una vacía vuelve a la anterior y pegar
 * varias líneas agrega una por línea. Se ordenan arrastrando o con las flechas.
 */
function EditorOpciones({
  tipo,
  titulo,
  opciones,
  alCambiar,
  de = 'opcion',
}: {
  tipo: TipoCampo;
  titulo: string;
  opciones: Opcion[];
  alCambiar: (o: Opcion[]) => void;
  de?: keyof typeof NOMBRE_OPCION;
}) {
  const { nombre, agregar, max } = NOMBRE_OPCION[de];
  const lista = useRef<HTMLOListElement>(null);
  const [enfocar, setEnfocar] = useState<string | null>(null);
  useEffect(() => {
    if (!enfocar) return;
    lista.current?.querySelector<HTMLElement>(`[data-enfocable="${enfocar}"]`)?.focus();
    setEnfocar(null);
  }, [enfocar]);

  const agregarEn = (i: number, nuevos = ['']) => {
    const lugar = max - opciones.length;
    if (lugar <= 0) return;
    const nuevas = nuevos.slice(0, lugar).map((texto) => ({ id: nuevoId('o'), texto: texto.slice(0, LIMITES_FORMULARIO.textoOpcion) }));
    alCambiar([...opciones.slice(0, i), ...nuevas, ...opciones.slice(i)]);
    setEnfocar(nuevas.at(-1)!.id);
  };
  const quitar = (i: number) => {
    if (opciones.length === 1) return;
    alCambiar(opciones.filter((_, x) => x !== i));
    setEnfocar(opciones[i === 0 ? 1 : i - 1]!.id);
  };
  const { arrastrado, destino, empezar } = useArrastre('data-opcion', (id, d) => {
    const o = opciones.find((x) => x.id === id)!;
    const resto = opciones.filter((x) => x.id !== id);
    const i = resto.findIndex((x) => x.id === d.id) + (d.antes ? 0 : 1);
    alCambiar([...resto.slice(0, i), o, ...resto.slice(i)]);
  });
  const mover = (i: number, d: number) => {
    if (i + d < 0 || i + d >= opciones.length) return;
    const copia = [...opciones];
    const [x] = copia.splice(i, 1);
    copia.splice(i + d, 0, x!);
    alCambiar(copia);
    setEnfocar(`mango-${x!.id}`);
  };
  const marca = tipo === 'opcion_multiple' || tipo === 'tareas_hechas' ? 'cuadrada' : tipo === 'opcion_unica' ? 'redonda' : 'numero';

  return (
    <fieldset className="flex min-w-0 flex-col">
      <legend className="sr-only">{titulo}</legend>
      <ol ref={lista} data-lista-arrastre="" className="flex flex-col">
        {opciones.map((o, i) => (
          <li
            key={o.id}
            data-opcion={o.id}
            className={cx(
              'flex min-w-0 items-center border-y-2 border-transparent',
              arrastrado === o.id && 'opacity-50',
              destino?.id === o.id && (destino.antes ? 'border-t-acento' : 'border-b-acento'),
            )}
          >
            <button
              type="button"
              data-enfocable={`mango-${o.id}`}
              aria-label={textos.editor.mover.replace('{que}', `${nombre} ${i + 1}`)}
              title={textos.editor.moverAyuda}
              onPointerDown={empezar(o.id)}
              onKeyDown={(e) => {
                if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
                e.preventDefault();
                mover(i, e.key === 'ArrowUp' ? -1 : 1);
              }}
              className="-ml-2 flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded text-texto-2 hover:text-texto"
            >
              <GripVertical aria-hidden="true" className="size-4" />
            </button>
            <span aria-hidden="true" className="mx-1 inline-flex">
              <Marca tipo={marca} numero={i + 1} />
            </span>
            <input
              data-enfocable={o.id}
              aria-label={`${nombre} ${i + 1}`}
              placeholder={`${nombre} ${i + 1}`}
              value={o.texto}
              maxLength={LIMITES_FORMULARIO.textoOpcion}
              onChange={(e) => alCambiar(opciones.map((x) => (x.id === o.id ? { ...x, texto: e.target.value } : x)))}
              onFocus={(e) => {
                // El texto de fábrica ("Opción 1") se reemplaza al escribir.
                if (/^(Opción|Ítem|Tarea) \d+$/.test(o.texto)) e.currentTarget.select();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  agregarEn(i + 1);
                } else if (e.key === 'Backspace' && o.texto === '' && opciones.length > 1) {
                  e.preventDefault();
                  quitar(i);
                }
              }}
              onPaste={(e) => {
                const lineas = e.clipboardData.getData('text').split(/\r?\n/).map((t) => t.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim()).filter(Boolean);
                if (lineas.length < 2) return;
                e.preventDefault();
                // Si el renglón está vacío, la primera línea va ahí.
                if (o.texto.trim()) return agregarEn(i + 1, lineas);
                const nuevas = lineas.slice(0, max - opciones.length + 1).map((texto) => ({ id: nuevoId('o'), texto: texto.slice(0, LIMITES_FORMULARIO.textoOpcion) }));
                alCambiar([...opciones.slice(0, i), ...nuevas, ...opciones.slice(i + 1)]);
                setEnfocar(nuevas.at(-1)!.id);
              }}
              className="h-11 min-w-0 flex-1 border-0 border-b border-transparent bg-transparent px-2 text-base text-texto placeholder:text-texto-2 hover:border-borde focus:border-marca"
            />
            <BotonIcono
              etiqueta={`${textos.botones.quitar} ${nombre.toLowerCase()} ${i + 1}`}
              icono={<X />}
              className="border-transparent bg-transparent"
              disabled={opciones.length === 1}
              onClick={() => quitar(i)}
            />
          </li>
        ))}
      </ol>
      {opciones.length < max ? (
        <button
          type="button"
          onClick={() => agregarEn(opciones.length)}
          className="flex h-11 items-center gap-3 self-start rounded pl-6 pr-3 text-texto-2 hover:text-texto"
        >
          <span aria-hidden="true" className="inline-flex">
            {marca === 'numero' ? <Plus className="size-5" /> : <Marca tipo={marca} />}
          </span>
          {agregar}
        </button>
      ) : null}
    </fieldset>
  );
}

function EditorCondicion({
  campo: c,
  anteriores,
  alCambiar,
}: {
  campo: CampoFormulario;
  anteriores: CampoFormulario[];
  alCambiar: (c: CampoFormulario) => void;
}) {
  const candidatos = anteriores.filter((a) => TIPOS_CONDICIONABLES.includes(a.tipo));
  const cond = c.condicion;
  const ref = cond ? anteriores.find((a) => a.id === cond.campo) : undefined;
  const poner = (nueva: Condicion | undefined) => {
    const { condicion: _c, ...resto } = c;
    alCambiar((nueva ? { ...resto, condicion: nueva } : resto) as CampoFormulario);
  };
  const elegirRef = (refId: string) => {
    const r = candidatos.find((a) => a.id === refId);
    if (!r) return poner(undefined);
    const op = operadoresPara(r)[0]!;
    const v = valorInicial(r, op);
    poner({ campo: r.id, operador: op, accion: cond?.accion ?? 'mostrar', ...(v === undefined ? {} : { valor: v }) });
  };
  const elegirOperador = (op: Operador) => {
    if (!cond || !ref) return;
    const v = valorInicial(ref, op);
    const { valor: _v, ...resto } = cond;
    poner({ ...resto, operador: op, ...(v === undefined ? {} : { valor: v }) });
  };
  const ponerValor = (v: Condicion['valor']) => {
    if (!cond) return;
    const { valor: _v, ...resto } = cond;
    poner(v === undefined ? resto : { ...resto, valor: v });
  };

  return (
    <fieldset className="flex flex-col gap-4 rounded-lg border border-borde p-4">
      <legend className="px-1 font-semibold">{textos.etiquetas.condicion}</legend>
      <p className="text-sm text-texto-2">{textos.ayudas.condicion}</p>
      {candidatos.length === 0 && !cond ? (
        <p className="text-texto-2">{textos.mensajes.sinPreguntasAnteriores}</p>
      ) : (
        <Fila>
          <Campo etiqueta={textos.etiquetas.dependeDe}>
            <Selector value={cond?.campo ?? ''} onChange={(e) => elegirRef(e.target.value)}>
              <option value="">{textos.etiquetas.siempreVisible}</option>
              {cond && !ref ? <option value={cond.campo}>—</option> : null}
              {candidatos.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.etiqueta || INFO_TIPO_CAMPO[a.tipo].nombre}
                </option>
              ))}
            </Selector>
          </Campo>
          {cond && ref ? (
            <Campo etiqueta={textos.etiquetas.operador}>
              <Selector value={cond.operador} onChange={(e) => elegirOperador(e.target.value as Operador)}>
                {operadoresPara(ref).map((op) => (
                  <option key={op} value={op}>
                    {NOMBRE_OPERADOR[op]}
                  </option>
                ))}
              </Selector>
            </Campo>
          ) : null}
        </Fila>
      )}
      {cond && ref ? (
        <>
          <ValorCondicion cond={cond} ref_={ref} alCambiar={ponerValor} />
          <Campo etiqueta={textos.etiquetas.accion}>
            <Selector value={cond.accion} onChange={(e) => poner({ ...cond, accion: e.target.value as Condicion['accion'] })}>
              <option value="mostrar">{textos.etiquetas.accionMostrar}</option>
              <option value="obligar">{textos.etiquetas.accionObligar}</option>
            </Selector>
          </Campo>
        </>
      ) : null}
    </fieldset>
  );
}

function ValorCondicion({
  cond,
  ref_: ref,
  alCambiar,
}: {
  cond: Condicion;
  ref_: CampoFormulario;
  alCambiar: (v: Condicion['valor']) => void;
}) {
  if (cond.operador === 'tiene_valor' || cond.operador === 'fuera_de_rango') return null;
  const opciones = 'opciones' in ref.config ? ref.config.opciones : null;
  if (cond.operador === 'es_alguno_de' && opciones) {
    const elegidas = Array.isArray(cond.valor) ? cond.valor : [];
    return (
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1.5 font-semibold">{textos.etiquetas.valor}</legend>
        {opciones.map((o) => (
          <Casilla
            key={o.id}
            etiqueta={o.texto}
            checked={elegidas.includes(o.id)}
            onChange={(e) => alCambiar(e.target.checked ? [...elegidas, o.id] : elegidas.filter((x) => x !== o.id))}
          />
        ))}
      </fieldset>
    );
  }
  if (ref.tipo === 'si_no') {
    return (
      <Campo etiqueta={textos.etiquetas.valor}>
        <Selector value={cond.valor === true ? 'si' : 'no'} onChange={(e) => alCambiar(e.target.value === 'si')}>
          <option value="si">{textos.botones.si}</option>
          <option value="no">{textos.botones.no}</option>
        </Selector>
      </Campo>
    );
  }
  if (opciones) {
    return (
      <Campo etiqueta={textos.etiquetas.valor}>
        <Selector value={typeof cond.valor === 'string' ? cond.valor : ''} onChange={(e) => alCambiar(e.target.value)}>
          {opciones.map((o) => (
            <option key={o.id} value={o.id}>
              {o.texto}
            </option>
          ))}
        </Selector>
      </Campo>
    );
  }
  if (ref.tipo === 'numero' || ref.tipo === 'medicion' || ref.tipo === 'escala') {
    return (
      <Campo etiqueta={textos.etiquetas.valor}>
        <EntradaNumero
          valor={typeof cond.valor === 'number' ? cond.valor : undefined}
          alCambiar={(n) => alCambiar(n === undefined || Number.isNaN(n) ? undefined : n)}
          className="max-w-48"
        />
      </Campo>
    );
  }
  return (
    <Campo etiqueta={textos.etiquetas.valor}>
      <Entrada value={typeof cond.valor === 'string' ? cond.valor : ''} onChange={(e) => alCambiar(e.target.value)} />
    </Campo>
  );
}
