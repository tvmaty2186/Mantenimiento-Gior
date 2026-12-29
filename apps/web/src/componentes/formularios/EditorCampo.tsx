'use client';

import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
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
} from '@gior/shared';
import { Boton, Campo, Casilla, Entrada, Selector, textos } from '@gior/ui';
import { BotonIcono } from '../BotonIcono';
import { EntradaNumero } from './EntradaNumero';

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
 * Configuración de una pregunta: texto, ayuda, obligatoria, opciones propias del tipo y condición.
 * `anteriores`: preguntas que están antes en el formulario (las únicas que pueden usarse en una condición).
 */
export function EditorCampo({
  campo: c,
  anteriores,
  alCambiar,
}: {
  campo: CampoFormulario;
  anteriores: CampoFormulario[];
  alCambiar: (c: CampoFormulario) => void;
}) {
  // Cambia una clave de la configuración manteniendo el tipo exacto del campo.
  const config = (cambios: Record<string, unknown>) => {
    const nueva = { ...c.config, ...cambios } as Record<string, unknown>;
    for (const [k, v] of Object.entries(nueva)) if (v === undefined) delete nueva[k];
    alCambiar({ ...c, config: nueva } as CampoFormulario);
  };
  const id = (sufijo: string) => `editor-${c.id}-${sufijo}`;

  return (
    <div className="flex flex-col gap-5">
      <Campo etiqueta={textos.etiquetas.pregunta}>
        <Entrada
          value={c.etiqueta}
          maxLength={LIMITES_FORMULARIO.etiqueta}
          onChange={(e) => alCambiar({ ...c, etiqueta: e.target.value })}
        />
      </Campo>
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
      <Casilla
        etiqueta={textos.etiquetas.obligatoria}
        checked={c.obligatorio}
        onChange={(e) => alCambiar({ ...c, obligatorio: e.target.checked })}
      />

      <ConfigPorTipo campo={c} config={config} id={id} />

      <EditorCondicion campo={c} anteriores={anteriores} alCambiar={alCambiar} />
    </div>
  );
}

function Fila({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-start gap-5 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:basis-40">{children}</div>;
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
  id,
}: {
  campo: CampoFormulario;
  config: (cambios: Record<string, unknown>) => void;
  id: (s: string) => string;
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
      return <EditorOpciones titulo={textos.etiquetas.opciones} opciones={c.config.opciones} alCambiar={(o) => config({ opciones: o })} />;
    case 'opcion_multiple':
      return (
        <>
          <EditorOpciones titulo={textos.etiquetas.opciones} opciones={c.config.opciones} alCambiar={(o) => config({ opciones: o })} />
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
          <EditorOpciones titulo={textos.etiquetas.items} de="item" opciones={c.config.items} alCambiar={(o) => config({ items: o })} />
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
          <EditorOpciones titulo={textos.etiquetas.tareasParaTildar} de="tarea" opciones={c.config.items} alCambiar={(o) => config({ items: o })} />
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
      return <p id={id('sin-opciones')} className="text-texto-2">{textos.mensajes.sinOpcionesExtra}</p>;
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

function EditorOpciones({
  titulo,
  opciones,
  alCambiar,
  de = 'opcion',
}: {
  titulo: string;
  opciones: Opcion[];
  alCambiar: (o: Opcion[]) => void;
  de?: keyof typeof NOMBRE_OPCION;
}) {
  const { nombre, agregar, max } = NOMBRE_OPCION[de];
  const mover = (i: number, d: number) => {
    const copia = [...opciones];
    const [x] = copia.splice(i, 1);
    copia.splice(i + d, 0, x!);
    alCambiar(copia);
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 font-semibold">{titulo}</legend>
      <ol className="flex flex-col gap-2">
        {opciones.map((o, i) => (
          <li key={o.id} className="flex flex-wrap items-center gap-2">
            <Entrada
              aria-label={`${nombre} ${i + 1}`}
              value={o.texto}
              maxLength={LIMITES_FORMULARIO.textoOpcion}
              onChange={(e) => alCambiar(opciones.map((x) => (x.id === o.id ? { ...x, texto: e.target.value } : x)))}
              className="min-w-0 flex-1 basis-40"
            />
            <div className="flex gap-2">
              <BotonIcono etiqueta={`${textos.botones.subir} ${nombre.toLowerCase()} ${i + 1}`} icono={<ArrowUp />} disabled={i === 0} onClick={() => mover(i, -1)} />
              <BotonIcono
                etiqueta={`${textos.botones.bajar} ${nombre.toLowerCase()} ${i + 1}`}
                icono={<ArrowDown />}
                disabled={i === opciones.length - 1}
                onClick={() => mover(i, 1)}
              />
              <BotonIcono
                etiqueta={`${textos.botones.quitar} ${nombre.toLowerCase()} ${i + 1}`}
                icono={<X />}
                peligro
                disabled={opciones.length === 1}
                onClick={() => alCambiar(opciones.filter((x) => x.id !== o.id))}
              />
            </div>
          </li>
        ))}
      </ol>
      <div>
        <Boton
          variante="terciario"
          tamano="compacto"
          icono={<Plus className="size-5" />}
          disabled={opciones.length >= max}
          onClick={() => alCambiar([...opciones, { id: nuevoId('o'), texto: `${nombre} ${opciones.length + 1}` }])}
        >
          {agregar}
        </Boton>
      </div>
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
