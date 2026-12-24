'use client';

import { useState } from 'react';
import { CalendarPlus, Save, Trash2 } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Desplegable, Entrada, GrupoBotones, Selector, Ventana, textos } from '@gior/ui';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import { NuevaEspecialidad } from '@/componentes/NuevaEspecialidad';
import { TIPOS_TURNO, type Turno } from '@/lib/datos/tipos';
import { TIPO_TURNO } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { aEntradaFechaHora } from '@/lib/fechas';
import { borrarTurno, guardarTurno, type EstadoTurno } from './acciones';

type Opcion = { id: string; nombre: string };
/** Personas: los técnicos van primero, en "Sugeridos" (prueba con usuario inexperto). */
type Persona = Opcion & { esTecnico?: boolean };

/** Alta (con opción de repetir día por día) o edición de un turno. Persona y especialidad con el desplegable (ADR 058). */
export function FormularioTurno({
  turno,
  personas,
  areas,
  inicial,
  puedeCrearEspecialidad = false,
}: {
  turno?: Turno;
  personas: Persona[];
  areas: Opcion[];
  /** Valores iniciales del alta (persona, inicio y fin en formato datetime-local). */
  inicial?: { usuarioId: string; inicio: string; fin: string };
  puedeCrearEspecialidad?: boolean;
}) {
  const [usuarioId, setUsuarioId] = useState(turno?.usuarioId ?? inicial?.usuarioId ?? '');
  const [areaId, setAreaId] = useState(turno?.areaId ?? '');
  const [opcionesAreas, setOpcionesAreas] = useState(areas);
  const [creandoArea, setCreandoArea] = useState(false);
  const [nombreArea, setNombreArea] = useState('');
  const { estado, enviar, enviando } = useEnvio<EstadoTurno>(guardarTurno, {});
  const [tipo, setTipo] = useState<string>(turno?.tipo ?? 'trabajo');
  const e = estado.errores ?? {};
  return (
    <>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {turno ? (
          <>
            <input type="hidden" name="id" value={turno.id} />
            <input type="hidden" name="version" value={turno.version} />
          </>
        ) : null}
        <div className="grid gap-5 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.persona} error={e.usuarioId}>
            <DesplegableConAlta alta="persona"
              name="usuarioId"
              opciones={personas.map((p) => ({ id: p.id, nombre: p.nombre, sugerida: p.esTecnico ?? true }))}
              valor={usuarioId ? [usuarioId] : []}
              alCambiar={(ids) => setUsuarioId(ids[0] ?? '')}
            />
          </Campo>
          <Campo
            etiqueta={textos.etiquetas.tipoTurno}
            error={e.tipo}
            ayuda={tipo === 'guardia_pasiva' ? textos.ayudas.guardiaPasiva : undefined}
          >
            <Selector name="tipo" value={tipo} onChange={(ev) => setTipo(ev.target.value)}>
              {TIPOS_TURNO.map((t) => (
                <option key={t} value={t}>
                  {TIPO_TURNO[t].texto}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.desde} error={e.inicio}>
            <Entrada
              name="inicio"
              type="datetime-local"
              defaultValue={turno ? aEntradaFechaHora(turno.inicio) : inicial?.inicio}
            />
          </Campo>
          <Campo etiqueta={textos.etiquetas.hasta} error={e.fin}>
            <Entrada name="fin" type="datetime-local" defaultValue={turno ? aEntradaFechaHora(turno.fin) : inicial?.fin} />
          </Campo>
          {!turno ? (
            <Campo etiqueta={textos.etiquetas.repetirHasta} opcional ayuda={textos.ayudas.repetirHasta} error={e.repetirHasta}>
              <Entrada name="repetirHasta" type="date" />
            </Campo>
          ) : null}
          {!turno ? <Casilla name="soloSemana" value="si" etiqueta={textos.etiquetas.saltearFinde} ayuda={textos.ayudas.saltearFinde} /> : null}
          <Campo etiqueta={textos.etiquetas.especialidad} opcional error={e.areaId}>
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
          <Campo etiqueta={textos.etiquetas.nota} opcional error={e.nota} className="md:col-span-2">
            <AreaTexto name="nota" maxLength={300} defaultValue={turno?.nota ?? ''} />
          </Campo>
        </div>
        <div>
          <Boton
            type="submit"
            icono={turno ? <Save className="size-5" /> : <CalendarPlus className="size-5" />}
            cargando={enviando}
          >
            {turno ? textos.botones.guardarTurno : textos.botones.cargarTurno}
          </Boton>
        </div>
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

/** Borrar con confirmación en dos pasos. */
export function BorrarTurno({ id, semana }: { id: string; semana: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoTurno>(borrarTurno, {});
  const [confirmando, setConfirmando] = useState(false);
  if (!confirmando) {
    return (
      <div>
        <Boton variante="secundario" icono={<Trash2 className="size-5" />} onClick={() => setConfirmando(true)}>
          {textos.botones.borrarTurno}
        </Boton>
      </div>
    );
  }
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="semana" value={semana} />
      <GrupoBotones alinear="inicio">
        <Boton type="submit" variante="peligro" icono={<Trash2 className="size-5" />} cargando={enviando}>
          {textos.botones.confirmar}
        </Boton>
        <Boton variante="terciario" onClick={() => setConfirmando(false)} disabled={enviando}>
          {textos.botones.cancelar}
        </Boton>
      </GrupoBotones>
    </form>
  );
}
