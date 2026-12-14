'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, Selector, textos } from '@gior/ui';
import { TIPOS_TURNO, type FichaTurno } from '@/lib/datos/tipos';
import { TIPO_TURNO } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { letraSobre } from '@/lib/turnos';
import { guardarFicha, type EstadoFicha } from '../acciones';

/** Alta o cambio de una ficha de turno (ADR 092). */
export function FormularioFicha({ ficha }: { ficha?: FichaTurno }) {
  const { estado, enviar, enviando } = useEnvio<EstadoFicha>(guardarFicha, {});
  const [todoElDia, setTodoElDia] = useState(ficha ? !ficha.horaDesde : false);
  const [sigla, setSigla] = useState(ficha?.sigla ?? '');
  const [color, setColor] = useState(ficha?.color ?? '#1d4ed8');
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {ficha ? (
        <>
          <input type="hidden" name="id" value={ficha.id} />
          <input type="hidden" name="version" value={ficha.version} />
        </>
      ) : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
          <Entrada name="nombre" maxLength={40} defaultValue={ficha?.nombre ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.sigla} ayuda={textos.ayudas.sigla} error={e.sigla}>
          <Entrada name="sigla" maxLength={5} value={sigla} onChange={(ev) => setSigla(ev.target.value.toUpperCase())} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.color} error={e.color}>
          <div className="flex items-center gap-3">
            <input
              type="color"
              name="color"
              value={color}
              onChange={(ev) => setColor(ev.target.value)}
              aria-label={textos.etiquetas.color}
              className="h-11 w-20 cursor-pointer rounded-md border border-borde-campo bg-fondo sm:h-10"
            />
            <span
              aria-hidden
              className="inline-flex min-w-10 items-center justify-center rounded px-2 py-1 font-semibold"
              style={{ backgroundColor: color, color: letraSobre(color) }}
            >
              {sigla || '–'}
            </span>
          </div>
        </Campo>
        <Campo etiqueta={textos.etiquetas.tipoTurno} error={e.tipo}>
          <Selector name="tipo" defaultValue={ficha?.tipo ?? 'trabajo'}>
            {TIPOS_TURNO.map((t) => (
              <option key={t} value={t}>
                {TIPO_TURNO[t].texto}
              </option>
            ))}
          </Selector>
        </Campo>
        <Casilla
          name="todoElDia"
          value="1"
          etiqueta={textos.etiquetas.todoElDia}
          checked={todoElDia}
          onChange={(ev) => setTodoElDia(ev.target.checked)}
          className="md:col-span-2"
        />
        {!todoElDia ? (
          <>
            <Campo etiqueta={textos.etiquetas.desde} error={e.horaDesde} ayuda={textos.ayudas.horaFicha}>
              <Entrada name="horaDesde" type="time" defaultValue={ficha?.horaDesde?.slice(0, 5) ?? '08:00'} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.hasta} error={e.horaHasta}>
              <Entrada name="horaHasta" type="time" defaultValue={ficha?.horaHasta?.slice(0, 5) ?? '17:00'} />
            </Campo>
          </>
        ) : null}
        {ficha ? <Casilla name="activo" value="1" etiqueta={textos.etiquetas.fichaEnUso} defaultChecked={ficha.activo} /> : null}
      </div>
      <div>
        <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
          {textos.botones.guardarFicha}
        </Boton>
      </div>
    </form>
  );
}
