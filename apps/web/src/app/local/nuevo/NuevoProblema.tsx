'use client';

import { useActionState, useState, useTransition } from 'react';
import { Camera, Check, Send, X } from 'lucide-react';
import { TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Selector, cx, textos } from '@gior/ui';
import { EscanerQr } from '@/componentes/EscanerQr';
import { PRIORIDAD_ORDEN } from '@/componentes/estados';
import { achicarFoto } from '@/lib/fotos';
import { MAX_FOTOS_REPORTE } from '@/lib/portal';
import { buscarEquipoQr, reportarProblema, type EstadoReporte } from '../acciones';

interface Opcion {
  id: string;
  nombre: string;
}

const URGENCIAS = ['baja', 'media', 'alta', 'urgente'] as const;

/**
 * Opción grande que se elige (local, equipo, urgencia): un radio con su etiqueta, para que los nombres largos
 * puedan ocupar dos líneas y se elija también con el teclado (flechas).
 */
function Eleccion({
  grupo,
  elegida,
  onElegir,
  children,
}: {
  grupo: string;
  elegida: boolean;
  onElegir: () => void;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cx(
        'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-lg [overflow-wrap:anywhere]',
        'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-foco',
        elegida ? 'border-marca bg-marca-suave font-semibold' : 'border-borde bg-superficie hover:bg-superficie-2',
      )}
    >
      <input type="radio" name={grupo} checked={elegida} onChange={onElegir} className="sr-only" />
      {elegida ? <Check aria-hidden="true" className="size-5 shrink-0 text-marca" /> : null}
      <span className="min-w-0">{children}</span>
    </label>
  );
}

/**
 * Reportar un problema (ADR 068, ADR 131): todo en una sola pantalla para cargar lo que se sepa y enviar rápido.
 * Solo "¿Qué pasa?" es obligatorio; el equipo es opcional (lista, QR o "No sé cuál es") y el local viene elegido.
 */
export function NuevoProblema({
  locales,
  equipos,
  equipoInicial,
  localInicial = '',
}: {
  locales: Opcion[];
  equipos: Array<Opcion & { localId: string }>;
  equipoInicial: string;
  /** El local elegido en el portal (ADR 128). */
  localInicial?: string;
}) {
  const inicial = equipos.find((e) => e.id === equipoInicial);
  const [localId, setLocalId] = useState(inicial?.localId ?? (locales.some((l) => l.id === localInicial) ? localInicial : locales.length === 1 ? locales[0]!.id : ''));
  const [equipoId, setEquipoId] = useState(inicial ? inicial.id : '');
  const [urgencia, setUrgencia] = useState<(typeof URGENCIAS)[number]>('media');
  const [fotos, setFotos] = useState<File[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [preparando, setPreparando] = useState(false);
  const [estado, accion] = useActionState<EstadoReporte, FormData>(reportarProblema, {});
  const [enviando, iniciar] = useTransition();

  const delLocal = equipos.filter((e) => e.localId === localId);
  const error = aviso ?? estado.mensaje;

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(ev) => {
        ev.preventDefault();
        const datos = new FormData(ev.currentTarget);
        datos.set('localId', localId);
        datos.set('equipoId', equipoId);
        datos.set('urgencia', urgencia);
        for (const f of fotos) datos.append('fotos', f);
        iniciar(() => accion(datos));
      }}
    >
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      {locales.length > 1 ? (
        <Campo etiqueta={textos.etiquetas.enQueLocal} error={estado.errores?.localId}>
          <Selector
            value={localId}
            onChange={(ev) => {
              setLocalId(ev.target.value);
              setEquipoId('');
            }}
          >
            <option value="">—</option>
            {locales.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
      ) : null}
      <Campo etiqueta={textos.etiquetas.contaQuePasa} error={estado.errores?.titulo}>
        <Entrada name="titulo" maxLength={120} required autoComplete="off" />
      </Campo>
      <div className="flex flex-col gap-3">
        <Campo etiqueta={textos.etiquetas.queEquipo} opcional ayuda={textos.ayudas.equipoOpcional}>
          <Selector value={equipoId} onChange={(ev) => setEquipoId(ev.target.value)} disabled={!localId}>
            <option value="">{textos.botones.noSeCualEs}</option>
            {delLocal.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <EscanerQr
          alLeer={async (texto) => {
            const r = await buscarEquipoQr(texto);
            const hallado = equipos.find((e) => e.id === r.equipoId);
            if (!hallado) {
              setAviso(r.mensaje ?? textos.mensajes.equipoNoEncontrado);
              return;
            }
            setAviso(null);
            setLocalId(hallado.localId);
            setEquipoId(hallado.id);
          }}
        />
      </div>
      <Campo etiqueta={textos.etiquetas.descripcion} opcional error={estado.errores?.descripcion}>
        <AreaTexto name="descripcion" maxLength={4000} rows={3} />
      </Campo>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lg font-semibold">{textos.etiquetas.queTanUrgente}</legend>
        <div className="grid grid-cols-2 gap-3">
          {URGENCIAS.map((u) => (
            <Eleccion key={u} grupo="urgencia" elegida={u === urgencia} onElegir={() => setUrgencia(u)}>
              {PRIORIDAD_ORDEN[u].texto}
            </Eleccion>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-lg font-semibold">{textos.etiquetas.fotos}</legend>
        <p className="text-texto-2">{textos.mensajes.hastaTresFotos}</p>
        {fotos.length > 0 ? (
          <ul className="grid grid-cols-3 gap-3">
            {fotos.map((f, i) => (
              <li key={`${f.name}-${i}`} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local de la foto elegida. */}
                <img src={URL.createObjectURL(f)} alt={f.name} className="aspect-square w-full rounded border border-borde object-cover" />
                <button
                  type="button"
                  onClick={() => setFotos(fotos.filter((_, j) => j !== i))}
                  aria-label={`${textos.botones.quitarFoto} ${i + 1}`}
                  className="absolute right-1 top-1 inline-flex size-11 items-center justify-center rounded-full bg-superficie/90 shadow"
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {fotos.length < MAX_FOTOS_REPORTE ? (
          <label className="inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-borde px-4 text-lg font-semibold text-marca hover:bg-superficie-2">
            <Camera aria-hidden="true" className="size-5" />
            {textos.botones.agregarFoto}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={async (ev) => {
                const original = ev.target.files?.[0];
                ev.target.value = '';
                if (!original) return;
                setPreparando(true);
                const chica = await achicarFoto(original);
                setPreparando(false);
                if (chica.size > TAMANO_MAXIMO_ARCHIVO) {
                  setAviso(textos.mensajes.archivoPesado);
                  return;
                }
                setAviso(null);
                setFotos((previas) => [...previas, chica].slice(0, MAX_FOTOS_REPORTE));
              }}
            />
          </label>
        ) : null}
      </fieldset>
      <Boton type="submit" tamano="grande" className="w-full" icono={<Send className="size-5" />} cargando={enviando || preparando}>
        {textos.botones.enviarPedido}
      </Boton>
    </form>
  );
}
