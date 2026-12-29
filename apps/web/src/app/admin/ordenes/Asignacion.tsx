'use client';

import { useEffect, useRef, useState } from 'react';
import { Alerta, Campo, Selector, textos } from '@gior/ui';
import type { CuadrillasDelDia } from '@gior/shared';
import { SumarCompaneros } from '@/componentes/cuadrillas/SumarCompaneros';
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
  cuadrillas,
  deOtros = [],
}: {
  orden: { id: string; version: number; asignados: Array<{ id: string; principal: boolean }> };
  tecnicos: Array<Persona & TecnicoSugerido>;
  cercanos?: { lista: TecnicoCercano[]; aviso: string | null };
  /** Las de hoy (ADR 154), si la OT es de hoy. */
  cuadrillas?: CuadrillasDelDia | null;
  /** Asignados por coordinación que esta persona no puede sacar (supervisor regional, ADR 165). */
  deOtros?: Array<{ id: string; nombre: string }>;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoAccion>(asignarTecnicos, {});
  const [elegidos, setElegidos] = useState<string[]>(orden.asignados.map((a) => a.id).filter((id) => !deOtros.some((o) => o.id === id)));
  const [principal, setPrincipal] = useState(orden.asignados.find((a) => a.principal)?.id ?? '');
  const todos = [...deOtros.map((o) => o.id), ...elegidos];
  const principalValido = todos.includes(principal) ? principal : (todos[0] ?? '');
  // Se guarda solo al elegir (informe de prueba: el desplegable abierto tapaba "Guardar asignación").
  const formulario = useRef<HTMLFormElement>(null);
  const guardado = useRef(`${todos.join(',')}|${orden.asignados.find((a) => a.principal)?.id ?? ''}`);
  const [pendiente, setPendiente] = useState(0);
  const clave = `${todos.join(',')}|${todos.length ? principalValido : ''}`;
  useEffect(() => {
    if (clave === guardado.current) return;
    const t = setTimeout(() => setPendiente((n) => n + 1), 500);
    return () => clearTimeout(t);
  }, [clave]);
  useEffect(() => {
    if (pendiente === 0 || enviando || clave === guardado.current) return;
    guardado.current = clave;
    formulario.current?.requestSubmit();
  }, [pendiente, enviando, clave]);
  if (tecnicos.length === 0) return <p className="text-texto-2">{textos.mensajes.sinTecnicos}</p>;
  return (
    <form ref={formulario} onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok && !enviando ? <Alerta tono="exito">{textos.mensajes.asignacionGuardada}</Alerta> : null}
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
      {deOtros.length > 0 ? (
        <p>
          {deOtros.map((o) => <input key={o.id} type="hidden" name="tecnicos" value={o.id} />)}
          {textos.proveedores.tambienVan.replace('{nombres}', deOtros.map((o) => o.nombre).join(', '))}
        </p>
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
      <SumarCompaneros dia={cuadrillas ?? null} elegidos={elegidos} alSumar={(id) => setElegidos((x) => [...new Set([...x, id])])} />
      {todos.length > 1 ? (
        <Campo etiqueta={textos.etiquetas.principal} className="max-w-md">
          <Selector name="principal" value={principalValido} onChange={(e) => setPrincipal(e.target.value)}>
            {[...deOtros, ...tecnicos.filter((t) => elegidos.includes(t.id))]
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
      <p role="status" className="min-h-6 text-sm text-texto-2">
        {enviando ? textos.mensajes.guardandoAsignacion : ''}
      </p>
    </form>
  );
}
