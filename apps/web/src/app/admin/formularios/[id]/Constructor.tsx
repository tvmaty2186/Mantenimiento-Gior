'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { ArrowDown, ArrowUp, Copy, Eye, Pencil, Plus, Save, Send, Trash2, Archive, RotateCcw, Monitor, Smartphone, Check } from 'lucide-react';
import {
  INFO_TIPO_CAMPO,
  NOMBRE_GRUPO_TIPO,
  TIPOS_CAMPO,
  duplicarCampo,
  nuevoCampo,
  nuevoId,
  todosLosCampos,
  validarDefinicion,
  validarRespuesta,
  type Campo as CampoFormulario,
  type DefinicionFormulario,
  type GrupoTipo,
  type ProblemaDefinicion,
  type Seccion,
  type TipoCampo,
  type Valores,
} from '@gior/shared';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Entrada, GrupoBotones, Insignia, Selector, cx, textos } from '@gior/ui';
import { USOS_FORMULARIO, type Formulario, type UsoFormulario } from '@/lib/datos/tipos';
import { ESTADO_FORMULARIO, TEXTO_USO } from '@/componentes/estados';
import { BotonIcono } from '@/componentes/BotonIcono';
import { EditorCampo } from '@/componentes/formularios/EditorCampo';
import { VistaFormulario } from '@/componentes/formularios/VistaFormulario';
import { archivarFormulario, duplicarFormulario, guardarFormulario, publicarFormulario } from '../acciones';

type Aviso = { tono: 'exito' | 'peligro' | 'info'; texto: string } | null;

const GRUPOS: GrupoTipo[] = ['texto', 'opciones', 'numeros', 'fechas', 'adjuntos', 'especiales'];

export function Constructor({
  formulario,
  areas,
  tiposEquipo = [],
  puedeEditar,
  puedePublicar,
}: {
  formulario: Formulario;
  areas: Array<{ id: string; nombre: string }>;
  /** Tipos de equipo cargados en la empresa (para "Para qué se usa"). */
  tiposEquipo?: string[];
  puedeEditar: boolean;
  puedePublicar: boolean;
}) {
  const [datos, setDatos] = useState({
    nombre: formulario.nombre,
    descripcion: formulario.descripcion ?? '',
    areaId: formulario.areaId ?? '',
    uso: formulario.uso ?? 'general',
    tiposEquipo: formulario.tiposEquipo ?? [],
  });
  const [def, setDef] = useState<DefinicionFormulario>(formulario.borrador);
  const tiposDisponibles = useMemo(
    () => [...new Set([...tiposEquipo, ...datos.tiposEquipo])].sort((x, y) => x.localeCompare(y, 'es')),
    [tiposEquipo, datos.tiposEquipo],
  );
  const [version, setVersion] = useState(formulario.version);
  const [guardado, setGuardado] = useState(() => JSON.stringify({ datos, def }));
  const [modo, setModo] = useState<'editar' | 'vista'>(puedeEditar ? 'editar' : 'vista');
  const [abierto, setAbierto] = useState<string | null>(null);
  const [eligiendoTipo, setEligiendoTipo] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [intento, setIntento] = useState(false);
  const [erroresDatos, setErroresDatos] = useState<Record<string, string>>({});
  const [problemasServidor, setProblemasServidor] = useState<ProblemaDefinicion[]>([]);
  const [pendiente, iniciar] = useTransition();
  const [accion, setAccion] = useState<string | null>(null);

  // La página se recarga después de publicar o archivar: se toma la versión nueva del registro.
  useEffect(() => setVersion(formulario.version), [formulario.version]);

  const sucio = JSON.stringify({ datos, def }) !== guardado;
  useEffect(() => {
    if (!sucio) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [sucio]);

  const validacion = useMemo(() => validarDefinicion(def), [def]);
  const problemas = intento ? (validacion.ok ? problemasServidor : validacion.problemas) : [];
  const problemasDe = (ref: string) => problemas.filter((p) => p.ref === ref);
  const sinRef = problemas.filter((p) => !p.ref || !idsConocidos(def).has(p.ref));

  // ------------------------------------------------------------------ cambios en la definición
  const cambiarSecciones = (f: (s: Seccion[]) => Seccion[]) => setDef((d) => ({ ...d, secciones: f(d.secciones) }));
  const cambiarCampo = (c: CampoFormulario) =>
    cambiarSecciones((ss) => ss.map((s) => ({ ...s, campos: s.campos.map((x) => (x.id === c.id ? c : x)) })));

  const agregarCampo = (seccionId: string, tipo: TipoCampo) => {
    const c = nuevoCampo(tipo, INFO_TIPO_CAMPO[tipo].nombre);
    cambiarSecciones((ss) => ss.map((s) => (s.id === seccionId ? { ...s, campos: [...s.campos, c] } : s)));
    setEligiendoTipo(null);
    setAbierto(c.id);
  };

  const duplicar = (c: CampoFormulario) => {
    const copia = duplicarCampo(c);
    cambiarSecciones((ss) =>
      ss.map((s) => {
        const i = s.campos.findIndex((x) => x.id === c.id);
        return i < 0 ? s : { ...s, campos: [...s.campos.slice(0, i + 1), copia, ...s.campos.slice(i + 1)] };
      }),
    );
    setAbierto(copia.id);
  };

  // Al eliminar una pregunta, también se quitan las condiciones que dependían de ella.
  const eliminar = (id: string) =>
    cambiarSecciones((ss) =>
      ss.map((s) => ({
        ...s,
        campos: s.campos
          .filter((x) => x.id !== id)
          .map((x) => {
            if (x.condicion?.campo !== id) return x;
            const { condicion: _c, ...resto } = x;
            return resto as CampoFormulario;
          }),
      })),
    );

  // Sube o baja una pregunta; en el borde de una sección pasa a la sección vecina.
  const moverCampo = (id: string, d: -1 | 1) =>
    cambiarSecciones((ss) => {
      const copia = ss.map((s) => ({ ...s, campos: [...s.campos] }));
      const si = copia.findIndex((s) => s.campos.some((c) => c.id === id));
      const sec = copia[si]!;
      const ci = sec.campos.findIndex((c) => c.id === id);
      const [c] = sec.campos.splice(ci, 1);
      const destino = ci + d;
      if (destino >= 0 && destino <= sec.campos.length && !(d === 1 && ci === sec.campos.length)) {
        sec.campos.splice(destino, 0, c!);
      } else if (d === -1) {
        copia[si - 1]!.campos.push(c!);
      } else {
        copia[si + 1]!.campos.unshift(c!);
      }
      return copia;
    });

  const moverSeccion = (i: number, d: -1 | 1) =>
    cambiarSecciones((ss) => {
      const copia = [...ss];
      const [s] = copia.splice(i, 1);
      copia.splice(i + d, 0, s!);
      return copia;
    });

  const agregarSeccion = () =>
    cambiarSecciones((ss) => [...ss, { id: nuevoId('s'), titulo: `Sección ${ss.length + 1}`, campos: [] }]);

  const eliminarSeccion = (id: string) => {
    const quitados = new Set(def.secciones.find((s) => s.id === id)?.campos.map((c) => c.id));
    cambiarSecciones((ss) =>
      ss
        .filter((s) => s.id !== id)
        .map((s) => ({
          ...s,
          campos: s.campos.map((x) => {
            if (!x.condicion || !quitados.has(x.condicion.campo)) return x;
            const { condicion: _c, ...resto } = x;
            return resto as CampoFormulario;
          }),
        })),
    );
  };

  // ------------------------------------------------------------------ acciones con el servidor
  const ejecutar = (nombre: string, f: () => Promise<void>) => {
    setAccion(nombre);
    setAviso(null);
    iniciar(async () => {
      await f();
      setAccion(null);
    });
  };

  const guardar = () => {
    setIntento(true);
    setProblemasServidor([]);
    setErroresDatos({});
    if (!validacion.ok) {
      setAviso({ tono: 'peligro', texto: textos.mensajes.corregirDefinicion });
      return;
    }
    ejecutar('guardar', async () => {
      const r = await guardarFormulario({ id: formulario.id, version, datos, definicion: def });
      if (r.ok) {
        setVersion(r.version ?? version + 1);
        setGuardado(JSON.stringify({ datos, def }));
        setIntento(false);
        setAviso({ tono: 'exito', texto: textos.mensajes.formularioGuardado });
      } else {
        setErroresDatos(r.errores ?? {});
        setProblemasServidor(r.problemas ?? []);
        setAviso({ tono: 'peligro', texto: r.mensaje });
      }
    });
  };

  const publicar = () =>
    ejecutar('publicar', async () => {
      const r = await publicarFormulario(formulario.id, version);
      if (r.ok) setAviso({ tono: 'exito', texto: `${textos.mensajes.formularioPublicado} ${r.numero}.` });
      else {
        if (r.problemas) {
          setIntento(true);
          setProblemasServidor(r.problemas);
        }
        setAviso({ tono: 'peligro', texto: r.mensaje });
      }
    });

  const archivar = (archivarlo: boolean) =>
    ejecutar('archivar', async () => {
      const r = await archivarFormulario(formulario.id, version, archivarlo);
      setAviso(
        r.ok
          ? { tono: 'exito', texto: archivarlo ? textos.mensajes.formularioArchivado : textos.mensajes.formularioReactivado }
          : { tono: 'peligro', texto: r.mensaje },
      );
    });

  const duplicarTodo = () =>
    ejecutar('duplicar', async () => {
      const r = await duplicarFormulario(formulario.id);
      if (r && !r.ok) setAviso({ tono: 'peligro', texto: r.mensaje });
    });

  const estado = ESTADO_FORMULARIO[formulario.estado];
  const campos = todosLosCampos(def);
  const archivado = formulario.estado === 'archivado';
  const puedePublicarAhora =
    puedePublicar && !archivado && !sucio && campos.length > 0 && (formulario.estado !== 'publicado' || formulario.cambiosSinPublicar);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Insignia tono={estado.tono}>{estado.texto}</Insignia>
        {formulario.versionPublicada ? (
          <span className="text-texto-2">
            {textos.etiquetas.version} {formulario.versionPublicada}
          </span>
        ) : null}
        {formulario.estado === 'publicado' && formulario.cambiosSinPublicar ? (
          <Insignia tono="info">{textos.estados.conCambios}</Insignia>
        ) : null}
        {sucio ? <span className="font-semibold text-alerta">{textos.mensajes.cambiosSinGuardar}</span> : null}
      </div>

      {archivado ? <Alerta tono="alerta">{textos.mensajes.archivadoAviso}</Alerta> : null}
      {aviso ? <Alerta tono={aviso.tono}>{aviso.texto}</Alerta> : null}
      {sinRef.length > 0 || (intento && problemas.length > 0) ? (
        <Alerta tono="peligro">
          <p className="font-semibold">{textos.titulos.corregir}</p>
          <ul className="mt-1 list-disc pl-5">
            {problemas.map((p, i) => (
              <li key={i}>{p.mensaje}</li>
            ))}
          </ul>
        </Alerta>
      ) : null}

      {puedeEditar || puedePublicar ? (
        <GrupoBotones alinear="inicio">
          {puedeEditar ? (
            <Boton icono={<Save className="size-5" />} onClick={guardar} disabled={!sucio || pendiente} cargando={accion === 'guardar'}>
              {textos.botones.guardarBorrador}
            </Boton>
          ) : null}
          {puedePublicar && !archivado ? (
            <Boton
              variante="secundario"
              icono={<Send className="size-5" />}
              onClick={publicar}
              disabled={!puedePublicarAhora || pendiente}
              cargando={accion === 'publicar'}
              aria-describedby="ayuda-publicar"
            >
              {textos.botones.publicar}
            </Boton>
          ) : null}
          {puedeEditar ? (
            <Boton variante="secundario" icono={<Copy className="size-5" />} onClick={duplicarTodo} disabled={pendiente} cargando={accion === 'duplicar'}>
              {textos.botones.duplicar}
            </Boton>
          ) : null}
          {puedePublicar ? (
            <Boton
              variante="terciario"
              icono={archivado ? <RotateCcw className="size-5" /> : <Archive className="size-5" />}
              onClick={() => archivar(!archivado)}
              disabled={pendiente || sucio}
              cargando={accion === 'archivar'}
            >
              {archivado ? textos.botones.reactivar : textos.botones.archivar}
            </Boton>
          ) : null}
        </GrupoBotones>
      ) : null}
      {puedePublicar && !archivado ? (
        <p id="ayuda-publicar" className="-mt-3 text-sm text-texto-2">
          {sucio ? textos.mensajes.guardaAntesDePublicar : textos.ayudas.publicar}
        </p>
      ) : null}

      {puedeEditar ? (
        <div role="group" aria-label="Modo" className="flex flex-wrap gap-2">
          <Boton
            variante={modo === 'editar' ? 'principal' : 'secundario'}
            tamano="compacto"
            icono={<Pencil className="size-5" />}
            aria-pressed={modo === 'editar'}
            onClick={() => setModo('editar')}
          >
            {textos.botones.editarPreguntas}
          </Boton>
          <Boton
            variante={modo === 'vista' ? 'principal' : 'secundario'}
            tamano="compacto"
            icono={<Eye className="size-5" />}
            aria-pressed={modo === 'vista'}
            onClick={() => setModo('vista')}
          >
            {textos.botones.vistaPrevia}
          </Boton>
        </div>
      ) : null}

      {modo === 'vista' ? (
        <VistaPrevia definicion={def} />
      ) : (
        <>
          <section aria-labelledby="datos-generales" className="flex flex-col gap-5 hoja p-5">
            <h2 id="datos-generales" className="text-xl font-semibold">{textos.titulos.datosFormulario}</h2>
            <Campo etiqueta={textos.etiquetas.nombre} error={erroresDatos.nombre}>
              <Entrada value={datos.nombre} maxLength={120} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.descripcion} error={erroresDatos.descripcion} opcional>
              <AreaTexto value={datos.descripcion} maxLength={500} onChange={(e) => setDatos({ ...datos, descripcion: e.target.value })} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.area} error={erroresDatos.areaId} opcional>
              <Selector value={datos.areaId} onChange={(e) => setDatos({ ...datos, areaId: e.target.value })}>
                <option value="">—</option>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre}
                  </option>
                ))}
              </Selector>
            </Campo>
            <Campo etiqueta={textos.etiquetas.usoFormulario} ayuda={textos.ayudas.usoFormulario}>
              <Selector value={datos.uso} onChange={(e) => setDatos({ ...datos, uso: e.target.value as UsoFormulario })}>
                {USOS_FORMULARIO.map((u) => (
                  <option key={u} value={u}>
                    {TEXTO_USO[u]}
                  </option>
                ))}
              </Selector>
            </Campo>
            {datos.uso === 'equipo' ? (
              <fieldset className="flex flex-col gap-1">
                <legend className="mb-1.5 font-semibold">{textos.etiquetas.tiposEquipo}</legend>
                {erroresDatos.tiposEquipo ? <p className="text-peligro">{erroresDatos.tiposEquipo}</p> : null}
                {tiposDisponibles.length === 0 ? (
                  <p className="text-texto-2">{textos.mensajes.sinTiposEquipo}</p>
                ) : (
                  <div className="flex flex-wrap gap-x-6 gap-y-1">
                    {tiposDisponibles.map((t) => (
                      <Casilla
                        key={t}
                        etiqueta={t}
                        checked={datos.tiposEquipo.includes(t)}
                        onChange={(e) =>
                          setDatos({
                            ...datos,
                            tiposEquipo: e.target.checked ? [...datos.tiposEquipo, t] : datos.tiposEquipo.filter((x) => x !== t),
                          })
                        }
                      />
                    ))}
                  </div>
                )}
              </fieldset>
            ) : null}
          </section>

          {def.secciones.map((s, si) => {
            const anterioresSeccion = def.secciones.slice(0, si).flatMap((x) => x.campos);
            return (
              <section
                key={s.id}
                aria-label={s.titulo || `Sección ${si + 1}`}
                className={cx(
                  'flex flex-col gap-4 rounded-md border bg-fondo p-5 shadow-sm',
                  problemasDe(s.id).length > 0 ? 'border-2 border-peligro' : 'border-borde',
                )}
              >
                <div className="flex flex-wrap items-end gap-3">
                  <Campo etiqueta={`${textos.etiquetas.tituloSeccion} ${si + 1}`} className="min-w-0 flex-1 basis-56" error={problemasDe(s.id)[0]?.mensaje}>
                    <Entrada
                      value={s.titulo}
                      maxLength={80}
                      onChange={(e) => cambiarSecciones((ss) => ss.map((x) => (x.id === s.id ? { ...x, titulo: e.target.value } : x)))}
                    />
                  </Campo>
                  <div className="flex gap-2">
                    <BotonIcono etiqueta={`${textos.botones.subir} sección ${si + 1}`} icono={<ArrowUp />} disabled={si === 0} onClick={() => moverSeccion(si, -1)} />
                    <BotonIcono
                      etiqueta={`${textos.botones.bajar} sección ${si + 1}`}
                      icono={<ArrowDown />}
                      disabled={si === def.secciones.length - 1}
                      onClick={() => moverSeccion(si, 1)}
                    />
                    <BotonIcono
                      etiqueta={`${textos.botones.eliminar} sección ${si + 1}`}
                      icono={<Trash2 />}
                      peligro
                      disabled={def.secciones.length === 1}
                      onClick={() => eliminarSeccion(s.id)}
                    />
                  </div>
                </div>

                {s.campos.length === 0 ? <p className="text-texto-2">{textos.mensajes.seccionVacia}</p> : null}
                <ol className="flex flex-col gap-3">
                  {s.campos.map((c, ci) => {
                    const posicion = campos.findIndex((x) => x.id === c.id);
                    const anteriores = [...anterioresSeccion, ...s.campos.slice(0, ci)];
                    const suyos = problemasDe(c.id);
                    const editando = abierto === c.id;
                    const titulo = c.etiqueta || INFO_TIPO_CAMPO[c.tipo].nombre;
                    return (
                      <li
                        key={c.id}
                        className={cx('rounded-lg border bg-fondo p-4', suyos.length > 0 ? 'border-2 border-peligro' : 'border-borde')}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
                            <span className="font-semibold [overflow-wrap:anywhere]">
                              {posicion + 1}. {titulo}
                            </span>
                            <span className="flex flex-wrap items-center gap-2 text-sm text-texto-2">
                              <span>{INFO_TIPO_CAMPO[c.tipo].nombre}</span>
                              {c.obligatorio ? <Insignia tono="neutro">{textos.estados.obligatoria}</Insignia> : null}
                              {c.condicion ? <Insignia tono="info">{textos.estados.condicional}</Insignia> : null}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Boton
                              variante={editando ? 'principal' : 'secundario'}
                              tamano="compacto"
                              icono={editando ? <Check className="size-5" /> : <Pencil className="size-5" />}
                              aria-expanded={editando}
                              aria-controls={`editor-${c.id}`}
                              aria-label={`${editando ? textos.botones.listo : textos.botones.editar}: ${titulo}`}
                              onClick={() => setAbierto(editando ? null : c.id)}
                            >
                              {editando ? textos.botones.listo : textos.botones.editar}
                            </Boton>
                            <BotonIcono
                              etiqueta={`${textos.botones.subir}: ${titulo}`}
                              icono={<ArrowUp />}
                              disabled={posicion === 0}
                              onClick={() => moverCampo(c.id, -1)}
                            />
                            <BotonIcono
                              etiqueta={`${textos.botones.bajar}: ${titulo}`}
                              icono={<ArrowDown />}
                              disabled={posicion === campos.length - 1}
                              onClick={() => moverCampo(c.id, 1)}
                            />
                            <BotonIcono etiqueta={`${textos.botones.duplicar}: ${titulo}`} icono={<Copy />} onClick={() => duplicar(c)} />
                            <BotonIcono etiqueta={`${textos.botones.eliminar}: ${titulo}`} icono={<Trash2 />} peligro onClick={() => eliminar(c.id)} />
                          </div>
                        </div>
                        {suyos.length > 0 ? (
                          <ul className="mt-2 list-disc pl-5 text-sm font-semibold text-peligro">
                            {suyos.map((p, i) => (
                              <li key={i}>{p.mensaje}</li>
                            ))}
                          </ul>
                        ) : null}
                        {editando ? (
                          <div id={`editor-${c.id}`} className="mt-4 border-t border-borde pt-4">
                            <EditorCampo campo={c} anteriores={anteriores} alCambiar={cambiarCampo} />
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>

                {eligiendoTipo === s.id ? (
                  <div className="flex flex-col gap-4 rounded-lg border border-marca p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-lg font-semibold">{textos.titulos.elegirTipo}</h3>
                      <Boton variante="terciario" tamano="compacto" onClick={() => setEligiendoTipo(null)}>
                        {textos.botones.cancelar}
                      </Boton>
                    </div>
                    {GRUPOS.map((g) => (
                      <div key={g} className="flex flex-col gap-2">
                        <h4 className="font-semibold text-texto-2">{NOMBRE_GRUPO_TIPO[g]}</h4>
                        <div className="flex flex-wrap gap-2">
                          {TIPOS_CAMPO.filter((t) => INFO_TIPO_CAMPO[t].grupo === g).map((t) => (
                            <Boton key={t} variante="secundario" tamano="compacto" title={INFO_TIPO_CAMPO[t].descripcion} onClick={() => agregarCampo(s.id, t)}>
                              {INFO_TIPO_CAMPO[t].nombre}
                            </Boton>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div>
                    <Boton variante="secundario" icono={<Plus className="size-5" />} onClick={() => setEligiendoTipo(s.id)}>
                      {textos.botones.agregarPregunta}
                    </Boton>
                  </div>
                )}
              </section>
            );
          })}
          <div>
            <Boton variante="terciario" icono={<Plus className="size-5" />} onClick={agregarSeccion}>
              {textos.botones.agregarSeccion}
            </Boton>
          </div>
        </>
      )}
    </div>
  );
}

const idsConocidos = (d: DefinicionFormulario) => new Set([...d.secciones.map((s) => s.id), ...todosLosCampos(d).map((c) => c.id)]);

/** Vista previa con respuestas de prueba: computadora o celular, y "Probar envío". */
function VistaPrevia({ definicion }: { definicion: DefinicionFormulario }) {
  const [tamano, setTamano] = useState<'computadora' | 'celular'>('computadora');
  const [valores, setValores] = useState<Valores>({});
  const [resultado, setResultado] = useState<ReturnType<typeof validarRespuesta> | null>(null);
  const noConforme = validarRespuesta(definicion, valores, 'borrador').noConforme;
  return (
    <section aria-labelledby="vista-previa" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="vista-previa" className="text-xl font-semibold">{textos.titulos.vistaPrevia}</h2>
          <p className="text-texto-2">{textos.ayudas.vistaPrevia}</p>
        </div>
        <div role="group" aria-label={textos.titulos.vistaPrevia} className="flex flex-wrap gap-2">
          <Boton
            variante={tamano === 'computadora' ? 'principal' : 'secundario'}
            tamano="compacto"
            icono={<Monitor className="size-5" />}
            aria-pressed={tamano === 'computadora'}
            onClick={() => setTamano('computadora')}
          >
            {textos.botones.computadora}
          </Boton>
          <Boton
            variante={tamano === 'celular' ? 'principal' : 'secundario'}
            tamano="compacto"
            icono={<Smartphone className="size-5" />}
            aria-pressed={tamano === 'celular'}
            onClick={() => setTamano('celular')}
          >
            {textos.botones.celular}
          </Boton>
        </div>
      </div>
      <div
        data-prueba="vista-previa"
        className={cx(
          'w-full rounded-md border border-borde bg-fondo p-5',
          tamano === 'celular' && 'mx-auto max-w-[390px] rounded-[2rem] border-[10px] border-texto-2 p-4',
        )}
      >
        <div className="flex flex-col gap-6">
          <VistaFormulario
            definicion={definicion}
            valores={valores}
            errores={resultado?.errores ?? {}}
            alCambiar={(id, v) => {
              setValores((x) => ({ ...x, [id]: v }));
              setResultado((r) => (r ? { ...r, errores: Object.fromEntries(Object.entries(r.errores).filter(([k]) => k !== id)) } : r));
            }}
            datosDePrueba
          />
          {noConforme ? <Alerta tono="alerta">{textos.mensajes.noConforme}</Alerta> : null}
          {resultado ? (
            <Alerta tono={resultado.ok ? 'exito' : 'peligro'}>
              {resultado.ok ? textos.mensajes.envioOk : textos.mensajes.envioConErrores}
            </Alerta>
          ) : null}
          <GrupoBotones>
            <Boton
              variante="terciario"
              onClick={() => {
                setValores({});
                setResultado(null);
              }}
            >
              {textos.botones.borrarRespuestas}
            </Boton>
            <Boton icono={<Send className="size-5" />} onClick={() => setResultado(validarRespuesta(definicion, valores, 'enviar'))}>
              {textos.botones.probarEnvio}
            </Boton>
          </GrupoBotones>
        </div>
      </div>
    </section>
  );
}
