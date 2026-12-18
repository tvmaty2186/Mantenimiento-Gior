'use client';

import { useState, useTransition } from 'react';
import { Save, Send } from 'lucide-react';
import { esNoConforme, evaluarCondiciones, todosLosCampos, type DefinicionFormulario, type Valores } from '@gior/shared';
import { Alerta, Boton, GrupoBotones, textos } from '@gior/ui';
import { VistaFormulario } from '@/componentes/formularios/VistaFormulario';
import type { ContextoRelevamiento } from '@/componentes/formularios/CamposRelevamiento';
import { cargarEquipoRecorrida, guardarRespuesta, subirAdjuntoFormulario, type EstadoAccion } from '../../../acciones';

/**
 * El técnico asignado completa el formulario de la OT: puede guardar un borrador y seguir
 * después, o enviarlo (ya no se cambia). Las reglas son las de @gior/shared (ADR 013 y 019).
 */
export function CompletarFormulario({
  ordenId,
  otFormularioId,
  definicion,
  valoresIniciales,
  version,
  datosDePrueba,
  relevamiento = null,
}: {
  ordenId: string;
  otFormularioId: string;
  definicion: DefinicionFormulario;
  valoresIniciales: Valores;
  version: number | null;
  datosDePrueba: boolean;
  /** Equipos y especialidades del local, para las preguntas de recorrida (ADR 114). */
  relevamiento?: (Omit<ContextoRelevamiento, 'crearEquipo'> & { puedeCrearEquipo: boolean }) | null;
}) {
  const [valores, setValores] = useState<Valores>(valoresIniciales);
  const [resultado, setResultado] = useState<EstadoAccion | null>(null);
  const [enviando, iniciar] = useTransition();
  const [accion, setAccion] = useState<'borrador' | 'enviar' | null>(null);

  const contexto: ContextoRelevamiento | null = relevamiento
    ? {
        equipos: relevamiento.equipos,
        especialidades: relevamiento.especialidades,
        tiposEquipo: relevamiento.tiposEquipo,
        crearEquipo: relevamiento.puedeCrearEquipo
          ? (nombre, tipo) => cargarEquipoRecorrida(ordenId, nombre, tipo)
          : undefined,
      }
    : null;

  const visibles = evaluarCondiciones(definicion, valores);
  const noConforme = todosLosCampos(definicion).some((c) => visibles.get(c.id)?.visible && esNoConforme(c, valores[c.id]));

  const guardar = (enviar: boolean) => {
    setAccion(enviar ? 'enviar' : 'borrador');
    iniciar(async () => {
      const r = await guardarRespuesta(ordenId, otFormularioId, valores, enviar, version);
      // Si todo salió bien, la acción redirige y no vuelve acá.
      setResultado(r);
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {resultado?.mensaje ? <Alerta tono="peligro">{resultado.mensaje}</Alerta> : null}
      <VistaFormulario
        definicion={definicion}
        valores={valores}
        errores={resultado?.errores ?? {}}
        alCambiar={(id, v) => {
          setValores((x) => ({ ...x, [id]: v }));
          setResultado((r) => (r?.errores ? { ...r, errores: Object.fromEntries(Object.entries(r.errores).filter(([k]) => k !== id)) } : r));
        }}
        datosDePrueba={datosDePrueba}
        subirAdjunto={(datos) => subirAdjuntoFormulario(ordenId, datos)}
        relevamiento={contexto}
      />
      {noConforme ? <Alerta tono="alerta">{textos.mensajes.noConforme}</Alerta> : null}
      <GrupoBotones alinear="inicio">
        <Boton icono={<Send className="size-5" />} cargando={enviando && accion === 'enviar'} disabled={enviando} onClick={() => guardar(true)}>
          {textos.botones.enviarFormulario}
        </Boton>
        <Boton
          variante="secundario"
          icono={<Save className="size-5" />}
          cargando={enviando && accion === 'borrador'}
          disabled={enviando}
          onClick={() => guardar(false)}
        >
          {textos.botones.guardarBorrador}
        </Boton>
      </GrupoBotones>
    </div>
  );
}
