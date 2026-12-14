'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Save } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Desplegable, Entrada, Selector, Ventana, textos } from '@gior/ui';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import { PRIORIDADES_ORDEN, type Orden, type PrioridadOrden, type UsoFormulario } from '@/lib/datos/tipos';
import { separarSugeridos } from '@/lib/sugerencias-formularios';
import { sugerirTecnicos, type ContextoSugerencia } from './sugerencias';
import type { Tecnico } from '@/lib/datos/tipos';
import { TIPOS_ATENCION } from '@gior/shared';
import { ATENCION, PRIORIDAD_ORDEN } from '@/componentes/estados';
import { guardarBorrador, tomarBorrador, valoresFormulario } from '@/componentes/borrador';
import { NuevaEspecialidad } from '@/componentes/NuevaEspecialidad';
import { useEnvio } from '@/componentes/useEnvio';
import { aEntradaFechaHora } from '@/lib/fechas';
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
}
const CLAVE_BORRADOR = 'ot-nueva';
const VOLVER = '/admin/ordenes/nueva?borrador=1';

/**
 * Alta (con local, equipos y formularios) o edición de los datos de una OT.
 * Listas con el desplegable de ADR 058: los equipos son solo los del local elegido (filtro estricto), los
 * formularios van en Sugeridos / Otros, y desde cada lista se crea lo que falta sin perder lo cargado.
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
  asignacion?: { tecnicos: Tecnico[]; turnos: ContextoSugerencia['turnos']; ordenes: ContextoSugerencia['ordenes'] };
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
  const [programada, setProgramada] = useState('');
  const [campos, setCampos] = useState<Record<string, string | string[]> | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const [creandoArea, setCreandoArea] = useState(false);
  const [nombreArea, setNombreArea] = useState('');
  const e = estado.errores ?? {};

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
    const p = b.campos.programadaPara;
    if (typeof p === 'string') setProgramada(p);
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
        orden: { localId, areaId: areaId || null, programadaPara: programada ? new Date(programada).toISOString() : null },
        areas: opcionesAreas,
        turnos: asignacion.turnos,
        ordenes: asignacion.ordenes,
      }).map((t) => ({ id: t.id, nombre: t.nombre, sugerida: t.sugerida, motivos: t.motivos }))
    : [];

  return (
    <>
      <form ref={formulario} onSubmit={enviar} noValidate className="flex flex-col gap-5">
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {estado.ok ? <Alerta tono="exito">{textos.mensajes.ordenGuardada}</Alerta> : null}
        {orden ? (
          <>
            <input type="hidden" name="id" value={orden.id} />
            <input type="hidden" name="version" value={orden.version} />
          </>
        ) : null}
        <fieldset key={vuelta} disabled={!editable} className="flex min-w-0 flex-col gap-5">
          {nueva ? (
            // Local y sus equipos juntos, arriba (revisión UX): los equipos dependen del local.
            <div className="grid items-start gap-5 md:grid-cols-2">
              <Campo etiqueta={textos.etiquetas.local} error={e.localId}>
                <Desplegable
                  name="localId"
                  opciones={locales}
                  valor={localId ? [localId] : []}
                  alCambiar={(ids) => {
                    const nuevo = ids[0] ?? '';
                    // Los equipos son del local: si cambia el local, se eligen de nuevo.
                    if (nuevo !== localId) setEquiposElegidos([]);
                    setLocalId(nuevo);
                  }}
                  textoVacio={textos.etiquetas.elegirUna}
                  crear={puedeCrearLocal ? { texto: textos.botones.nuevoLocal, alTocar: () => irACrear('/admin/locales/nuevo') } : undefined}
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
            <Campo etiqueta={textos.etiquetas.programadaPara} error={e.programadaPara} opcional>
              <Entrada
                name="programadaPara"
                type="datetime-local"
                defaultValue={valor('programadaPara', aEntradaFechaHora(orden?.programadaPara ?? null))}
                onChange={(ev) => setProgramada(ev.target.value)}
              />
            </Campo>
            <Campo etiqueta={textos.etiquetas.venceEn} error={e.venceEn} opcional>
              <Entrada name="venceEn" type="datetime-local" defaultValue={valor('venceEn', aEntradaFechaHora(orden?.venceEn ?? null))} />
            </Campo>
          </div>

          {nueva ? (
            <div className="grid items-start gap-5 md:grid-cols-2">
              <Campo
                etiqueta={textos.titulos.formulariosOrden}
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
              {asignacion ? (
                <Campo
                  etiqueta={textos.etiquetas.tecnicos}
                  opcional
                  ayuda={!localId ? textos.mensajes.eligeLocalTecnicos : textos.ayudas.tecnicosAlCrear}
                >
                  <DesplegableConAlta alta="persona"
                    name="tecnicos"
                    multiple
                    disabled={!localId}
                    opciones={opcionesTecnicos}
                    valor={tecnicosElegidos}
                    alCambiar={setTecnicosElegidos}
                  />
                </Campo>
              ) : null}
            </div>
          ) : null}
        </fieldset>
        {editable ? (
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
