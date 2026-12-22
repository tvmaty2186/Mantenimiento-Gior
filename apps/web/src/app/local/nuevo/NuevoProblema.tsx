'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Camera, Check, Film, Send, X } from 'lucide-react';
import {
  AFECTA_VENTA,
  DESDE_CUANDO,
  FUNCIONA,
  ACEPTA_VIDEOS,
  HORARIO_ACCESO,
  MAX_VIDEOS_REPORTE,
  PELIGROS,
  SINTOMAS,
  TAMANO_MAXIMO_ARCHIVO,
  telefonoValido,
  urgenciaDelReporte,
  type AfectaVenta,
  type DesdeCuando,
  type Funciona,
  type HorarioAcceso,
  type Peligro,
  type Sintoma,
  type TipoVideo,
  tamanoLegible,
} from '@gior/shared';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Insignia, Selector, cx, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { EscanerQr } from '@/componentes/EscanerQr';
import { PRIORIDAD_ORDEN } from '@/componentes/estados';
import { achicarFoto } from '@/lib/fotos';
import { MAX_FOTOS_REPORTE } from '@/lib/portal';
import { CONSEJO_PELIGRO, TEXTO_AFECTA, TEXTO_DESDE, TEXTO_FUNCIONA, TEXTO_HORARIO, TEXTO_PELIGRO, TEXTO_SINTOMA } from '@/lib/reporte';
import { huellaVideo, revisarVideo, subirVideoDirecto } from '@/lib/videos-cliente';
import { buscarEquipoQr, registrarVideoReporte, reportarProblema, type EstadoReporte } from '../acciones';

interface Opcion {
  id: string;
  nombre: string;
}

const OTRO_TIPO = '-';
const T = textos.reporte;

/** Opción grande: un radio (una sola) o un checkbox (varias) con su etiqueta; se elige también con el teclado. */
function Eleccion({
  grupo,
  elegida,
  onElegir,
  varias = false,
  peligro = false,
  children,
}: {
  grupo: string;
  elegida: boolean;
  onElegir: () => void;
  varias?: boolean;
  peligro?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cx(
        'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-lg [overflow-wrap:anywhere]',
        'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-foco',
        elegida
          ? peligro
            ? 'border-peligro bg-peligro-suave font-semibold'
            : 'border-marca bg-marca-suave font-semibold'
          : 'border-borde bg-superficie hover:bg-superficie-2',
      )}
    >
      <input type={varias ? 'checkbox' : 'radio'} name={grupo} checked={elegida} onChange={onElegir} className="sr-only" />
      {elegida ? <Check aria-hidden="true" className={cx('size-5 shrink-0', peligro ? 'text-peligro' : 'text-marca')} /> : null}
      <span className="min-w-0">{children}</span>
    </label>
  );
}

/** Pregunta con opciones de una sola respuesta. */
function Pregunta<V extends string>({
  titulo,
  grupo,
  valores,
  textosOpciones,
  valor,
  onElegir,
  columnas = 3,
}: {
  titulo: string;
  grupo: string;
  valores: readonly V[];
  textosOpciones: Record<V, string>;
  valor: V | '';
  onElegir: (v: V) => void;
  columnas?: 2 | 3;
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-lg font-semibold">{titulo}</legend>
      <div className={cx('grid gap-3', columnas === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
        {valores.map((v) => (
          <Eleccion key={v} grupo={grupo} elegida={v === valor} onElegir={() => onElegir(v)}>
            {textosOpciones[v]}
          </Eleccion>
        ))}
      </div>
    </fieldset>
  );
}

function alternar<V>(lista: V[], v: V): V[] {
  return lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v];
}

/**
 * Reportar un problema desde el portal, todo en una sola pantalla (ADR 131 y 135): se completa lo que se sepa y se
 * envía. Solo hace falta contar qué pasa (una opción o escrito). El local es el que está elegido en el portal
 * (ADR 128) y el equipo es opcional. Fotos (hasta 3) y videos cortos (hasta 2, 30 MB): las fotos viajan con el
 * formulario; los videos los sube el navegador directo a Storage una vez creado el pedido.
 */
export function NuevoProblema({
  locales,
  equipos,
  areas,
  equipoInicial,
  localInicial = '',
  contactoInicial,
  demo = false,
}: {
  locales: Opcion[];
  equipos: Array<Opcion & { localId: string; areaId: string | null }>;
  areas: Opcion[];
  equipoInicial: string;
  /** El local elegido en el portal (ADR 128): se usa ese, sin preguntar (ADR 135). */
  localInicial?: string;
  contactoInicial: { nombre: string; telefono: string };
  /** Modo demostración: los videos van a /api/demo/video en lugar de Storage. */
  demo?: boolean;
}) {
  const router = useRouter();
  const inicial = equipos.find((e) => e.id === equipoInicial);
  const localFijo = inicial?.localId ?? (locales.some((l) => l.id === localInicial) ? localInicial : locales.length === 1 ? locales[0]!.id : '');
  const [localId, setLocalId] = useState(localFijo);
  const [equipoId, setEquipoId] = useState(inicial ? inicial.id : '');
  const [areaId, setAreaId] = useState('');
  const [sintomas, setSintomas] = useState<Sintoma[]>([]);
  const [peligros, setPeligros] = useState<Peligro[]>([]);
  const [descripcion, setDescripcion] = useState('');
  const [funciona, setFunciona] = useState<Funciona | ''>('');
  const [afectaVenta, setAfectaVenta] = useState<AfectaVenta | ''>('');
  const [desde, setDesde] = useState<DesdeCuando | ''>('');
  const [horario, setHorario] = useState<HorarioAcceso | ''>('');
  const [horarioDetalle, setHorarioDetalle] = useState('');
  const [contactoNombre, setContactoNombre] = useState(contactoInicial.nombre);
  const [contactoTelefono, setContactoTelefono] = useState(contactoInicial.telefono);
  const [fotos, setFotos] = useState<File[]>([]);
  const [videos, setVideos] = useState<Array<{ archivo: File; tipo: TipoVideo }>>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [preparando, setPreparando] = useState(false);
  const [subiendo, setSubiendo] = useState<string | null>(null);
  const [estado, accion] = useActionState<EstadoReporte, FormData>(reportarProblema, {});
  const [enviando, iniciar] = useTransition();

  const delLocal = equipos.filter((e) => e.localId === localId);
  const local = locales.find((l) => l.id === localId);
  const equipo = equipos.find((e) => e.id === equipoId);
  const area = areas.find((a) => a.id === areaId);
  const sinEquipo = !equipo;
  const objeto = equipo?.nombre ?? area?.nombre ?? T.otroProblema;
  const urgencia = urgenciaDelReporte({ peligros, funciona: funciona || null, afectaVenta: afectaVenta || null });
  const error = aviso ?? estado.mensaje;
  const erroresServidor = estado.errores ?? {};

  // Creado el pedido, se suben los videos directo a Storage y se registran; después se abre el pedido.
  const creado = estado.creado;
  useEffect(() => {
    if (!creado) return;
    let cancelado = false;
    (async () => {
      let videosFallaron = false;
      for (const [i, v] of videos.entries()) {
        const ruta = creado.rutas[i];
        if (!ruta) break;
        setSubiendo(textos.mensajes.subiendoVideo.replace('{n}', String(i + 1)).replace('{total}', String(videos.length)));
        const subido = await subirVideoDirecto(ruta, v.archivo, v.tipo, demo);
        const registrado = subido
          ? await registrarVideoReporte(creado.ticketId, {
              ruta, nombre: v.archivo.name || `video-${i + 1}`, tipoMime: v.tipo, tamano: v.archivo.size, sha256: await huellaVideo(v.archivo),
            })
          : { ok: false };
        if (!registrado.ok) videosFallaron = true;
      }
      if (cancelado) return;
      router.replace(`/local/tickets/${creado.ticketId}?creado=1${creado.fotosFallaron ? '&fotos=0' : ''}${videosFallaron ? '&videos=0' : ''}`);
    })();
    return () => {
      cancelado = true;
    };
    // Corre una sola vez, cuando la acción devuelve el pedido creado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creado]);

  const enviar = () => {
    const e: Record<string, string> = {};
    if (!localId) e.local = 'Elegí el local.';
    if (!sintomas.length && !peligros.length && !descripcion.trim()) e.sintomas = T.contaQuePasa;
    if (contactoTelefono.trim() && !telefonoValido(contactoTelefono)) e.contactoTelefono = T.telefonoInvalido;
    if (Object.keys(e).length) {
      setErrores(e);
      setAviso(Object.values(e)[0]!);
      window.scrollTo?.({ top: 0 });
      return;
    }
    setErrores({});
    setAviso(null);
    const datos = new FormData();
    datos.set('localId', localId);
    datos.set('equipoId', equipo?.id ?? '');
    datos.set('areaId', equipo ? (equipo.areaId ?? '') : areaId === OTRO_TIPO ? '' : areaId);
    datos.set('objeto', objeto);
    for (const s of sintomas) datos.append('sintomas', s);
    for (const p of peligros) datos.append('peligros', p);
    datos.set('descripcion', descripcion);
    datos.set('funciona', funciona);
    datos.set('afectaVenta', afectaVenta);
    datos.set('desde', desde);
    datos.set('horario', horario);
    datos.set('horarioDetalle', horario === 'otro' ? horarioDetalle : '');
    datos.set('contactoNombre', contactoNombre);
    datos.set('contactoTelefono', contactoTelefono);
    for (const f of fotos) datos.append('fotos', f);
    for (const v of videos) datos.append('videos', v.tipo);
    iniciar(() => accion(datos));
  };

  const errorCampo = (c: string) => errores[c] ?? erroresServidor[c];

  return (
    <div className="flex flex-col gap-6">
      <p className="text-texto-2">{T.completaLoQueSepas}</p>
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      {subiendo ? <Alerta tono="info">{subiendo}</Alerta> : null}

      {localFijo && local ? (
        <div className="hoja flex flex-wrap items-center gap-x-4 gap-y-2 p-4" data-prueba="local-del-pedido">
          <p className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            {T.localDelPedido}: <strong>{local.nombre}</strong>
          </p>
          {locales.length > 1 ? (
            <Link href="/local/elegir" className="inline-flex min-h-11 items-center font-semibold text-marca underline">
              {textos.portal.cambiarLocal}
            </Link>
          ) : null}
        </div>
      ) : (
        <Campo etiqueta={textos.etiquetas.enQueLocal} error={errorCampo('local') ?? errorCampo('localId')}>
          <Selector value={localId} onChange={(ev) => { setLocalId(ev.target.value); setEquipoId(''); setAreaId(''); }}>
            <option value="">{textos.etiquetas.elegir}</option>
            {locales.map((l) => (
              <option key={l.id} value={l.id}>{l.nombre}</option>
            ))}
          </Selector>
        </Campo>
      )}

      <div className="flex flex-col gap-3">
        <Campo etiqueta={textos.etiquetas.queEquipo} opcional ayuda={T.equipoOpcionalAyuda}>
          <Selector value={equipo ? equipoId : ''} disabled={!localId} onChange={(ev) => { setEquipoId(ev.target.value); setAreaId(''); setAviso(null); }}>
            <option value="">{T.noEsEquipo}</option>
            {delLocal.map((e) => (
              <option key={e.id} value={e.id}>{e.nombre}</option>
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
            setLocalId(hallado.localId);
            setEquipoId(hallado.id);
            setAreaId('');
            setAviso(null);
          }}
        />
      </div>
      {sinEquipo ? (
        <Campo etiqueta={T.deQueTipo} opcional>
          <Selector value={areaId} onChange={(ev) => setAreaId(ev.target.value)}>
            <option value="">{T.noSeTipo}</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>{a.nombre}</option>
            ))}
            <option value={OTRO_TIPO}>{T.otroTipo}</option>
          </Selector>
        </Campo>
      ) : null}

      <fieldset className="flex flex-col gap-3" aria-describedby={errorCampo('sintomas') ? 'error-sintomas' : undefined}>
        <legend className="mb-1 text-lg font-semibold">{T.quePasa}</legend>
        <p className="mb-2 text-texto-2">{T.marcaTodo}</p>
        {errorCampo('sintomas') ? <p id="error-sintomas" role="alert" className="font-semibold text-peligro">{errorCampo('sintomas')}</p> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          {SINTOMAS.map((s) => (
            <Eleccion key={s} grupo="sintomas" varias elegida={sintomas.includes(s)} onElegir={() => { setSintomas(alternar(sintomas, s)); setAviso(null); }}>
              {TEXTO_SINTOMA[s]}
            </Eleccion>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 flex items-center gap-2 text-lg font-semibold">
          <AlertTriangle aria-hidden="true" className="size-5 text-peligro" />
          {T.hayPeligro}
        </legend>
        <p className="mb-2 text-texto-2">{T.hayPeligroAyuda}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {PELIGROS.map((p) => (
            <Eleccion key={p} grupo="peligros" varias peligro elegida={peligros.includes(p)} onElegir={() => { setPeligros(alternar(peligros, p)); setAviso(null); }}>
              {TEXTO_PELIGRO[p]}
            </Eleccion>
          ))}
        </div>
      </fieldset>
      {peligros.length ? (
        <Alerta tono="peligro">
          <strong>{T.mientrasTanto}</strong>
          <ul className="mt-2 list-disc pl-5">
            {peligros.map((p) => (
              <li key={p}>{CONSEJO_PELIGRO[p]}</li>
            ))}
          </ul>
        </Alerta>
      ) : null}
      <Campo etiqueta={T.algoMas} opcional>
        <AreaTexto name="descripcion" maxLength={4000} rows={3} value={descripcion} onChange={(ev) => { setDescripcion(ev.target.value); setAviso(null); }} />
      </Campo>

      <Pregunta titulo={T.funciona} grupo="funciona" valores={FUNCIONA} textosOpciones={TEXTO_FUNCIONA} valor={funciona} onElegir={setFunciona} />
      <Pregunta titulo={T.afectaVenta} grupo="afecta" valores={AFECTA_VENTA} textosOpciones={TEXTO_AFECTA} valor={afectaVenta} onElegir={setAfectaVenta} />
      <Pregunta titulo={T.desde} grupo="desde" valores={DESDE_CUANDO} textosOpciones={TEXTO_DESDE} valor={desde} onElegir={setDesde} />
      <div className="hoja flex flex-col gap-1 p-4" data-prueba="urgencia-calculada">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          {T.urgencia}
          <Insignia tono={PRIORIDAD_ORDEN[urgencia].tono}>{PRIORIDAD_ORDEN[urgencia].texto}</Insignia>
        </p>
        <p className="text-texto-2">{T.urgenciaAyuda}</p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-lg font-semibold">{MAX_VIDEOS_REPORTE > 0 ? T.fotosVideos : T.fotos}</legend>
        <p className="text-texto-2">
          {sinEquipo ? `${T.fotoChapita} ` : ''}
          {textos.mensajes.hastaTresFotos}{MAX_VIDEOS_REPORTE > 0 ? ` ${textos.mensajes.hastaDosVideos}` : ''}
        </p>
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
        {videos.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {videos.map((v, i) => (
              <li key={`${v.archivo.name}-${i}`} className="flex items-center gap-3 rounded-lg border border-borde p-2">
                <Film aria-hidden="true" className="size-5 shrink-0 text-texto-2" />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {v.archivo.name || `Video ${i + 1}`} <span className="numeros text-texto-2">· {tamanoLegible(v.archivo.size)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setVideos(videos.filter((_, j) => j !== i))}
                  aria-label={`${textos.botones.quitarVideo} ${i + 1}`}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-superficie-2"
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row">
          {fotos.length < MAX_FOTOS_REPORTE ? (
            <label className="inline-flex min-h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-borde px-4 text-lg font-semibold text-marca hover:bg-superficie-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-foco">
              <Camera aria-hidden="true" className="size-5" />
              {textos.botones.agregarFoto}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                data-prueba="agregar-foto"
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
          {videos.length < MAX_VIDEOS_REPORTE ? (
            <label className="inline-flex min-h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-borde px-4 text-lg font-semibold text-marca hover:bg-superficie-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-foco">
              <Film aria-hidden="true" className="size-5" />
              {textos.botones.agregarVideo}
              <input
                type="file"
                accept={ACEPTA_VIDEOS}
                capture="environment"
                className="sr-only"
                data-prueba="agregar-video"
                onChange={async (ev) => {
                  const archivo = ev.target.files?.[0];
                  ev.target.value = '';
                  if (!archivo) return;
                  const r = await revisarVideo(archivo);
                  if ('error' in r) {
                    setAviso(r.error === 'tamano' ? textos.mensajes.videoPesado : textos.mensajes.videoNoPermitido);
                    return;
                  }
                  setAviso(null);
                  setVideos((previos) => [...previos, { archivo, tipo: r.tipo }].slice(0, MAX_VIDEOS_REPORTE));
                }}
              />
            </label>
          ) : null}
        </div>
      </fieldset>

      <Pregunta titulo={T.horario} grupo="horario" valores={HORARIO_ACCESO} textosOpciones={TEXTO_HORARIO} valor={horario} columnas={2} onElegir={setHorario} />
      {horario === 'otro' ? (
        <Campo etiqueta={T.horarioDetalle} opcional>
          <Entrada name="horarioDetalle" maxLength={120} autoComplete="off" value={horarioDetalle} onChange={(ev) => setHorarioDetalle(ev.target.value)} />
        </Campo>
      ) : null}
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-lg font-semibold">{T.contacto}</legend>
        <Campo etiqueta={T.nombre} opcional>
          <Entrada name="contactoNombre" maxLength={120} autoComplete="name" value={contactoNombre} onChange={(ev) => setContactoNombre(ev.target.value)} />
        </Campo>
        <Campo etiqueta={T.telefono} opcional error={errorCampo('contactoTelefono')}>
          <Entrada name="contactoTelefono" type="tel" inputMode="tel" maxLength={40} autoComplete="tel" value={contactoTelefono} onChange={(ev) => setContactoTelefono(ev.target.value)} />
        </Campo>
      </fieldset>

      <Boton type="button" tamano="grande" className="w-full" icono={<Send className="size-5" />} cargando={enviando || preparando || !!creado} onClick={enviar}>
        {textos.botones.enviarPedido}
      </Boton>
    </div>
  );
}
