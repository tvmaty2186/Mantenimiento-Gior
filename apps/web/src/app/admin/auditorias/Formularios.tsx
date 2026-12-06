'use client';

import { useState } from 'react';
import { CalendarClock, Send } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Entrada, Selector, textos } from '@gior/ui';
import type { ProgramaAuditoria, TipoAuditoria } from '@/lib/datos/tipos';
import { TIPO_AUDITORIA } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { crearAuditoria, guardarPrograma, type EstadoAuditoriaForm } from './acciones';

type Persona = { id: string; nombre: string };

/** Casillas de técnicos con "Todos los técnicos" arriba. */
function ElegirTecnicos({ tecnicos, iniciales, error, ayuda }: { tecnicos: Persona[]; iniciales: string[]; error?: string; ayuda?: string }) {
  const [elegidos, setElegidos] = useState<string[]>(iniciales);
  const todos = tecnicos.length > 0 && elegidos.length === tecnicos.length;
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 font-semibold">{textos.etiquetas.tecnicos}</legend>
      {ayuda ? <p className="text-sm text-texto-2">{ayuda}</p> : null}
      <Casilla etiqueta={textos.etiquetas.todosLosTecnicos} checked={todos} onChange={() => setElegidos(todos ? [] : tecnicos.map((t) => t.id))} />
      <div className="grid gap-x-6 border-t border-borde pt-1 sm:grid-cols-2 xl:grid-cols-3">
        {tecnicos.map((t) => (
          <Casilla
            key={t.id}
            name="tecnicos"
            value={t.id}
            etiqueta={t.nombre}
            checked={elegidos.includes(t.id)}
            onChange={(ev) => setElegidos((x) => (ev.target.checked ? [...x, t.id] : x.filter((y) => y !== t.id)))}
          />
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-peligro">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export function FormularioAuditoria({ tecnicos, venceSugerido, venceMinimo }: { tecnicos: Persona[]; venceSugerido: string; venceMinimo: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoAuditoriaForm>(crearAuditoria, {});
  const e = estado.errores ?? {};
  const tipos: TipoAuditoria[] = ['control', 'inicial'];
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.tipoAuditoria} ayuda={textos.ayudas.tipoAuditoria} error={e.tipo}>
          <Selector name="tipo" defaultValue="control">
            {tipos.map((t) => (
              <option key={t} value={t}>
                {TIPO_AUDITORIA[t]}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.plazoHasta} ayuda={textos.ayudas.plazoAuditoria} error={e.vence}>
          <Entrada name="vence" type="datetime-local" defaultValue={venceSugerido} min={venceMinimo} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.mensajeAuditoria} opcional error={e.mensaje} className="md:col-span-2">
          <AreaTexto name="mensaje" maxLength={300} />
        </Campo>
      </div>
      <ElegirTecnicos tecnicos={tecnicos} iniciales={[]} error={e.tecnicos} />
      <div>
        <Boton type="submit" icono={<Send className="size-5" />} cargando={enviando}>
          {textos.botones.enviarATecnicos}
        </Boton>
      </div>
    </form>
  );
}

const HORAS = Array.from({ length: 25 }, (_, h) => h);

export function FormularioPrograma({ programa, tecnicos }: { programa: ProgramaAuditoria | null; tecnicos: Persona[] }) {
  const { estado, enviar, enviando } = useEnvio<EstadoAuditoriaForm>(guardarPrograma, {});
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {programa ? (
        <>
          <input type="hidden" name="id" value={programa.id} />
          <input type="hidden" name="version" value={programa.version} />
        </>
      ) : null}
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
          <Entrada name="nombre" maxLength={80} defaultValue={programa?.nombre ?? ''} autoComplete="off" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.porMes} error={e.porMes}>
          <Selector name="porMes" defaultValue={String(programa?.porMes ?? 2)}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.plazoHoras} ayuda={textos.ayudas.plazoAuditoria} error={e.plazoHoras}>
          <Entrada name="plazoHoras" type="number" inputMode="numeric" min={24} max={168} defaultValue={programa?.plazoHoras ?? 48} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.horaDesde} error={e.horaDesde}>
          <Selector name="horaDesde" defaultValue={String(programa?.horaDesde ?? 9)}>
            {HORAS.slice(0, 24).map((h) => (
              <option key={h} value={h}>{`${String(h).padStart(2, '0')}:00`}</option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.horaHasta} error={e.horaHasta}>
          <Selector name="horaHasta" defaultValue={String(programa?.horaHasta ?? 12)}>
            {HORAS.slice(1).map((h) => (
              <option key={h} value={h}>{`${String(h).padStart(2, '0')}:00`}</option>
            ))}
          </Selector>
        </Campo>
        <div className="flex items-end">
          <Casilla name="activo" value="si" etiqueta={textos.etiquetas.programaActivo} defaultChecked={programa?.activo ?? true} />
        </div>
      </div>
      <ElegirTecnicos tecnicos={tecnicos} iniciales={programa?.tecnicos ?? []} ayuda={textos.ayudas.tecnicosPrograma} />
      <div>
        <Boton type="submit" icono={<CalendarClock className="size-5" />} cargando={enviando}>
          {textos.botones.guardarPrograma}
        </Boton>
      </div>
    </form>
  );
}
