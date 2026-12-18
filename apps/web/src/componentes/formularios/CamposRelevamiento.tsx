'use client';

import { useState } from 'react';
import { Plus, Trash2, Wrench } from 'lucide-react';
import {
  LIMITES_FORMULARIO,
  TEXTO_URGENCIA_TAREA,
  URGENCIAS_TAREA,
  nuevoId,
  type EquipoRelevado,
  type TareaRelevada,
  type UrgenciaTarea,
} from '@gior/shared';
import { Alerta, AreaTexto, Boton, Campo, Entrada, GrupoBotones, Selector, textos } from '@gior/ui';

/** Lo que necesitan las preguntas "Tareas a programar" y "Equipos del local" (ADR 114). */
export interface ContextoRelevamiento {
  equipos: Array<{ id: string; nombre: string; codigo: string }>;
  especialidades: Array<{ id: string; nombre: string }>;
  tiposEquipo: string[];
  /** Solo si quien completa puede cargar equipos en el local de la OT. */
  crearEquipo?: (nombre: string, tipo: string | null) => Promise<{ id: string; codigo: string } | { error: string }>;
}

const reemplazar = (t: string, datos: Record<string, string | number>) =>
  Object.entries(datos).reduce((x, [k, v]) => x.replaceAll(`{${k}}`, String(v)), t);

export function TareasCampo({
  nombre,
  valor,
  max,
  especialidades,
  alCambiar,
}: {
  nombre: string;
  valor: unknown;
  max: number;
  especialidades: Array<{ id: string; nombre: string }>;
  alCambiar: (v: TareaRelevada[] | undefined) => void;
}) {
  const tareas = Array.isArray(valor) ? (valor as TareaRelevada[]) : [];
  const cambiar = (i: number, cambios: Partial<TareaRelevada>) =>
    alCambiar(tareas.map((t, j) => (j === i ? { ...t, ...cambios } : t)));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-texto-2">{textos.ayudas.tareasAlEnviar}</p>
      {tareas.length === 0 ? <p className="text-texto-2">{textos.mensajes.sinTareas}</p> : null}
      <ol className="flex flex-col gap-3">
        {tareas.map((t, i) => {
          const n = reemplazar(textos.etiquetas.tareaN, { n: i + 1 });
          return (
            <li key={t.id} className="flex flex-col gap-3 rounded-lg border border-borde p-3">
              <Campo etiqueta={`${n}: ${textos.etiquetas.queHayQueHacer}`}>
                <AreaTexto
                  value={t.descripcion}
                  rows={2}
                  maxLength={LIMITES_FORMULARIO.textoTarea}
                  onChange={(e) => cambiar(i, { descripcion: e.target.value })}
                />
              </Campo>
              <div className="flex flex-wrap items-end gap-3">
                <Campo etiqueta={textos.etiquetas.especialidad} opcional className="min-w-0 flex-1 basis-48">
                  <Selector
                    value={t.especialidad_id ?? ''}
                    onChange={(e) => cambiar(i, { especialidad_id: e.target.value || null })}
                  >
                    <option value="">{textos.etiquetas.sinEspecialidad}</option>
                    {especialidades.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nombre}
                      </option>
                    ))}
                  </Selector>
                </Campo>
                <Campo etiqueta={textos.etiquetas.urgenciaTarea} className="min-w-0 basis-40">
                  <Selector value={t.urgencia} onChange={(e) => cambiar(i, { urgencia: e.target.value as UrgenciaTarea })}>
                    {URGENCIAS_TAREA.map((u) => (
                      <option key={u} value={u}>
                        {TEXTO_URGENCIA_TAREA[u]}
                      </option>
                    ))}
                  </Selector>
                </Campo>
                <Boton
                  variante="secundario"
                  tamano="compacto"
                  icono={<Trash2 className="size-4" />}
                  aria-label={`${textos.botones.quitar} ${n}`}
                  onClick={() => {
                    const resto = tareas.filter((_, j) => j !== i);
                    alCambiar(resto.length > 0 ? resto : undefined);
                  }}
                >
                  {textos.botones.quitar}
                </Boton>
              </div>
            </li>
          );
        })}
      </ol>
      {tareas.length < max ? (
        <div>
          <Boton
            variante="secundario"
            icono={<Plus className="size-5" />}
            onClick={() => alCambiar([...tareas, { id: nuevoId('t'), descripcion: '', especialidad_id: null, urgencia: 'media' }])}
          >
            {textos.botones.agregarTarea}
          </Boton>
        </div>
      ) : (
        <p className="text-texto-2">{reemplazar(textos.mensajes.maxTareas, { n: max })}</p>
      )}
    </div>
  );
}

export function EquiposLocalCampo({
  nombre,
  valor,
  contexto,
  alCambiar,
}: {
  nombre: string;
  valor: unknown;
  contexto: ContextoRelevamiento | null;
  alCambiar: (v: EquipoRelevado[] | undefined) => void;
}) {
  const [cargados, setCargados] = useState<Array<{ id: string; nombre: string; codigo: string }>>([]);
  const [abierto, setAbierto] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoTipo, setNuevoTipo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const elegidos = Array.isArray(valor) ? (valor as EquipoRelevado[]) : [];
  const equipos = [...(contexto?.equipos ?? []), ...cargados.filter((c) => !contexto?.equipos.some((e) => e.id === c.id))];
  const elegir = (e: { id: string; nombre: string }, si: boolean) => {
    const resto = elegidos.filter((x) => x.equipo_id !== e.id);
    const lista = si ? [...resto, { equipo_id: e.id, nombre: e.nombre }] : resto;
    alCambiar(lista.length > 0 ? lista : undefined);
  };

  const crear = async () => {
    if (!contexto?.crearEquipo) return;
    const n = nuevoNombre.trim();
    if (n.length < 2) {
      setError(textos.mensajes.escribiNombreEquipo);
      return;
    }
    setGuardando(true);
    setError(null);
    const r = await contexto.crearEquipo(n, nuevoTipo || null);
    setGuardando(false);
    if ('error' in r) {
      setError(r.error);
      return;
    }
    const nuevo = { id: r.id, nombre: n, codigo: r.codigo };
    setCargados((x) => [...x, nuevo]);
    alCambiar([...elegidos, { equipo_id: nuevo.id, nombre: nuevo.nombre }]);
    setAviso(reemplazar(textos.mensajes.equipoCargadoYElegido, { nombre: n }));
    setAbierto(false);
    setNuevoNombre('');
    setNuevoTipo('');
  };

  if (!contexto) return <p className="text-texto-2">{textos.mensajes.equiposDeEjemplo}</p>;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-texto-2">{textos.ayudas.equiposAlEnviar}</p>
      {aviso ? <Alerta tono="exito">{aviso}</Alerta> : null}
      {equipos.length === 0 ? <p className="text-texto-2">{textos.mensajes.localSinEquipos}</p> : null}
      <ul className="flex flex-col divide-y divide-borde rounded-lg border border-borde empty:hidden">
        {equipos.map((e) => {
          const elegido = elegidos.find((x) => x.equipo_id === e.id);
          return (
            <li key={e.id} className="flex flex-col gap-2 px-3 py-2">
              <label className="flex min-h-11 cursor-pointer items-center gap-3 sm:min-h-10">
                <input
                  type="checkbox"
                  name={nombre}
                  checked={!!elegido}
                  onChange={(ev) => elegir(e, ev.target.checked)}
                  className="size-5 shrink-0 accent-marca"
                />
                <span className="[overflow-wrap:anywhere]">
                  {e.nombre} <span className="text-texto-2">· {e.codigo}</span>
                </span>
              </label>
              {elegido ? (
                <Campo etiqueta={`${textos.etiquetas.queLePasa}: ${e.nombre}`} opcional>
                  <Entrada
                    value={elegido.detalle ?? ''}
                    maxLength={LIMITES_FORMULARIO.detalleEquipo}
                    onChange={(ev) =>
                      alCambiar(
                        elegidos.map((x) =>
                          x.equipo_id === e.id
                            ? ev.target.value
                              ? { ...x, detalle: ev.target.value }
                              : { equipo_id: x.equipo_id, nombre: x.nombre }
                            : x,
                        ),
                      )
                    }
                  />
                </Campo>
              ) : null}
            </li>
          );
        })}
      </ul>
      {contexto.crearEquipo ? (
        abierto ? (
          <div className="flex flex-col gap-3 rounded-lg border border-borde p-3">
            {error ? <Alerta tono="peligro">{error}</Alerta> : null}
            <div className="flex flex-wrap gap-3">
              <Campo etiqueta={textos.etiquetas.nombreDelEquipo} className="min-w-0 flex-1 basis-56">
                <Entrada value={nuevoNombre} maxLength={120} onChange={(e) => setNuevoNombre(e.target.value)} />
              </Campo>
              <Campo etiqueta={textos.etiquetas.tipoEquipo} opcional className="min-w-0 flex-1 basis-48">
                <Selector value={nuevoTipo} onChange={(e) => setNuevoTipo(e.target.value)}>
                  <option value="">—</option>
                  {contexto.tiposEquipo.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Selector>
              </Campo>
            </div>
            <GrupoBotones alinear="inicio">
              <Boton cargando={guardando} disabled={guardando} onClick={crear}>
                {textos.botones.guardarEquipo}
              </Boton>
              <Boton variante="secundario" disabled={guardando} onClick={() => setAbierto(false)}>
                {textos.botones.cancelar}
              </Boton>
            </GrupoBotones>
          </div>
        ) : (
          <div>
            <Boton variante="secundario" icono={<Wrench className="size-5" />} onClick={() => { setAbierto(true); setAviso(null); }}>
              {textos.botones.cargarEquipo}
            </Boton>
          </div>
        )
      ) : null}
    </div>
  );
}
