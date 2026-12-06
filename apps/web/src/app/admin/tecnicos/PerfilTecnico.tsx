'use client';

import { useEffect, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { Alerta, Boton, Campo, Desplegable, Entrada, GrupoBotones, Ventana, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { crearArea, type EstadoNuevaArea } from '../areas/acciones';
import { guardarPerfil, type EstadoTecnico } from './acciones';

interface Opcion {
  id: string;
  nombre: string;
}

/**
 * Especialidades y locales del técnico, en desplegables de opción múltiple (ADR 058).
 * Si falta una especialidad, "+ Nueva especialidad" la crea en una ventana sin salir de la ficha
 * y queda elegida.
 */
export function PerfilTecnico({
  tecnico,
  areas,
  locales,
  puedeCrearEspecialidad = false,
}: {
  tecnico: { id: string; especialidades: string[]; locales: string[] };
  areas: Opcion[];
  locales: Opcion[];
  puedeCrearEspecialidad?: boolean;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoTecnico>(guardarPerfil, {});
  const [opcionesAreas, setOpcionesAreas] = useState(areas);
  const [especialidades, setEspecialidades] = useState(tecnico.especialidades);
  const [localesElegidos, setLocalesElegidos] = useState(tecnico.locales);
  const [creando, setCreando] = useState(false);
  const [creada, setCreada] = useState(false);

  return (
    <>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {estado.ok ? <Alerta tono="exito">{textos.mensajes.tecnicoGuardado}</Alerta> : null}
        {creada && !estado.ok ? <Alerta tono="exito">{textos.mensajes.especialidadCreada}</Alerta> : null}
        <input type="hidden" name="id" value={tecnico.id} />
        <div className="grid items-start gap-6 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.especialidades}>
            <Desplegable
              name="especialidades"
              multiple
              opciones={opcionesAreas}
              valor={especialidades}
              alCambiar={setEspecialidades}
              crear={puedeCrearEspecialidad ? { texto: textos.botones.nuevaEspecialidad, alTocar: () => setCreando(true) } : undefined}
            />
          </Campo>
          <Campo etiqueta={textos.etiquetas.localesTrabajo}>
            <Desplegable name="locales" multiple opciones={locales} valor={localesElegidos} alCambiar={setLocalesElegidos} />
          </Campo>
        </div>
        <div>
          <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
            {textos.botones.guardarTecnico}
          </Boton>
        </div>
      </form>
      {/* Fuera del formulario del técnico: la ventana tiene su propio formulario. */}
      <Ventana abierta={creando} titulo={textos.botones.nuevaEspecialidad} alCerrar={() => setCreando(false)}>
        <NuevaEspecialidad
          alCancelar={() => setCreando(false)}
          alCrear={(area) => {
            setOpcionesAreas((lista) => [...lista, area].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
            setEspecialidades((lista) => [...lista, area.id]);
            setCreada(true);
            setCreando(false);
          }}
        />
      </Ventana>
    </>
  );
}

/** Formulario de la ventana "Nueva especialidad": el mismo alta que la pantalla Especialidades. */
function NuevaEspecialidad({ alCrear, alCancelar }: { alCrear: (area: Opcion) => void; alCancelar: () => void }) {
  const { estado, enviar, enviando } = useEnvio<EstadoNuevaArea>(crearArea, {});
  const e = estado.errores ?? {};
  useEffect(() => {
    if (estado.creada) alCrear(estado.creada);
    // Solo cuando llega una especialidad nueva.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.creada]);
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="flex flex-wrap items-start gap-5">
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre} className="min-w-0 flex-1 basis-48">
          <Entrada name="nombre" maxLength={60} placeholder="Por ejemplo: Refrigeración" autoFocus />
        </Campo>
        <Campo etiqueta={textos.etiquetas.color} error={e.color}>
          <Entrada name="color" type="color" defaultValue="#0284c7" className="w-20 p-1" />
        </Campo>
      </div>
      <GrupoBotones>
        <Boton type="submit" icono={<Plus className="size-5" />} cargando={enviando}>
          {textos.botones.crear}
        </Boton>
        <Boton type="button" variante="secundario" onClick={alCancelar}>
          {textos.botones.cancelar}
        </Boton>
      </GrupoBotones>
    </form>
  );
}
