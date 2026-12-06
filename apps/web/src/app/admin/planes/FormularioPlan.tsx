"use client";

import { useState } from "react";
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
  Entrada,
  Selector,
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
import { crearPlanesVarios, guardarPlan, type EstadoPlan } from "./acciones";
import { destinosPlan } from "@/lib/planes-varios";

type Opcion = { id: string; nombre: string };

const NOMBRE_FRECUENCIA: Record<FrecuenciaPlan, string> = {
  diaria: "Días",
  semanal: "Semanas",
  mensual: "Meses",
  trimestral: "Trimestres",
  semestral: "Semestres",
  anual: "Años",
};

/** Alta o edición de un plan preventivo. Muestra las próximas fechas mientras se completa. */
export function FormularioPlan({
  plan,
  locales,
  equipos,
  areas,
  formularios,
  hoy,
  varios = false,
}: {
  plan?: Plan;
  locales: Opcion[];
  equipos: Array<Opcion & { localId: string; tipo?: string | null }>;
  areas: Opcion[];
  formularios: Array<Opcion & { uso?: UsoFormulario; tiposEquipo?: string[] }>;
  hoy: string;
  /** Plan en varios locales (ADR 052): elige locales y, si querés, un tipo de equipo. */
  varios?: boolean;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoPlan>(
    varios ? crearPlanesVarios : guardarPlan,
    {},
  );
  const [localesElegidos, setLocalesElegidos] = useState<string[]>([]);
  const [tipoEquipo, setTipoEquipo] = useState("");
  const tiposEquipo = [
    ...new Set(
      equipos.map((x) => x.tipo?.trim()).filter((t): t is string => !!t),
    ),
  ].sort((a, b) => a.localeCompare(b, "es"));
  const destinos = destinosPlan(localesElegidos, equipos, tipoEquipo || null);
  const e = estado.errores ?? {};
  const [localId, setLocalId] = useState(plan?.localId ?? "");
  const [equipoId, setEquipoId] = useState(plan?.equipoId ?? "");
  const [formularioId, setFormularioId] = useState(plan?.formularioId ?? "");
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
  const opcion = (f: Opcion) => (
    <option key={f.id} value={f.id}>
      {f.nombre}
    </option>
  );
  const [frecuencia, setFrecuencia] = useState<FrecuenciaPlan>(
    plan?.frecuencia ?? "mensual",
  );
  const [cada, setCada] = useState(String(plan?.cada ?? 1));
  const [inicio, setInicio] = useState(plan?.fechaInicio ?? hoy);

  const n = Number(cada);
  const valido =
    /^\d{4}-\d{2}-\d{2}$/.test(inicio) &&
    Number.isInteger(n) &&
    n >= 1 &&
    n <= 52;
  const proximas = valido
    ? [0, 1, 2].map((i) => fechaCorta(fechaPlan(inicio, frecuencia, n, i)))
    : [];

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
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
            defaultValue={plan?.titulo ?? ""}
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
            defaultValue={plan?.descripcion ?? ""}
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
                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-x-6 gap-y-1 border-t border-borde pt-2">
                  {locales.map((l) => (
                    <Casilla
                      key={l.id}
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
                <Selector
                  name="localId"
                  value={localId}
                  onChange={(ev) => {
                    setLocalId(ev.target.value);
                    setEquipoId("");
                  }}
                >
                  <option value="">—</option>
                  {locales.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nombre}
                    </option>
                  ))}
                </Selector>
              </Campo>
              <Campo
                etiqueta={textos.etiquetas.equipo}
                opcional
                error={e.equipoId}
              >
                <Selector
                  name="equipoId"
                  value={equipoId}
                  onChange={(ev) => setEquipoId(ev.target.value)}
                >
                  <option value="">—</option>
                  {equipos
                    .filter((x) => x.localId === localId)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nombre}
                      </option>
                    ))}
                </Selector>
              </Campo>
            </>
          )}
          <Campo
            etiqueta={textos.etiquetas.especialidad}
            opcional
            error={e.areaId}
          >
            <Selector name="areaId" defaultValue={plan?.areaId ?? ""}>
              <option value="">—</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </Selector>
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
            <Selector
              name="formularioId"
              value={formularioId}
              onChange={(ev) => setFormularioId(ev.target.value)}
            >
              <option value="">—</option>
              {sugeridos.length === 0 ? (
                formularios.map(opcion)
              ) : (
                <>
                  <optgroup label={textos.etiquetas.formulariosSugeridos}>
                    {sugeridos.map(opcion)}
                  </optgroup>
                  {otros.length > 0 ? (
                    <optgroup label={textos.etiquetas.otrosFormularios}>
                      {otros.map(opcion)}
                    </optgroup>
                  ) : null}
                </>
              )}
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.prioridad} error={e.prioridad}>
            <Selector
              name="prioridad"
              defaultValue={plan?.prioridad ?? "media"}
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
              defaultValue={plan?.hora ?? "09:00"}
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
              defaultValue={String(plan?.anticipacionDias ?? 7)}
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
              defaultValue={String(plan?.toleranciaDias ?? 3)}
            />
          </Campo>
        </div>
        {valido ? (
          <p className="text-texto-2" aria-live="polite">
            <strong className="text-texto">
              {textoFrecuencia(frecuencia, n)}
            </strong>
            . Primeras fechas: {proximas.join(", ")}.
          </p>
        ) : null}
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
  );
}
