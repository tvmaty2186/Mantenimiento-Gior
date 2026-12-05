'use client';

import { Save } from 'lucide-react';
import { Alerta, Boton, Casilla, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarPerfil, type EstadoTecnico } from './acciones';

interface Opcion {
  id: string;
  nombre: string;
}

/** Casillas de especialidades y locales del técnico. */
export function PerfilTecnico({
  tecnico,
  areas,
  locales,
}: {
  tecnico: { id: string; especialidades: string[]; locales: string[] };
  areas: Opcion[];
  locales: Opcion[];
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoTecnico>(guardarPerfil, {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.tecnicoGuardado}</Alerta> : null}
      <input type="hidden" name="id" value={tecnico.id} />
      <div className="grid gap-6 md:grid-cols-2">
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1.5 font-semibold">{textos.etiquetas.especialidades}</legend>
          {areas.map((a) => (
            <Casilla key={a.id} name="especialidades" value={a.id} etiqueta={a.nombre} defaultChecked={tecnico.especialidades.includes(a.id)} />
          ))}
        </fieldset>
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1.5 font-semibold">{textos.etiquetas.localesTrabajo}</legend>
          {locales.map((l) => (
            <Casilla key={l.id} name="locales" value={l.id} etiqueta={l.nombre} defaultChecked={tecnico.locales.includes(l.id)} />
          ))}
        </fieldset>
      </div>
      <div>
        <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
          {textos.botones.guardarTecnico}
        </Boton>
      </div>
    </form>
  );
}
