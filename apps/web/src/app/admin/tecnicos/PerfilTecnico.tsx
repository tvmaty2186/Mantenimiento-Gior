'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import { Alerta, Boton, Campo, Desplegable, Ventana, textos } from '@gior/ui';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import { NuevaEspecialidad } from '@/componentes/NuevaEspecialidad';
import { useEnvio } from '@/componentes/useEnvio';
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
  const [nombreArea, setNombreArea] = useState('');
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
              crear={puedeCrearEspecialidad ? { texto: textos.botones.nuevaEspecialidad, alTocar: (buscado) => {
                        setNombreArea(buscado);
                        setCreando(true);
                      } } : undefined}
            />
          </Campo>
          <Campo etiqueta={textos.etiquetas.localesTrabajo}>
            <DesplegableConAlta alta="local" name="locales" multiple opciones={locales} valor={localesElegidos} alCambiar={setLocalesElegidos} />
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
            key={nombreArea}
            nombreInicial={nombreArea}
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
