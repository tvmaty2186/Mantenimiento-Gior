'use client';

import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  esNoConforme,
  evaluarCondiciones,
  type Campo as CampoFormulario,
  type DefinicionFormulario,
  type EstadoItemChecklist,
  type ValorCampo,
  type Valores,
} from '@gior/shared';
import { AreaTexto, Boton, Campo, Entrada, Insignia, Selector, cx, textos } from '@gior/ui';
import { EntradaNumero } from './EntradaNumero';
import { AdjuntosCampo, FirmaCampo, type SubirAdjunto } from './AdjuntosPanel';
import { EquiposLocalCampo, TareasCampo, type ContextoRelevamiento } from './CamposRelevamiento';

/**
 * Dibuja un formulario a partir de su definición (mismo motor que usa la app de técnicos):
 * las condiciones se evalúan en cada cambio y los campos ocultos no se muestran.
 */
export function VistaFormulario({
  definicion,
  valores,
  errores = {},
  alCambiar,
  datosDePrueba = false,
  subirAdjunto,
  relevamiento = null,
}: {
  definicion: DefinicionFormulario;
  valores: Valores;
  errores?: Record<string, string>;
  alCambiar: (campoId: string, valor: ValorCampo | undefined) => void;
  /** En la vista previa del panel: permite simular fotos, firmas, GPS y QR. */
  datosDePrueba?: boolean;
  /** Al completar una OT desde el panel: fotos, archivos y firma se suben a Storage (ADR 098). */
  subirAdjunto?: SubirAdjunto;
  /** Equipos del local y especialidades, para "Tareas a programar" y "Equipos del local" (ADR 114). */
  relevamiento?: ContextoRelevamiento | null;
}) {
  const estado = evaluarCondiciones(definicion, valores);
  return (
    <div className="flex flex-col gap-8">
      {definicion.secciones.map((s) => {
        const visibles = s.campos.filter((c) => estado.get(c.id)?.visible);
        if (visibles.length === 0) return null;
        return (
          <section key={s.id} aria-labelledby={`vista-${s.id}`} className="flex flex-col gap-5">
            <h3 id={`vista-${s.id}`} className="border-b border-borde pb-2 text-lg font-bold [overflow-wrap:anywhere]">
              {s.titulo}
            </h3>
            {visibles.map((c) => (
              <Pregunta
                key={c.id}
                campo={c}
                valor={valores[c.id] ?? undefined}
                error={errores[c.id]}
                obligatorio={estado.get(c.id)?.obligatorio ?? false}
                alCambiar={(v) => alCambiar(c.id, v)}
                datosDePrueba={datosDePrueba}
                subirAdjunto={subirAdjunto}
                relevamiento={relevamiento}
              />
            ))}
          </section>
        );
      })}
    </div>
  );
}

function Pregunta({
  campo: c,
  valor,
  error,
  obligatorio,
  alCambiar,
  datosDePrueba,
  subirAdjunto,
  relevamiento,
}: {
  campo: CampoFormulario;
  valor: ValorCampo | undefined;
  error: string | undefined;
  obligatorio: boolean;
  alCambiar: (v: ValorCampo | undefined) => void;
  datosDePrueba: boolean;
  subirAdjunto?: SubirAdjunto;
  relevamiento: ContextoRelevamiento | null;
}) {
  const comun = { etiqueta: c.etiqueta, error, opcional: !obligatorio, ...(c.ayuda ? { ayuda: c.ayuda } : {}) };
  const texto = typeof valor === 'string' ? valor : '';
  const numero = typeof valor === 'number' ? valor : undefined;
  const nombre = `vista-${c.id}`;
  // Texto que no es número: se guarda tal cual para que la validación diga "Ingresá un número".
  const alCambiarNumero = (n: number | undefined) => alCambiar(Number.isNaN(n) ? 'no es un número' : n);

  switch (c.tipo) {
    case 'texto_corto':
      return (
        <Campo {...comun}>
          <Entrada value={texto} maxLength={c.config.max_largo} onChange={(e) => alCambiar(e.target.value)} />
        </Campo>
      );
    case 'texto_largo':
      return (
        <Campo {...comun}>
          <AreaTexto value={texto} maxLength={c.config.max_largo} onChange={(e) => alCambiar(e.target.value)} />
        </Campo>
      );
    case 'numero':
      return (
        <Campo {...comun}>
          <EntradaNumero
            valor={numero}
            alCambiar={alCambiarNumero}
            className="max-w-48"
            aria-label={c.config.unidad ? `${c.etiqueta} (${c.config.unidad})` : undefined}
          />
        </Campo>
      );
    case 'medicion': {
      const { unidad, min_ok, max_ok } = c.config;
      const rango =
        min_ok !== undefined && max_ok !== undefined
          ? `Aceptable: de ${min_ok} a ${max_ok} ${unidad}.`
          : min_ok !== undefined
            ? `Aceptable: desde ${min_ok} ${unidad}.`
            : max_ok !== undefined
              ? `Aceptable: hasta ${max_ok} ${unidad}.`
              : undefined;
      const fuera = esNoConforme(c, valor);
      const ayuda = [c.ayuda, rango].filter(Boolean).join(' ');
      return (
        <div className="flex flex-col gap-2">
          <Campo {...comun} {...(ayuda ? { ayuda } : {})}>
            <EntradaNumero
              valor={numero}
              alCambiar={alCambiarNumero}
              className="max-w-48"
              aria-label={`${c.etiqueta} (${unidad})`}
            />
          </Campo>
          {fuera ? (
            <div>
              <Insignia tono="alerta">{textos.estados.fueraDeRango}</Insignia>
            </div>
          ) : null}
        </div>
      );
    }
    case 'escala': {
      const opciones = Array.from({ length: c.config.max }, (_, i) => i + 1);
      return (
        <Grupo {...comun}>
          <div className="flex flex-wrap gap-2">
            {opciones.map((n) => (
              <label
                key={n}
                className={cx(
                  'flex size-11 cursor-pointer items-center justify-center rounded-lg border font-semibold',
                  'has-[:checked]:border-marca has-[:checked]:bg-marca has-[:checked]:text-sobre-marca',
                  'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-foco border-borde-campo bg-fondo',
                )}
              >
                <input
                  type="radio"
                  name={nombre}
                  value={n}
                  checked={numero === n}
                  onChange={() => alCambiar(n)}
                  className="sr-only"
                />
                {n}
              </label>
            ))}
          </div>
          {c.config.etiqueta_min || c.config.etiqueta_max ? (
            <p className="text-sm text-texto-2">
              1: {c.config.etiqueta_min ?? '—'} · {c.config.max}: {c.config.etiqueta_max ?? '—'}
            </p>
          ) : null}
        </Grupo>
      );
    }
    case 'fecha':
    case 'hora':
    case 'fecha_hora':
      return (
        <Campo {...comun}>
          <Entrada
            type={c.tipo === 'fecha' ? 'date' : c.tipo === 'hora' ? 'time' : 'datetime-local'}
            value={texto}
            onChange={(e) => alCambiar(e.target.value || undefined)}
            className="max-w-64"
          />
        </Campo>
      );
    case 'lista':
      return (
        <Campo {...comun}>
          <Selector value={texto} onChange={(e) => alCambiar(e.target.value || undefined)}>
            <option value="">—</option>
            {c.config.opciones.map((o) => (
              <option key={o.id} value={o.id}>
                {o.texto}
              </option>
            ))}
          </Selector>
        </Campo>
      );
    case 'opcion_unica':
      return (
        <Grupo {...comun}>
          {c.config.opciones.map((o) => (
            <Opcion key={o.id} tipo="radio" nombre={nombre} marcada={valor === o.id} alCambiar={() => alCambiar(o.id)}>
              {o.texto}
            </Opcion>
          ))}
        </Grupo>
      );
    case 'opcion_multiple': {
      const elegidas = Array.isArray(valor) ? (valor as string[]) : [];
      return (
        <Grupo {...comun}>
          {c.config.opciones.map((o) => (
            <Opcion
              key={o.id}
              tipo="checkbox"
              nombre={nombre}
              marcada={elegidas.includes(o.id)}
              alCambiar={(m) => alCambiar(m ? [...elegidas, o.id] : elegidas.filter((x) => x !== o.id))}
            >
              {o.texto}
            </Opcion>
          ))}
        </Grupo>
      );
    }
    case 'si_no':
      return (
        <Grupo {...comun}>
          <div className="flex flex-wrap gap-x-6">
            <Opcion tipo="radio" nombre={nombre} marcada={valor === true} alCambiar={() => alCambiar(true)}>
              {textos.botones.si}
            </Opcion>
            <Opcion tipo="radio" nombre={nombre} marcada={valor === false} alCambiar={() => alCambiar(false)}>
              {textos.botones.no}
            </Opcion>
          </div>
        </Grupo>
      );
    case 'checklist': {
      const respuestas = (valor && typeof valor === 'object' && !Array.isArray(valor) ? valor : {}) as Record<
        string,
        EstadoItemChecklist
      >;
      const estados: Array<[EstadoItemChecklist, string]> = [
        ['ok', textos.etiquetas.bien],
        ['no_ok', textos.etiquetas.mal],
        ...(c.config.permitir_na ? ([['na', textos.etiquetas.noAplica]] as Array<[EstadoItemChecklist, string]>) : []),
      ];
      return (
        <Grupo {...comun}>
          <ul className="flex flex-col divide-y divide-borde rounded-lg border border-borde">
            {c.config.items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2">
                <span id={`${nombre}-${i.id}`} className="min-w-0 flex-1 basis-40 [overflow-wrap:anywhere]">
                  {i.texto}
                </span>
                <div role="radiogroup" aria-labelledby={`${nombre}-${i.id}`} className="flex flex-wrap gap-x-4">
                  {estados.map(([e, t]) => (
                    <Opcion
                      key={e}
                      tipo="radio"
                      nombre={`${nombre}-${i.id}`}
                      marcada={respuestas[i.id] === e}
                      alCambiar={() => alCambiar({ ...respuestas, [i.id]: e })}
                      tono={e === 'no_ok' && respuestas[i.id] === e ? 'peligro' : undefined}
                    >
                      {t}
                    </Opcion>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </Grupo>
      );
    }
    case 'tareas_hechas': {
      const hechas = Array.isArray(valor) ? (valor as string[]) : [];
      const total = c.config.items.length;
      return (
        <Grupo {...comun}>
          <p aria-live="polite" className={cx('text-sm font-semibold', hechas.length === total ? 'text-exito' : 'text-texto-2')}>
            {textos.etiquetas.tareasHechas.replace('{n}', String(hechas.length)).replace('{total}', String(total))}
          </p>
          <ol className="flex flex-col divide-y divide-borde overflow-hidden rounded-lg border border-borde">
            {c.config.items.map((i, n) => {
              const hecha = hechas.includes(i.id);
              return (
                <li key={i.id}>
                  <label className={cx('flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2', hecha && 'bg-exito-suave')}>
                    <input
                      type="checkbox"
                      name={nombre}
                      checked={hecha}
                      onChange={(e) => alCambiar(e.target.checked ? [...hechas, i.id] : hechas.filter((x) => x !== i.id))}
                      className="size-6 shrink-0 accent-exito"
                    />
                    <span className={cx('min-w-0 [overflow-wrap:anywhere]', hecha && 'font-semibold')}>
                      {n + 1}. {i.texto}
                    </span>
                  </label>
                </li>
              );
            })}
          </ol>
        </Grupo>
      );
    }
    case 'tareas':
      return (
        <Grupo {...comun}>
          <TareasCampo
            nombre={nombre}
            valor={valor}
            max={c.config.max}
            especialidades={relevamiento?.especialidades ?? []}
            alCambiar={alCambiar}
          />
        </Grupo>
      );
    case 'equipos_local':
      return (
        <Grupo {...comun}>
          <EquiposLocalCampo nombre={nombre} valor={valor} contexto={relevamiento} alCambiar={alCambiar} />
        </Grupo>
      );
    case 'archivo':
    case 'imagen':
      if (subirAdjunto) {
        return (
          <Grupo {...comun}>
            <AdjuntosCampo
              tipo={c.tipo}
              etiqueta={c.etiqueta}
              valor={valor}
              alCambiar={alCambiar}
              max={c.config.max}
              extensiones={c.tipo === 'archivo' ? c.config.extensiones : undefined}
              subir={subirAdjunto}
            />
          </Grupo>
        );
      }
    // falls through
    case 'firma':
      if (c.tipo === 'firma' && subirAdjunto) {
        return (
          <Grupo {...comun}>
            <FirmaCampo etiqueta={c.etiqueta} valor={valor} alCambiar={alCambiar} subir={subirAdjunto} />
          </Grupo>
        );
      }
    // falls through
    case 'ubicacion':
    case 'qr_equipo': {
      const prueba: ValorCampo =
        c.tipo === 'ubicacion'
          ? { lat: -34.6037, lng: -58.3816, precision_m: 10 }
          : c.tipo === 'qr_equipo'
            ? '0'.repeat(32)
            : c.tipo === 'firma'
              ? { adjunto_id: 'prueba' }
              : [{ adjunto_id: 'prueba', nombre: 'prueba' }];
      const cargado = valor !== undefined && valor !== null;
      return (
        <Grupo {...comun}>
          <p className="text-texto-2">{textos.mensajes.soloEnApp}</p>
          {datosDePrueba ? (
            <div className="flex flex-wrap items-center gap-3">
              <Boton variante="secundario" tamano="compacto" onClick={() => alCambiar(cargado ? undefined : prueba)}>
                {cargado ? textos.botones.quitar : textos.botones.datoDePrueba}
              </Boton>
              {cargado ? <span className="text-sm font-semibold text-exito">{textos.mensajes.datoDePruebaCargado}</span> : null}
            </div>
          ) : null}
        </Grupo>
      );
    }
  }
}

/** Pregunta con varias opciones (radios o casillas): fieldset + legend para lectores de pantalla. */
function Grupo({
  etiqueta,
  ayuda,
  error,
  opcional,
  children,
}: {
  etiqueta: string;
  ayuda?: string;
  error: string | undefined;
  opcional: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5" aria-invalid={error ? true : undefined}>
      <legend className="mb-1.5 text-base font-semibold [overflow-wrap:anywhere]">
        {etiqueta}
        {opcional ? <span className="font-normal text-texto-2"> (opcional)</span> : null}
      </legend>
      {children}
      {ayuda ? <p className="text-sm text-texto-2">{ayuda}</p> : null}
      {error ? (
        <p role="alert" className="flex items-start gap-1.5 text-sm font-semibold text-peligro">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
    </fieldset>
  );
}

function Opcion({
  tipo,
  nombre,
  marcada,
  alCambiar,
  tono,
  children,
}: {
  tipo: 'radio' | 'checkbox';
  nombre: string;
  marcada: boolean;
  alCambiar: (marcada: boolean) => void;
  tono?: 'peligro' | undefined;
  children: ReactNode;
}) {
  return (
    <label className={cx('flex min-h-11 cursor-pointer items-center gap-3 sm:min-h-10', tono === 'peligro' && 'font-semibold text-peligro')}>
      <input
        type={tipo}
        name={nombre}
        checked={marcada}
        onChange={(e) => alCambiar(e.target.checked)}
        className="size-5 shrink-0 accent-marca"
      />
      <span className="[overflow-wrap:anywhere]">{children}</span>
    </label>
  );
}
