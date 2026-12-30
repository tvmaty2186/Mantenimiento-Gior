'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Save } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Desplegable, Entrada, Selector, Ventana, textos } from '@gior/ui';
import type { CuadrillasDelDia } from '@gior/shared';
import { SumarCompaneros } from '@/componentes/cuadrillas/SumarCompaneros';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import { PRIORIDADES_ORDEN, type Orden, type PrioridadOrden, type UsoFormulario } from '@/lib/datos/tipos';
import { separarSugeridos } from '@/lib/sugerencias-formularios';
import { sugerirTecnicos, type ContextoSugerencia } from './sugerencias';
import type { Tecnico } from '@/lib/datos/tipos';
import { TIPOS_ATENCION, esSinHora } from '@gior/shared';
import { ATENCION, PRIORIDAD_ORDEN } from '@/componentes/estados';
import { guardarBorrador, tomarBorrador, valoresFormulario } from '@/componentes/borrador';
import { NuevaEspecialidad } from '@/componentes/NuevaEspecialidad';
import { useEnvio } from '@/componentes/useEnvio';
import { aEntradaFechaHora, inicioDia } from '@/lib/fechas';
import { rutaCrear } from '@/lib/volver';
import { crearOrden, guardarOrden, type EstadoAccion } from './acciones';

type Opcion = { id: string; nombre: string };
export type OpcionFormulario = Opcion & { uso?: UsoFormulario; tiposEquipo?: string[] };
type OpcionEquipo = Opcion & { localId: string; codigo: string; tipo?: string | null };

/** Lo cargado en "Nueva OT" mientras se crea un local o un equipo en otra pantalla (ADR 058). */
interface BorradorOrden {
  campos: Record<string, string | string[]>;
  localId: string;
  areaId: string;
  equipos: string[];
  formularios: string[];
  tecnicos?: string[];
  primero?: Primero;
}
/** Qué se eligió primero en Nueva OT (ADR 133): manda cuál de las dos listas filtra a la otra. */
type Primero = 'tecnico' | 'local' | null;
const CLAVE_BORRADOR = 'ot-nueva';
const ATAJOS_HORA = ['09:00', '14:00', '18:00'];
const VOLVER = '/admin/ordenes/nueva?borrador=1';

/**
 * Alta (con local, equipos y formularios) o edición de los datos de una OT.
 * Listas con el desplegable de ADR 058: los equipos son solo los del local elegido (filtro estricto), los
 * formularios van en Sugeridos / Otros, y desde cada lista se crea lo que falta sin perder lo cargado.
 * En Nueva OT, arriba van técnico y local, y enseguida el formulario (ADR 133): si se elige primero el técnico,
 * el local se elige solo entre los suyos; si se elige primero el local, sus técnicos van en Sugeridos.
 */
export function FormularioOrden({
  orden,
  locales = [],
  areas,
  equipos = [],
  formularios = [],
  localInicial = '',
  equipoInicial = '',
  tituloInicial = '',
  descripcionInicial = '',
  prioridadInicial,
  editable = true,
  restaurar = false,
  puedeCrearLocal = false,
  puedeCrearEquipo = false,
  puedeCrearEspecialidad = false,
  puedeCrearFormulario = false,
  formularioNuevo = '',
  asignacion,
}: {
  orden?: Orden;
  locales?: Opcion[];
  areas: Opcion[];
  equipos?: OpcionEquipo[];
  formularios?: OpcionFormulario[];
  localInicial?: string;
  equipoInicial?: string;
  /** OT correctiva que sale de las fallas de un formulario (ADR 073). */
  tituloInicial?: string;
  descripcionInicial?: string;
  prioridadInicial?: PrioridadOrden;
  editable?: boolean;
  /** Vuelve de crear un local o un equipo: recupera lo que se había cargado. */
  restaurar?: boolean;
  puedeCrearLocal?: boolean;
  puedeCrearEquipo?: boolean;
  puedeCrearEspecialidad?: boolean;
  /** Crear un formulario desde la lista (ADR 086) y volver con él elegido. */
  puedeCrearFormulario?: boolean;
  formularioNuevo?: string;
  /** Si el usuario puede asignar: técnicos con Sugeridos / Otros ya al crear la OT. */
  asignacion?: { tecnicos: Tecnico[]; turnos: ContextoSugerencia['turnos']; ordenes: ContextoSugerencia['ordenes']; /** Despacho automático: si no se elige, lo asigna el sistema. */ automatico?: boolean; /** Cuadrillas de hoy (ADR 154). */ cuadrillas?: CuadrillasDelDia | null };
}) {
  const nueva = !orden;
  const router = useRouter();
  const formulario = useRef<HTMLFormElement>(null);
  const { estado, enviar, enviando } = useEnvio<EstadoAccion>(nueva ? crearOrden : guardarOrden, {});
  const [localId, setLocalId] = useState(localInicial);
  const [areaId, setAreaId] = useState(orden?.areaId ?? '');
  const [opcionesAreas, setOpcionesAreas] = useState(areas);
  const [equiposElegidos, setEquiposElegidos] = useState<string[]>(equipoInicial ? [equipoInicial] : []);
  const [formulariosElegidos, setFormulariosElegidos] = useState<string[]>([]);
  const [tecnicosElegidos, setTecnicosElegidos] = useState<string[]>([]);
  const [primero, setPrimero] = useState<Primero>(null);
  // Fecha ("aaaa-mm-dd") y hora ("hh:mm", vacía = sin hora) de la OT (ADR 133).
  const programadaInicial = aEntradaFechaHora(orden?.programadaPara ?? null);
  const [fecha, setFecha] = useState(programadaInicial.slice(0, 10));
  const [hora, setHora] = useState(orden?.programadaPara && !esSinHora(orden.programadaPara) ? programadaInicial.slice(11, 16) : '');
  const [campos, setCampos] = useState<Record<string, string | string[]> | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const [creandoArea, setCreandoArea] = useState(false);
  const [nombreArea, setNombreArea] = useState('');
  const e = estado.errores ?? {};

  // Edición: un solo modo de guardar en toda la ficha de la OT (ADR 183): se guarda solo al cambiar, como los técnicos.
  const autoguarda = !nueva && editable;
  const firmaGuardada = useRef<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendiente, setPendiente] = useState(0);
  const programar = () => {
    if (!autoguarda) return;
    if (espera.current) clearTimeout(espera.current);
    espera.current = setTimeout(() => setPendiente((n) => n + 1), 800);
  };
  // La firma deja afuera la versión: cambia sola después de cada guardado y volvía a guardar sin fin.
  const firmaDe = (f: HTMLFormElement) => {
    const { version: _v, ...resto } = valoresFormulario(f);
    return JSON.stringify(resto);
  };
  const atendido = useRef(0);
  useEffect(() => {
    if (autoguarda && formulario.current && firmaGuardada.current === null) firmaGuardada.current = firmaDe(formulario.current);
  }, [autoguarda]);
  useEffect(() => {
    if (!pendiente || pendiente === atendido.current || enviando || !formulario.current) return;
    atendido.current = pendiente;
    const firma = firmaDe(formulario.current);
    if (firma === firmaGuardada.current) return;
    firmaGuardada.current = firma;
    formulario.current.requestSubmit();
  }, [pendiente, enviando]);
  // Los desplegables y la hora no disparan "change" en el formulario: se miran aparte.
  const primeraVez = useRef(true);
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    programar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areaId, hora]);

  // Al volver de crear un local o un equipo: lo cargado antes, más lo nuevo ya elegido.
  useEffect(() => {
    if (!restaurar) return;
    const b = tomarBorrador<BorradorOrden>(CLAVE_BORRADOR);
    if (!b) return;
    const local = localInicial || b.localId;
    setLocalId(local);
    setAreaId(b.areaId);
    setEquiposElegidos(local === b.localId ? [...new Set([...b.equipos, ...(equipoInicial ? [equipoInicial] : [])])] : []);
    setFormulariosElegidos([...new Set([...b.formularios, ...(formularioNuevo ? [formularioNuevo] : [])])]);
    setTecnicosElegidos(b.tecnicos ?? []);
    setPrimero(b.primero ?? null);
    const f = b.campos.programadaFecha;
    if (typeof f === 'string') setFecha(f);
    const h = b.campos.programadaHora;
    if (typeof h === 'string') setHora(h);
    setCampos(b.campos);
    setVuelta((v) => v + 1);
    // Solo al llegar a la pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const valor = (nombre: string, deLaOrden: string) => {
    const v = campos?.[nombre];
    return typeof v === 'string' ? v : deLaOrden;
  };

  const irACrear = (destino: string, parametros: Record<string, string> = {}) => {
    if (formulario.current) {
      guardarBorrador(CLAVE_BORRADOR, {
        campos: valoresFormulario(formulario.current),
        localId,
        areaId,
        equipos: equiposElegidos,
        formularios: formulariosElegidos,
        tecnicos: tecnicosElegidos,
        primero,
      } satisfies BorradorOrden);
    }
    router.push(rutaCrear(destino, VOLVER, parametros));
  };

  const equiposLocal = equipos.filter((x) => x.localId === localId);
  const tiposElegidos = equiposLocal.filter((x) => equiposElegidos.includes(x.id)).map((x) => x.tipo ?? '');
  const { sugeridos, otros } = separarSugeridos(formularios, tiposElegidos);
  const opcionesFormularios = sugeridos.length
    ? [
        ...sugeridos.map((f) => ({ id: f.id, nombre: f.nombre, sugerida: true })),
        ...otros.map((f) => ({ id: f.id, nombre: f.nombre, sugerida: false })),
      ]
    : formularios.map((f) => ({ id: f.id, nombre: f.nombre }));

  const opcionesTecnicos = asignacion
    ? sugerirTecnicos(asignacion.tecnicos, {
        // Para ver quién está de turno: si no tiene hora, se mira el mediodía de ese día.
        orden: { localId, areaId: areaId || null, programadaPara: fecha ? inicioDia(fecha, hora || '12:00') : null },
        areas: opcionesAreas,
        turnos: asignacion.turnos,
        ordenes: asignacion.ordenes,
        preferirLocal: true,
      }).map((t) => ({ id: t.id, nombre: t.nombre, sugerida: localId ? t.sugerida : undefined, motivos: t.motivos }))
    : [];


  // Técnico elegido primero (ADR 133): el local sale de sus locales (de todos los elegidos). Si no tiene
  // ninguno asignado, se ven todos. El local ya elegido nunca desaparece de la lista.
  const localesDeTecnicos = new Set(
    (asignacion?.tecnicos ?? []).filter((t) => tecnicosElegidos.includes(t.id)).flatMap((t) => t.locales),
  );
  const filtraLocales = primero === 'tecnico' && localesDeTecnicos.size > 0;
  const opcionesLocales = filtraLocales ? locales.filter((l) => localesDeTecnicos.has(l.id) || l.id === localId) : locales;
  const ayudaLocal = filtraLocales
    ? textos.ayudas.localesDelTecnico
    : primero === 'tecnico' && tecnicosElegidos.length > 0
      ? textos.ayudas.tecnicoSinLocales
      : undefined;

  const cambiarLocal = (nuevo: string) => {
    // Los equipos son del local: si cambia el local, se eligen de nuevo.
    if (nuevo !== localId) setEquiposElegidos([]);
    setLocalId(nuevo);
    if (!nuevo && tecnicosElegidos.length === 0) setPrimero(null);
    else if (nuevo && primero === null) setPrimero('local');
  };

  const cambiarTecnicos = (ids: string[]) => {
    setTecnicosElegidos(ids);
    if (ids.length === 0) {
      setPrimero(localId ? 'local' : null);
      return;
    }
    const ahora: Primero = primero ?? (localId ? 'local' : 'tecnico');
    setPrimero(ahora);
    // Si el técnico manda y el local elegido no es de ninguno de los elegidos, el local se elige de nuevo.
    if (ahora === 'tecnico' && localId) {
      const suyos = new Set((asignacion?.tecnicos ?? []).filter((t) => ids.includes(t.id)).flatMap((t) => t.locales));
      if (suyos.size > 0 && !suyos.has(localId)) cambiarLocal('');
    }
  };

  return (
    <>
      <form ref={formulario} onSubmit={enviar} onChange={programar} onBlur={programar} noValidate className="flex flex-col gap-5">
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {estado.ok && !autoguarda ? <Alerta tono="exito">{textos.mensajes.ordenGuardada}</Alerta> : null}
        {orden ? (
          <>
            <input type="hidden" name="id" value={orden.id} />
            <input type="hidden" name="version" value={orden.version} />
          </>
        ) : null}
        <fieldset key={vuelta} disabled={!editable} className="flex min-w-0 flex-col gap-5">
          {nueva ? (
            // Primera sección (ADR 133): técnico y local, y enseguida el formulario; los equipos dependen del local.
            <div className="grid items-start gap-5 md:grid-cols-2">
              {asignacion ? (
                <div className="flex min-w-0 flex-col gap-3">
                <Campo
                  etiqueta={textos.etiquetas.tecnicos}
                  error={e.tecnicos}
                  opcional
                  ayuda={
                    asignacion.automatico
                      ? textos.ayudas.tecnicoAutomatico
                      : tecnicosElegidos.length > 0
                        ? textos.ayudas.tecnicosAlCrear
                        : textos.ayudas.tecnicoOpcional
                  }
                >
                  <DesplegableConAlta
                    alta="persona"
                    name="tecnicos"
                    multiple
                    opciones={opcionesTecnicos}
                    valor={tecnicosElegidos}
                    alCambiar={cambiarTecnicos}
                  />
                </Campo>
                {!fecha || fecha === asignacion.cuadrillas?.fecha ? (
                  <SumarCompaneros dia={asignacion.cuadrillas ?? null} elegidos={tecnicosElegidos} alSumar={(id) => cambiarTecnicos([...tecnicosElegidos, id])} />
                ) : null}
                </div>
              ) : null}
              <Campo etiqueta={textos.etiquetas.local} error={e.localId} ayuda={ayudaLocal}>
                <Desplegable
                  name="localId"
                  opciones={opcionesLocales}
                  valor={localId ? [localId] : []}
                  alCambiar={(ids) => cambiarLocal(ids[0] ?? '')}
                  textoVacio={textos.etiquetas.elegirUna}
                  crear={puedeCrearLocal ? { texto: textos.botones.nuevoLocal, alTocar: () => irACrear('/admin/locales/nuevo') } : undefined}
                />
              </Campo>
              <Campo
                etiqueta={textos.titulos.formulariosOrden}
                error={e.formularios}
                ayuda={
                  formularios.length === 0
                    ? textos.mensajes.sinFormulariosPublicados
                    : sugeridos.length
                      ? textos.ayudas.formulariosSugeridos
                      : undefined
                }
              >
                <Desplegable
                  name="formularios"
                  multiple
                  disabled={formularios.length === 0 && !puedeCrearFormulario}
                  opciones={opcionesFormularios}
                  valor={formulariosElegidos}
                  alCambiar={setFormulariosElegidos}
                  crear={
                    puedeCrearFormulario
                      ? { texto: textos.botones.nuevoFormulario, alTocar: (buscado) => irACrear('/admin/formularios/nuevo', buscado ? { nombre: buscado } : {}) }
                      : undefined
                  }
                />
              </Campo>
              <Campo
                etiqueta={textos.titulos.equiposOrden}
                ayuda={!localId ? textos.mensajes.eligeLocalPrimero : equiposLocal.length === 0 ? textos.mensajes.sinEquiposLocal : undefined}
              >
                {/* Filtro estricto (ADR 058): solo los equipos del local elegido. */}
                <Desplegable
                  name="equipos"
                  multiple
                  disabled={!localId}
                  opciones={equiposLocal.map((x) => ({ id: x.id, nombre: `${x.codigo} · ${x.nombre}` }))}
                  valor={equiposElegidos}
                  alCambiar={setEquiposElegidos}
                  crear={
                    puedeCrearEquipo && localId
                      ? { texto: textos.botones.nuevoEquipo, alTocar: () => irACrear('/admin/equipos/nuevo', { local: localId }) }
                      : undefined
                  }
                />
              </Campo>
            </div>
          ) : null}
          <Campo etiqueta={textos.etiquetas.titulo} error={e.titulo}>
            <Entrada
              name="titulo"
              maxLength={120}
              defaultValue={valor('titulo', orden?.titulo ?? tituloInicial)}
              placeholder="Por ejemplo: Freidora no calienta"
            />
          </Campo>
          <Campo etiqueta={textos.etiquetas.descripcion} error={e.descripcion} opcional>
            <AreaTexto name="descripcion" maxLength={4000} defaultValue={valor('descripcion', orden?.descripcion ?? descripcionInicial)} />
          </Campo>
          <div className="flex flex-wrap items-start gap-5 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:basis-48">
            <Campo etiqueta={textos.etiquetas.prioridad} error={e.prioridad}>
              <Selector name="prioridad" defaultValue={valor('prioridad', orden?.prioridad ?? prioridadInicial ?? 'media')}>
                {PRIORIDADES_ORDEN.map((p) => (
                  <option key={p} value={p}>
                    {PRIORIDAD_ORDEN[p].texto}
                  </option>
                ))}
              </Selector>
            </Campo>
            <Campo etiqueta={textos.etiquetas.atencion} error={e.atencion} ayuda={textos.ayudas.atencion}>
              <Selector name="atencion" defaultValue={valor('atencion', orden?.atencion ?? 'programada')}>
                {TIPOS_ATENCION.map((a) => (
                  <option key={a} value={a}>
                    {ATENCION[a].texto}
                  </option>
                ))}
              </Selector>
            </Campo>
            <Campo etiqueta={textos.etiquetas.especialidad} error={e.areaId} opcional>
              <Desplegable
                name="areaId"
                opcional
                opciones={opcionesAreas}
                valor={areaId ? [areaId] : []}
                alCambiar={(ids) => setAreaId(ids[0] ?? '')}
                crear={
                  puedeCrearEspecialidad
                    ? {
                        texto: textos.botones.nuevaEspecialidad,
                        alTocar: (buscado) => {
                          setNombreArea(buscado);
                          setCreandoArea(true);
                        },
                      }
                    : undefined
                }
              />
            </Campo>
          </div>
          <div className="flex flex-wrap items-start gap-5 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:basis-48">
            {/* Fecha y hora por separado (ADR 133): en Nueva OT la fecha es obligatoria; la hora, no. */}
            <Campo etiqueta={textos.etiquetas.fechaProgramada} error={e.programadaPara} opcional={!nueva}>
              <Entrada
                name="programadaFecha"
                type="date"
                defaultValue={valor('programadaFecha', programadaInicial.slice(0, 10))}
                onChange={(ev) => setFecha(ev.target.value)}
              />
            </Campo>
            <div className="flex min-w-0 flex-col gap-2">
              {/* Hora con máscara hh:mm y atajos (ADR 183): antes era una lista de 96 horas. */}
              <Campo etiqueta={textos.etiquetas.horaProgramada} error={e.programadaHora} opcional ayuda={textos.ayudas.horaProgramada}>
                <Entrada name="programadaHora" type="time" value={hora} onChange={(ev) => setHora(ev.target.value)} />
              </Campo>
              {editable ? (
                <div role="group" aria-label={textos.etiquetas.atajosHora} className="flex flex-wrap gap-2">
                  {ATAJOS_HORA.map((h) => (
                    <button
                      key={h}
                      type="button"
                      aria-pressed={hora === h}
                      onClick={() => setHora(h)}
                      className="numeros inline-flex min-h-11 items-center rounded-full border border-borde px-3 text-sm hover:bg-superficie-2 sm:min-h-9 aria-pressed:border-marca aria-pressed:bg-marca-suave aria-pressed:font-semibold"
                    >
                      {h}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <Campo etiqueta={textos.etiquetas.venceEn} error={e.venceEn} opcional>
              <Entrada name="venceEn" type="datetime-local" defaultValue={valor('venceEn', aEntradaFechaHora(orden?.venceEn ?? null))} />
            </Campo>
          </div>

        </fieldset>
        {autoguarda ? (
          <p role="status" className="min-h-6 text-sm text-texto-2">
            {enviando ? textos.editor.guardando : estado.ok ? textos.editor.guardado : textos.ayudas.otSeGuardaSola}
          </p>
        ) : editable ? (
          <div>
            <Boton type="submit" icono={nueva ? <Plus className="size-5" /> : <Save className="size-5" />} cargando={enviando}>
              {nueva ? textos.botones.crearOrden : textos.botones.guardarOrden}
            </Boton>
          </div>
        ) : null}
      </form>
      {puedeCrearEspecialidad ? (
        <Ventana abierta={creandoArea} titulo={textos.botones.nuevaEspecialidad} alCerrar={() => setCreandoArea(false)}>
          <NuevaEspecialidad
            key={nombreArea}
            nombreInicial={nombreArea}
            alCancelar={() => setCreandoArea(false)}
            alCrear={(area) => {
              setOpcionesAreas((lista) => [...lista, area].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
              setAreaId(area.id);
              setCreandoArea(false);
            }}
          />
        </Ventana>
      ) : null}
    </>
  );
}
