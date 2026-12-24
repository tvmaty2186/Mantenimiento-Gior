"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Save } from "lucide-react";
import {
  FRECUENCIAS_PLAN,
  fechaPlan,
  textoFrecuencia,
  type FrecuenciaPlan,
} from "@gior/shared";
import {
  Alerta,
  AreaTexto,
  Boton,
  Campo,
  Casilla,
  Desplegable,
  Entrada,
  Selector,
  Ventana,
  textos,
} from "@gior/ui";
import {
  PRIORIDADES_ORDEN,
  type Plan,
  type UsoFormulario,
} from "@/lib/datos/tipos";
import { separarSugeridos } from "@/lib/sugerencias-formularios";
import { PRIORIDAD_ORDEN, fechaCorta } from "@/componentes/estados";
import { useEnvio } from "@/componentes/useEnvio";
import {
  guardarBorrador,
  tomarBorrador,
  valoresFormulario,
} from "@/componentes/borrador";
import { NuevaEspecialidad } from "@/componentes/NuevaEspecialidad";
import { rutaCrear } from "@/lib/volver";
import { crearPlanesVarios, guardarPlan, type EstadoPlan } from "./acciones";
import { destinosPlan } from "@/lib/planes-varios";

type Opcion = { id: string; nombre: string };

/** Lo cargado en "Nuevo plan" mientras se crea un local o un equipo en otra pantalla (ADR 058). */
interface BorradorPlan {
  campos: Record<string, string | string[]>;
  localId: string;
  equipoId: string;
  areaId: string;
  formularioId: string;
  tecnicoId?: string;
  frecuencia: FrecuenciaPlan;
  cada: string;
  inicio: string;
}
const CLAVE_BORRADOR = "plan-nuevo";
const VOLVER = "/admin/planes/nuevo?borrador=1";

const NOMBRE_FRECUENCIA: Record<FrecuenciaPlan, string> = {
  diaria: "Días",
  semanal: "Semanas",
  mensual: "Meses",
  trimestral: "Trimestres",
  semestral: "Semestres",
  anual: "Años",
};

const sinAcentos = (v: string) =>
  v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Todas las palabras buscadas, en cualquier orden y sin acentos. */
const coincide = (nombre: string, buscado: string) =>
  sinAcentos(buscado)
    .split(/\s+/)
    .every((p) => sinAcentos(nombre).includes(p));

/**
 * Alta o edición de un plan preventivo. Muestra las próximas fechas mientras se completa.
 * Listas con el desplegable de ADR 058: equipos del local elegido, formularios en Sugeridos / Otros, y
 * "+ Nuevo local", "+ Nuevo equipo" (Guardar y volver) y "+ Nueva especialidad".
 */
export function FormularioPlan({
  plan,
  locales,
  equipos,
  areas,
  formularios,
  tecnicos = [],
  hoy,
  varios = false,
  localInicial = "",
  equipoInicial = "",
  formularioNuevo = "",
  puedeCrearFormulario = false,
  restaurar = false,
  puedeCrearLocal = false,
  puedeCrearEquipo = false,
  puedeCrearEspecialidad = false,
}: {
  plan?: Plan;
  locales: Opcion[];
  equipos: Array<Opcion & { localId: string; tipo?: string | null }>;
  areas: Opcion[];
  formularios: Array<Opcion & { uso?: UsoFormulario; tiposEquipo?: string[] }>;
  /** Técnicos de la empresa: las OT del plan salen asignadas al elegido (ADR 108). */
  tecnicos?: Opcion[];
  hoy: string;
  /** Plan en varios locales (ADR 052): elige locales y, si querés, un tipo de equipo. */
  varios?: boolean;
  localInicial?: string;
  equipoInicial?: string;
  formularioNuevo?: string;
  puedeCrearFormulario?: boolean;
  /** Vuelve de crear un local o un equipo: recupera lo que se había cargado. */
  restaurar?: boolean;
  puedeCrearLocal?: boolean;
  puedeCrearEquipo?: boolean;
  puedeCrearEspecialidad?: boolean;
}) {
  const router = useRouter();
  const formulario = useRef<HTMLFormElement>(null);
  const { estado, enviar, enviando } = useEnvio<EstadoPlan>(
    varios ? crearPlanesVarios : guardarPlan,
    {},
  );
  const [localesElegidos, setLocalesElegidos] = useState<string[]>([]);
  const [buscado, setBuscado] = useState("");
  const [tipoEquipo, setTipoEquipo] = useState("");
  const tiposEquipo = [
    ...new Set(
      equipos.map((x) => x.tipo?.trim()).filter((t): t is string => !!t),
    ),
  ].sort((a, b) => a.localeCompare(b, "es"));
  const destinos = destinosPlan(localesElegidos, equipos, tipoEquipo || null);
  const e = estado.errores ?? {};
  const [localId, setLocalId] = useState(plan?.localId ?? localInicial);
  const [equipoId, setEquipoId] = useState(plan?.equipoId ?? equipoInicial);
  const [areaId, setAreaId] = useState(plan?.areaId ?? "");
  const [opcionesAreas, setOpcionesAreas] = useState(areas);
  const [creandoArea, setCreandoArea] = useState(false);
  const [nombreArea, setNombreArea] = useState('');
  const [campos, setCampos] = useState<Record<string, string | string[]> | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const [formularioId, setFormularioId] = useState(plan?.formularioId ?? "");
  const [tecnicoId, setTecnicoId] = useState(plan?.tecnicoId ?? "");
  const equipoElegido = equipos.find(
    (x) => x.id === equipoId && x.localId === localId,
  );
  const { sugeridos, otros } = separarSugeridos(
    formularios,
    varios
      ? tipoEquipo
        ? [tipoEquipo]
        : []
      : equipoElegido
        ? [equipoElegido.tipo ?? ""]
        : [],
  );
  const opcionesFormularios = sugeridos.length
    ? [
        ...sugeridos.map((f) => ({ id: f.id, nombre: f.nombre, sugerida: true })),
        ...otros.map((f) => ({ id: f.id, nombre: f.nombre, sugerida: false })),
      ]
    : formularios.map((f) => ({ id: f.id, nombre: f.nombre }));
  const [frecuencia, setFrecuencia] = useState<FrecuenciaPlan>(
    plan?.frecuencia ?? "mensual",
  );
  const [cada, setCada] = useState(String(plan?.cada ?? 1));
  const [inicio, setInicio] = useState(plan?.fechaInicio ?? hoy);
  const [desdeRealizada, setDesdeRealizada] = useState(plan?.desdeRealizada ?? false);

  const n = Number(cada);
  const valido =
    /^\d{4}-\d{2}-\d{2}$/.test(inicio) &&
    Number.isInteger(n) &&
    n >= 1 &&
    n <= 52;
  // Al volver de crear un local o un equipo: lo cargado antes, más lo nuevo ya elegido.
  useEffect(() => {
    if (!restaurar) return;
    const b = tomarBorrador<BorradorPlan>(CLAVE_BORRADOR);
    if (!b) return;
    const local = localInicial || b.localId;
    setLocalId(local);
    setEquipoId(equipoInicial || (local === b.localId ? b.equipoId : ""));
    setAreaId(b.areaId);
    setFormularioId(formularioNuevo || b.formularioId);
    setTecnicoId(b.tecnicoId ?? "");
    setFrecuencia(b.frecuencia);
    setCada(b.cada);
    setInicio(b.inicio);
    setCampos(b.campos);
    setVuelta((v) => v + 1);
    // Solo al llegar a la pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const valor = (nombre: string, delPlan: string) => {
    const v = campos?.[nombre];
    return typeof v === "string" ? v : delPlan;
  };

  const irACrear = (destino: string, parametros: Record<string, string> = {}) => {
    if (formulario.current) {
      guardarBorrador(CLAVE_BORRADOR, {
        campos: valoresFormulario(formulario.current),
        localId,
        equipoId,
        areaId,
        formularioId,
        tecnicoId,
        frecuencia,
        cada,
        inicio,
      } satisfies BorradorPlan);
    }
    router.push(rutaCrear(destino, VOLVER, parametros));
  };
  // Crear desde la lista solo en el alta de un plan (no al editar ni en "varios locales").
  const conCrear = !plan && !varios;

  const proximas = valido
    ? [0, 1, 2].map((i) => fechaCorta(fechaPlan(inicio, frecuencia, n, i)))
    : [];

  return (
    <>
    <form
      ref={formulario}
      key={vuelta}
      onSubmit={enviar}
      noValidate
      className="flex flex-col gap-6"
    >
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {plan ? (
        <>
          <input type="hidden" name="id" value={plan.id} />
          <input type="hidden" name="version" value={plan.version} />
        </>
      ) : null}

      <section
        aria-labelledby="que-hacer"
        className="hoja flex flex-col gap-5 p-5"
      >
        <h2 id="que-hacer" className="text-xl font-semibold">
          {textos.titulos.queHacer}
        </h2>
        <Campo etiqueta={textos.etiquetas.titulo} error={e.titulo}>
          <Entrada
            name="titulo"
            maxLength={120}
            defaultValue={valor("titulo", plan?.titulo ?? "")}
          />
        </Campo>
        <Campo
          etiqueta={textos.etiquetas.descripcion}
          opcional
          error={e.descripcion}
        >
          <AreaTexto
            name="descripcion"
            maxLength={4000}
            defaultValue={valor("descripcion", plan?.descripcion ?? "")}
          />
        </Campo>
        <div className="grid gap-5 md:grid-cols-2">
          {varios ? (
            <>
              <fieldset className="flex min-w-0 flex-col gap-1 md:col-span-2">
                <legend className="mb-1.5 font-semibold">
                  {textos.etiquetas.locales}
                </legend>
                {e.locales ? <p className="text-peligro">{e.locales}</p> : null}
                <Casilla
                  etiqueta={textos.etiquetas.todosLosLocales}
                  checked={
                    localesElegidos.length === locales.length &&
                    locales.length > 0
                  }
                  onChange={(ev) =>
                    setLocalesElegidos(
                      ev.target.checked ? locales.map((l) => l.id) : [],
                    )
                  }
                />
                <Entrada
                  type="search"
                  aria-label={textos.etiquetas.buscarLocal}
                  placeholder={textos.etiquetas.buscarLocal}
                  value={buscado}
                  onChange={(ev) => setBuscado(ev.target.value)}
                  onKeyDown={(ev) => {
                    if (ev.key === "Enter") ev.preventDefault();
                  }}
                  className="sm:max-w-sm"
                />
                <p className="text-sm text-texto-2" aria-live="polite">
                  {textos.mensajes.localesElegidos
                    .replace("{n}", String(localesElegidos.length))
                    .replace("{total}", String(locales.length))}
                </p>
                <div className="grid max-h-96 grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-x-6 gap-y-1 overflow-y-auto border-t border-borde pt-2">
                  {/* Los que no coinciden se esconden, no se sacan: si estaban elegidos, siguen elegidos. */}
                  {locales.map((l) => (
                    <div key={l.id} hidden={!coincide(l.nombre, buscado)}>
                    <Casilla
                      name="locales"
                      value={l.id}
                      etiqueta={l.nombre}
                      checked={localesElegidos.includes(l.id)}
                      onChange={(ev) =>
                        setLocalesElegidos(
                          ev.target.checked
                            ? [...localesElegidos, l.id]
                            : localesElegidos.filter((x) => x !== l.id),
                        )
                      }
                    />
                    </div>
                  ))}
                </div>
              </fieldset>
              <Campo
                etiqueta={textos.etiquetas.tipoEquipo}
                opcional
                error={e.tipoEquipo}
                ayuda={textos.ayudas.planVariosTipo}
              >
                <Selector
                  name="tipoEquipo"
                  value={tipoEquipo}
                  onChange={(ev) => setTipoEquipo(ev.target.value)}
                >
                  <option value="">{textos.etiquetas.sinEquipo}</option>
                  {tiposEquipo.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Selector>
              </Campo>
            </>
          ) : (
            <>
              <Campo etiqueta={textos.etiquetas.local} error={e.localId}>
                <Desplegable
                  name="localId"
                  opciones={locales}
                  valor={localId ? [localId] : []}
                  alCambiar={(ids) => {
                    const nuevo = ids[0] ?? "";
                    // El equipo es del local: si cambia el local, se elige de nuevo.
                    if (nuevo !== localId) setEquipoId("");
                    setLocalId(nuevo);
                  }}
                  crear={
                    conCrear && puedeCrearLocal
                      ? {
                          texto: textos.botones.nuevoLocal,
                          alTocar: () => irACrear("/admin/locales/nuevo"),
                        }
                      : undefined
                  }
                />
              </Campo>
              <Campo
                etiqueta={textos.etiquetas.equipo}
                opcional
                error={e.equipoId}
              >
                {/* Filtro estricto (ADR 058): solo los equipos del local elegido. */}
                <Desplegable
                  name="equipoId"
                  opcional
                  disabled={!localId}
                  opciones={equipos.filter((x) => x.localId === localId)}
                  valor={equipoId ? [equipoId] : []}
                  alCambiar={(ids) => setEquipoId(ids[0] ?? "")}
                  crear={
                    conCrear && puedeCrearEquipo && localId
                      ? {
                          texto: textos.botones.nuevoEquipo,
                          alTocar: () =>
                            irACrear("/admin/equipos/nuevo", { local: localId }),
                        }
                      : undefined
                  }
                />
              </Campo>
            </>
          )}
          <Campo
            etiqueta={textos.etiquetas.especialidad}
            opcional
            error={e.areaId}
          >
            <Desplegable
              name="areaId"
              opcional
              opciones={opcionesAreas}
              valor={areaId ? [areaId] : []}
              alCambiar={(ids) => setAreaId(ids[0] ?? "")}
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
          <Campo
            etiqueta={textos.etiquetas.formulario}
            opcional
            error={e.formularioId}
            ayuda={
              sugeridos.length > 0
                ? textos.ayudas.formulariosSugeridos
                : undefined
            }
          >
            <Desplegable
              name="formularioId"
              opcional
              opciones={opcionesFormularios}
              valor={formularioId ? [formularioId] : []}
              alCambiar={(ids) => setFormularioId(ids[0] ?? "")}
              crear={
                conCrear && puedeCrearFormulario
                  ? {
                      texto: textos.botones.nuevoFormulario,
                      alTocar: (buscado) =>
                        irACrear("/admin/formularios/nuevo", buscado ? { nombre: buscado } : {}),
                    }
                  : undefined
              }
            />
          </Campo>
          <Campo
            etiqueta={textos.etiquetas.tecnico}
            opcional
            error={e.tecnicoId}
            ayuda={textos.ayudas.tecnicoPlan}
          >
            <Desplegable
              name="tecnicoId"
              opcional
              opciones={tecnicos}
              valor={tecnicoId ? [tecnicoId] : []}
              alCambiar={(ids) => setTecnicoId(ids[0] ?? "")}
            />
          </Campo>
          <Campo etiqueta={textos.etiquetas.prioridad} error={e.prioridad}>
            <Selector
              name="prioridad"
              defaultValue={valor("prioridad", plan?.prioridad ?? "media")}
            >
              {PRIORIDADES_ORDEN.map((p) => (
                <option key={p} value={p}>
                  {PRIORIDAD_ORDEN[p].texto}
                </option>
              ))}
            </Selector>
          </Campo>
        </div>
      </section>

      <section
        aria-labelledby="cada-cuanto"
        className="hoja flex flex-col gap-5 p-5"
      >
        <h2 id="cada-cuanto" className="text-xl font-semibold">
          {textos.titulos.cadaCuanto}
        </h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Campo etiqueta={textos.etiquetas.cada} error={e.cada}>
            <Entrada
              name="cada"
              inputMode="numeric"
              value={cada}
              onChange={(ev) => setCada(ev.target.value)}
            />
          </Campo>
          <Campo etiqueta={textos.etiquetas.frecuencia} error={e.frecuencia}>
            <Selector
              name="frecuencia"
              value={frecuencia}
              onChange={(ev) =>
                setFrecuencia(ev.target.value as FrecuenciaPlan)
              }
            >
              {FRECUENCIAS_PLAN.map((f) => (
                <option key={f} value={f}>
                  {NOMBRE_FRECUENCIA[f]}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.primeraFecha} error={e.fechaInicio}>
            <Entrada
              name="fechaInicio"
              type="date"
              value={inicio}
              onChange={(ev) => setInicio(ev.target.value)}
            />
          </Campo>
          <Campo etiqueta={textos.etiquetas.hora} error={e.hora}>
            <Entrada
              name="hora"
              type="time"
              defaultValue={valor("hora", plan?.hora ?? "09:00")}
            />
          </Campo>
          <Campo
            etiqueta={textos.etiquetas.anticipacion}
            ayuda={textos.ayudas.anticipacion}
            error={e.anticipacionDias}
          >
            <Entrada
              name="anticipacionDias"
              inputMode="numeric"
              defaultValue={valor("anticipacionDias", String(plan?.anticipacionDias ?? 7))}
            />
          </Campo>
          <Campo
            etiqueta={textos.etiquetas.tolerancia}
            ayuda={textos.ayudas.tolerancia}
            error={e.toleranciaDias}
          >
            <Entrada
              name="toleranciaDias"
              inputMode="numeric"
              defaultValue={valor("toleranciaDias", String(plan?.toleranciaDias ?? 3))}
            />
          </Campo>
        </div>
        {valido ? (
          <p className="text-texto-2" aria-live="polite">
            <strong className="text-texto">
              {textoFrecuencia(frecuencia, n)}
            </strong>
            {desdeRealizada
              ? `. Primera fecha: ${proximas[0]}. ${textos.mensajes.proximaDesdeRealizada}`
              : `. Primeras fechas: ${proximas.join(", ")}.`}
          </p>
        ) : null}
        <Casilla
          name="desdeRealizada"
          value="si"
          etiqueta={textos.etiquetas.desdeRealizada}
          ayuda={textos.ayudas.desdeRealizada}
          defaultChecked={campos ? campos.desdeRealizada === "si" : desdeRealizada}
          onChange={(ev) => setDesdeRealizada(ev.target.checked)}
        />
        {plan ? (
          <p className="text-sm text-texto-2">{textos.ayudas.cambioRegla}</p>
        ) : null}
        <Casilla
          name="activo"
          value="si"
          etiqueta={textos.etiquetas.planActivo}
          defaultChecked={plan?.activo ?? true}
        />
      </section>

      {varios ? (
        <p className="hoja p-5 font-semibold" aria-live="polite">
          {destinos.length === 1
            ? textos.mensajes.seCreaUnPlan
            : `${textos.mensajes.seCreanPlanes} ${destinos.length}`}
        </p>
      ) : null}

      <div>
        <Boton
          type="submit"
          icono={
            plan ? (
              <Save className="size-5" />
            ) : (
              <CalendarPlus className="size-5" />
            )
          }
          cargando={enviando}
        >
          {plan
            ? textos.botones.guardarPlan
            : varios
              ? textos.botones.crearPlanes
              : textos.botones.crearPlan}
        </Boton>
      </div>
    </form>
    {puedeCrearEspecialidad ? (
      <Ventana
        abierta={creandoArea}
        titulo={textos.botones.nuevaEspecialidad}
        alCerrar={() => setCreandoArea(false)}
      >
        <NuevaEspecialidad
            key={nombreArea}
            nombreInicial={nombreArea}
          alCancelar={() => setCreandoArea(false)}
          alCrear={(area) => {
            setOpcionesAreas((lista) =>
              [...lista, area].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
            );
            setAreaId(area.id);
            setCreandoArea(false);
          }}
        />
      </Ventana>
    ) : null}
    </>
  );
}
