'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import { Alerta, Boton, Campo, Selector, textos } from '@gior/ui';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import type { Persona } from '@/lib/datos/tipos';
import type { TecnicoSugerido } from './sugerencias';
import type { TecnicoCercano } from '@/lib/cercanos';
import { TecnicosCerca } from '@/componentes/TecnicosCerca';
import { useEnvio } from '@/componentes/useEnvio';
import { asignarTecnicos, type EstadoAccion } from './acciones';

export function Asignacion({
  orden,
  tecnicos,
  cercanos,
}: {
  orden: { id: string; version: number; asignados: Array<{ id: string; principal: boolean }> };
  tecnicos: Array<Persona & TecnicoSugerido>;
  cercanos?: { lista: TecnicoCercano[]; aviso: string | null };
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoAccion>(asignarTecnicos, {});
  const [elegidos, setElegidos] = useState<string[]>(orden.asignados.map((a) => a.id));
  const [principal, setPrincipal] = useState(orden.asignados.find((a) => a.principal)?.id ?? '');
  const principalValido = elegidos.includes(principal) ? principal : (elegidos[0] ?? '');
  if (tecnicos.length === 0) return <p className="text-texto-2">{textos.mensajes.sinTecnicos}</p>;
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.asignacionGuardada}</Alerta> : null}
      <input type="hidden" name="id" value={orden.id} />
      <input type="hidden" name="version" value={orden.version} />
      {cercanos ? (
        <TecnicosCerca
          lista={cercanos.lista}
          aviso={cercanos.aviso}
          elegidos={elegidos}
          alElegir={(id, si) => setElegidos((x) => (si ? [...new Set([...x, id])] : x.filter((y) => y !== id)))}
        />
      ) : null}
      {/* Filtro sugerido (ADR 058): primero los que cumplen todo; los demás en "Otros" con el motivo. */}
      <Campo etiqueta={textos.etiquetas.tecnicos} className="max-w-xl">
        <DesplegableConAlta alta="persona"
          name="tecnicos"
          multiple
          opciones={tecnicos.map((t) => ({ id: t.id, nombre: t.nombre, sugerida: t.sugerida, motivos: t.motivos }))}
          valor={elegidos}
          alCambiar={setElegidos}
        />
      </Campo>
      {elegidos.length > 1 ? (
        <Campo etiqueta={textos.etiquetas.principal} className="max-w-md">
          <Selector name="principal" value={principalValido} onChange={(e) => setPrincipal(e.target.value)}>
            {tecnicos
              .filter((t) => elegidos.includes(t.id))
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
          </Selector>
        </Campo>
      ) : (
        <input type="hidden" name="principal" value={principalValido} />
      )}
      <p className="text-sm text-texto-2">{textos.ayudas.asignacion}</p>
      <div>
        <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
          {textos.botones.guardarAsignacion}
        </Boton>
      </div>
    </form>
  );
}
