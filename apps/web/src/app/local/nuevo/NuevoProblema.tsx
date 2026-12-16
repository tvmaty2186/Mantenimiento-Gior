'use client';

import { useActionState, useState, useTransition } from 'react';
import { ArrowLeft, ArrowRight, Camera, Check, HelpCircle, Send, X } from 'lucide-react';
import { TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { Alerta, AreaTexto, Boton, Campo, Entrada, cx, textos } from '@gior/ui';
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
const SIN_EQUIPO = '-';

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
 * Reportar un problema (ADR 068): 1) en qué local y qué equipo (lista, QR o "no sé"),
 * 2) qué pasa, qué tan urgente y hasta 3 fotos. Se envía todo junto.
 */
export function NuevoProblema({
  locales,
  equipos,
  equipoInicial,
}: {
  locales: Opcion[];
  equipos: Array<Opcion & { localId: string }>;
  equipoInicial: string;
}) {
  const inicial = equipos.find((e) => e.id === equipoInicial);
  const [localId, setLocalId] = useState(inicial?.localId ?? (locales.length === 1 ? locales[0]!.id : ''));
  const [equipoId, setEquipoId] = useState(inicial ? inicial.id : '');
  const [paso, setPaso] = useState<1 | 2>(inicial ? 2 : 1);
  const [urgencia, setUrgencia] = useState<(typeof URGENCIAS)[number]>('media');
  const [fotos, setFotos] = useState<File[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [preparando, setPreparando] = useState(false);
  const [estado, accion] = useActionState<EstadoReporte, FormData>(reportarProblema, {});
  const [enviando, iniciar] = useTransition();

  const delLocal = equipos.filter((e) => e.localId === localId);
  const local = locales.find((l) => l.id === localId);
  const equipo = equipos.find((e) => e.id === equipoId);
  const error = aviso ?? estado.mensaje;

  const elegirEquipo = (id: string, seguir = false) => {
    setEquipoId(id);
    setAviso(null);
    if (seguir) setPaso(2);
  };

  if (paso === 1) {
    return (
      <div className="flex w-full max-w-3xl flex-col gap-6">
        {aviso ? <Alerta tono="peligro">{aviso}</Alerta> : null}
        {locales.length > 1 ? (
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-lg font-semibold">{textos.etiquetas.enQueLocal}</legend>
            {locales.map((l) => (
              <Eleccion key={l.id} grupo="local" elegida={l.id === localId} onElegir={() => { setLocalId(l.id); setEquipoId(''); }}>
                {l.nombre}
              </Eleccion>
            ))}
          </fieldset>
        ) : null}
        {localId ? (
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-lg font-semibold">{textos.etiquetas.queEquipo}</legend>
            <EscanerQr
              alLeer={async (texto) => {
                const r = await buscarEquipoQr(texto);
                const hallado = equipos.find((e) => e.id === r.equipoId);
                if (!hallado) {
                  setAviso(r.mensaje ?? textos.mensajes.equipoNoEncontrado);
                  return;
                }
                setLocalId(hallado.localId);
                elegirEquipo(hallado.id, true);
              }}
            />
            {delLocal.map((e) => (
              <Eleccion key={e.id} grupo="equipo" elegida={e.id === equipoId} onElegir={() => elegirEquipo(e.id)}>
                {e.nombre}
              </Eleccion>
            ))}
            <Eleccion grupo="equipo" elegida={equipoId === SIN_EQUIPO} onElegir={() => elegirEquipo(SIN_EQUIPO)}>
              <span className="inline-flex items-center gap-2">
                <HelpCircle aria-hidden="true" className="size-5" />
                {textos.botones.noSeCualEs}
              </span>
            </Eleccion>
          </fieldset>
        ) : null}
        {localId && equipoId ? (
          <Boton type="button" tamano="grande" className="w-full" icono={<ArrowRight className="size-5" />} onClick={() => setPaso(2)}>
            {textos.botones.siguiente}
          </Boton>
        ) : null}
      </div>
    );
  }

  return (
    <form
      noValidate
      className="flex w-full max-w-3xl flex-col gap-6"
      onSubmit={(ev) => {
        ev.preventDefault();
        const datos = new FormData(ev.currentTarget);
        datos.set('localId', localId);
        datos.set('equipoId', equipoId === SIN_EQUIPO ? '' : equipoId);
        datos.set('urgencia', urgencia);
        for (const f of fotos) datos.append('fotos', f);
        iniciar(() => accion(datos));
      }}
    >
      <div className="hoja flex flex-wrap items-center gap-3 p-4">
        <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <strong>{local?.nombre}</strong>
          <br />
          {equipo?.nombre ?? textos.botones.noSeCualEs}
        </p>
        <Boton type="button" variante="secundario" icono={<ArrowLeft className="size-5" />} onClick={() => setPaso(1)}>
          {textos.botones.cambiarEquipo}
        </Boton>
      </div>
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.contaQuePasa} error={estado.errores?.titulo}>
        <Entrada name="titulo" maxLength={120} required autoComplete="off" />
      </Campo>
      <Campo etiqueta={textos.etiquetas.descripcion} opcional error={estado.errores?.descripcion}>
        <AreaTexto name="descripcion" maxLength={4000} rows={3} />
      </Campo>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lg font-semibold">{textos.etiquetas.queTanUrgente}</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
            {/* Sin `capture`: el celular ofrece sacar la foto o elegirla de la galería (antes abría solo la cámara). */}
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={async (ev) => {
                const elegidas = Array.from(ev.target.files ?? []).slice(0, MAX_FOTOS_REPORTE - fotos.length);
                ev.target.value = '';
                if (elegidas.length === 0) return;
                setPreparando(true);
                const chicas = await Promise.all(elegidas.map((f) => achicarFoto(f)));
                setPreparando(false);
                const buenas = chicas.filter((f) => f.size <= TAMANO_MAXIMO_ARCHIVO);
                setAviso(buenas.length < chicas.length ? textos.mensajes.archivoPesado : null);
                setFotos((previas) => [...previas, ...buenas].slice(0, MAX_FOTOS_REPORTE));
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
