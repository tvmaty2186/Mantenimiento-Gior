'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Film, Send, X } from 'lucide-react';
import {
  ACEPTA_VIDEOS,
  AFECTA_VENTA,
  MAX_VIDEOS_REPORTE,
  PELIGROS,
  TAMANO_MAXIMO_ARCHIVO,
  prioridadDelReporte,
  tamanoLegible,
  telefonoValido,
  type AfectaVenta,
  type Funciona,
  type Peligro,
  type TipoVideo,
} from '@gior/shared';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Selector, cx, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { PRIORIDAD_ORDEN } from '@/componentes/estados';
import { achicarFoto } from '@/lib/fotos';
import { TEXTO_AFECTA, TEXTO_PELIGRO } from '@/lib/reporte';
import { MAX_FOTOS_REPORTE } from '@/lib/portal';
import { huellaVideo, revisarVideo, subirVideoDirecto } from '@/lib/videos-cliente';
import { registrarVideoReporte, reportarProblema, type EstadoReporte } from '../acciones';

interface Opcion {
  id: string;
  nombre: string;
}

/** Opción de la lista para escribir el equipo a mano. */
const ESCRIBIR = '-';
const T = textos.reporte;
const P = textos.portal;

/** Pregunta con botones grandes (ADR 181): un toque, sin abrir listas. Tocar el elegido lo destilda. */
function Opciones<V extends string>({
  pregunta,
  opciones,
  valor,
  elegir,
  multiple = false,
}: {
  pregunta: string;
  opciones: ReadonlyArray<readonly [V, string]>;
  valor: V[];
  elegir: (v: V[]) => void;
  multiple?: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-base font-semibold">
        {pregunta} {multiple ? null : <span className="font-normal text-texto-2">(opcional)</span>}
      </legend>
      {/* Botones en una línea cada uno; si no entran, pasan al renglón de abajo (doc 11 §4.1). */}
      <div className="flex flex-wrap gap-2">
        {opciones.map(([v, texto]) => {
          const activo = valor.includes(v);
          return (
            <button
              key={v}
              type="button"
              aria-pressed={activo}
              onClick={() => elegir(multiple ? (activo ? valor.filter((x) => x !== v) : [...valor, v]) : activo ? [] : [v])}
              className={cx(
                'min-h-12 flex-1 basis-auto whitespace-nowrap rounded-lg border-2 px-4 text-base font-semibold',
                activo ? 'border-marca bg-marca-suave text-marca' : 'border-borde bg-fondo text-texto hover:bg-superficie-2',
              )}
            >
              {texto}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/**
 * Reportar un problema desde el portal, todo en una sola pantalla (ADR 135 y 157): equipo (de la lista o escrito),
 * especialidad, qué pasa, tres preguntas con botones (la prioridad sale de ahí, ADR 181), fotos y contacto. Solo hace falta escribir qué pasa. El local es el que está
 * elegido en el portal (ADR 128). Las fotos (hasta 3) viajan con el formulario; los videos (hoy apagados, ADR 153) los
 * sube el navegador directo a Storage una vez creado el pedido.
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
  const [escrito, setEscrito] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [funciona, setFunciona] = useState<Funciona[]>([]);
  const [hayPeligro, setHayPeligro] = useState<Array<'si' | 'no'>>([]);
  const [peligros, setPeligros] = useState<Peligro[]>([]);
  const [venta, setVenta] = useState<AfectaVenta[]>([]);
  const prioridad = prioridadDelReporte({ funciona: funciona[0] ?? null, afectaVenta: venta[0] ?? null, hayPeligro: hayPeligro[0] === 'si' });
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
  // Sin equipos cargados en el local no hay lista: se escribe directamente.
  const escribe = !!localId && (equipoId === ESCRIBIR || delLocal.length === 0);
  const objeto = equipo?.nombre ?? ((escribe && escrito.trim()) || (area?.nombre ?? ''));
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
    if (!descripcion.trim()) e.descripcion = T.contaQuePasa;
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
    datos.set('areaId', equipo?.areaId ?? areaId);
    datos.set('objeto', objeto.slice(0, 100));
    datos.set('descripcion', descripcion);
    datos.set('funciona', funciona[0] ?? '');
    datos.set('afectaVenta', venta[0] ?? '');
    datos.set('hayPeligro', hayPeligro[0] ?? '');
    if (hayPeligro[0] === 'si') for (const p of peligros) datos.append('peligros', p);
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

      {delLocal.length > 0 || !localId ? (
        <Campo etiqueta={textos.etiquetas.queEquipo} opcional>
          <Selector value={equipo || equipoId === ESCRIBIR ? equipoId : ''} disabled={!localId} onChange={(ev) => { setEquipoId(ev.target.value); setAreaId(''); setAviso(null); }}>
            <option value="">{T.noSeEquipo}</option>
            {delLocal.map((e) => (
              <option key={e.id} value={e.id}>{e.nombre}</option>
            ))}
            <option value={ESCRIBIR}>{T.escriboEquipo}</option>
          </Selector>
        </Campo>
      ) : null}
      {escribe ? (
        <Campo etiqueta={T.equipoEscrito} opcional error={errorCampo('objeto')}>
          <Entrada name="equipoEscrito" maxLength={60} autoComplete="off" value={escrito} onChange={(ev) => setEscrito(ev.target.value)} />
        </Campo>
      ) : null}
      {equipo?.areaId ? null : (
        <Campo etiqueta={T.especialidad} opcional>
          <Selector value={areaId} onChange={(ev) => setAreaId(ev.target.value)}>
            <option value="">{T.noSeTipo}</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>{a.nombre}</option>
            ))}
          </Selector>
        </Campo>
      )}

      <Campo etiqueta={T.queProblema} error={errorCampo('descripcion')}>
        <AreaTexto name="descripcion" maxLength={4000} rows={4} value={descripcion} onChange={(ev) => { setDescripcion(ev.target.value); setAviso(null); }} />
      </Campo>
      <Opciones
        pregunta={P.funcionaPregunta}
        opciones={[['si', P.funcionaSi], ['a_medias', P.funcionaAMedias], ['no', P.funcionaNo]] as const}
        valor={funciona}
        elegir={setFunciona}
      />
      <Opciones pregunta={P.peligroPregunta} opciones={[['no', P.peligroNo], ['si', P.peligroSi]] as const} valor={hayPeligro} elegir={setHayPeligro} />
      {hayPeligro[0] === 'si' ? (
        <Opciones pregunta={P.cualPeligro} opciones={PELIGROS.map((p) => [p, TEXTO_PELIGRO[p]] as const)} valor={peligros} elegir={setPeligros} multiple />
      ) : null}
      <Opciones pregunta={P.ventaPregunta} opciones={AFECTA_VENTA.map((a) => [a, TEXTO_AFECTA[a]] as const)} valor={venta} elegir={setVenta} />
      <p className="text-sm text-texto-2" data-prueba="prioridad-calculada">
        {P.prioridadCalculada.replace('{prioridad}', PRIORIDAD_ORDEN[prioridad].texto)}
      </p>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-lg font-semibold">{MAX_VIDEOS_REPORTE > 0 ? T.fotosVideos : T.fotos}</legend>
        <p className="text-texto-2">
          {`${T.fotoChapita} `}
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
                multiple
                className="sr-only"
                data-prueba="agregar-foto"
                onChange={async (ev) => {
                  // Sin "capture": deja elegir de la galería o sacar la foto, y varias a la vez (ADR 181).
                  const elegidas = [...(ev.target.files ?? [])].slice(0, MAX_FOTOS_REPORTE - fotos.length);
                  ev.target.value = '';
                  if (elegidas.length === 0) return;
                  setPreparando(true);
                  const chicas = await Promise.all(elegidas.map((f) => achicarFoto(f)));
                  setPreparando(false);
                  if (chicas.some((c) => c.size > TAMANO_MAXIMO_ARCHIVO)) setAviso(textos.mensajes.archivoPesado);
                  else setAviso(null);
                  const buenas = chicas.filter((c) => c.size <= TAMANO_MAXIMO_ARCHIVO);
                  setFotos((previas) => [...previas, ...buenas].slice(0, MAX_FOTOS_REPORTE));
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
