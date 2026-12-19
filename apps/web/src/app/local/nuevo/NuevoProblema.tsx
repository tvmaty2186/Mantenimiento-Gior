'use client';

import { useActionState, useState, useTransition } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Camera, Check, HelpCircle, Pencil, Send, X } from 'lucide-react';
import {
  AFECTA_VENTA,
  DESDE_CUANDO,
  FUNCIONA,
  HORARIO_ACCESO,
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
} from '@gior/shared';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Insignia, cx, textos } from '@gior/ui';
import { EscanerQr } from '@/componentes/EscanerQr';
import { PRIORIDAD_ORDEN } from '@/componentes/estados';
import { achicarFoto } from '@/lib/fotos';
import { MAX_FOTOS_REPORTE } from '@/lib/portal';
import { CONSEJO_PELIGRO, PASOS_REPORTE, TEXTO_AFECTA, TEXTO_DESDE, TEXTO_FUNCIONA, TEXTO_HORARIO, TEXTO_PELIGRO, TEXTO_SINTOMA } from '@/lib/reporte';
import { buscarEquipoQr, reportarProblema, type EstadoReporte } from '../acciones';

interface Opcion {
  id: string;
  nombre: string;
}

const SIN_EQUIPO = '-';
const OTRO_TIPO = '-';
const T = textos.reporte;
const TOTAL = PASOS_REPORTE.length;
type Paso = 1 | 2 | 3 | 4 | 5;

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
 * Reportar un problema con el reporte guiado (ADR 131): 1) dónde (local, equipo o tipo), 2) qué pasa y si hay peligro,
 * 3) cómo los afecta, 4) fotos, horario y contacto, 5) revisar y enviar. Casi todo con toques.
 */
export function NuevoProblema({
  locales,
  equipos,
  areas,
  equipoInicial,
  localInicial = '',
  contactoInicial,
}: {
  locales: Opcion[];
  equipos: Array<Opcion & { localId: string; areaId: string | null }>;
  areas: Opcion[];
  equipoInicial: string;
  /** El local elegido en el portal (ADR 128). */
  localInicial?: string;
  contactoInicial: { nombre: string; telefono: string };
}) {
  const inicial = equipos.find((e) => e.id === equipoInicial);
  const [paso, setPaso] = useState<Paso>(inicial ? 2 : 1);
  const [localId, setLocalId] = useState(
    inicial?.localId ?? (locales.some((l) => l.id === localInicial) ? localInicial : locales.length === 1 ? locales[0]!.id : ''),
  );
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
  const [aviso, setAviso] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [preparando, setPreparando] = useState(false);
  const [estado, accion] = useActionState<EstadoReporte, FormData>(reportarProblema, {});
  const [enviando, iniciar] = useTransition();

  const delLocal = equipos.filter((e) => e.localId === localId);
  const local = locales.find((l) => l.id === localId);
  const equipo = equipos.find((e) => e.id === equipoId);
  const area = areas.find((a) => a.id === areaId);
  const sinEquipo = equipoId === SIN_EQUIPO;
  const objeto = equipo?.nombre ?? area?.nombre ?? T.otroProblema;
  const urgencia = urgenciaDelReporte({ peligros, funciona: funciona || null, afectaVenta: afectaVenta || null });
  const error = aviso ?? estado.mensaje;

  const ir = (p: Paso) => {
    setAviso(null);
    setErrores({});
    setPaso(p);
    window.scrollTo?.({ top: 0 });
  };

  /** Revisa el paso antes de seguir: devuelve los errores por campo (vacío = está bien). */
  const revisar = (p: Paso): Record<string, string> => {
    const e: Record<string, string> = {};
    if (p === 1) {
      if (!localId) e.local = 'Elegí el local.';
      else if (!equipoId) e.equipo = 'Elegí el equipo.';
      else if (sinEquipo && !areaId) e.tipo = T.elegiTipo;
    }
    if (p === 2 && !sintomas.length && !peligros.length) e.sintomas = T.elegiSintoma;
    if (p === 3 && (!funciona || !afectaVenta || !desde)) e.afecta = T.respondeTodo;
    if (p === 4) {
      if (!horario) e.horario = T.elegiHorario;
      else if (horario === 'otro' && !horarioDetalle.trim()) e.horarioDetalle = T.escribiHorario;
      if (!contactoNombre.trim()) e.contactoNombre = T.escribiNombre;
      if (!telefonoValido(contactoTelefono)) e.contactoTelefono = T.telefonoInvalido;
    }
    return e;
  };

  const siguiente = () => {
    const e = revisar(paso);
    if (Object.keys(e).length) {
      setErrores(e);
      setAviso(Object.values(e)[0]!);
      return;
    }
    ir((paso + 1) as Paso);
  };

  const enviar = () => {
    const datos = new FormData();
    datos.set('localId', localId);
    datos.set('equipoId', sinEquipo ? '' : equipoId);
    datos.set('areaId', sinEquipo ? (areaId === OTRO_TIPO ? '' : areaId) : (equipo?.areaId ?? ''));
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
    iniciar(() => accion(datos));
  };

  const navegacion = (
    <div className="flex flex-col gap-3 sm:flex-row">
      {paso > 1 ? (
        <Boton type="button" variante="secundario" tamano="grande" className="w-full sm:flex-1" icono={<ArrowLeft className="size-5" />} onClick={() => ir((paso - 1) as Paso)}>
          {textos.botones.anterior}
        </Boton>
      ) : null}
      {paso < TOTAL ? (
        <Boton type="button" tamano="grande" className="w-full sm:flex-1" icono={<ArrowRight className="size-5" />} onClick={siguiente}>
          {textos.botones.siguiente}
        </Boton>
      ) : (
        <Boton type="button" tamano="grande" className="w-full sm:flex-1" icono={<Send className="size-5" />} cargando={enviando || preparando} onClick={enviar}>
          {textos.botones.enviarPedido}
        </Boton>
      )}
    </div>
  );

  const resumenDonde = (
    <p className="[overflow-wrap:anywhere]">
      <strong>{local?.nombre}</strong>
      <br />
      {objeto}
    </p>
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm font-semibold text-texto-2" data-prueba="paso-reporte">
          {T.paso.replace('{n}', String(paso)).replace('{total}', String(TOTAL))} · {PASOS_REPORTE[paso - 1]}
        </p>
        <div className="mt-2 grid grid-cols-5 gap-1" aria-hidden="true">
          {PASOS_REPORTE.map((p, i) => (
            <span key={p} className={cx('h-1.5 rounded-full', i < paso ? 'bg-marca' : 'bg-superficie-2')} />
          ))}
        </div>
      </div>

      {paso > 1 && paso < TOTAL ? <div className="hoja p-4">{resumenDonde}</div> : null}
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}

      {paso === 1 ? (
        <>
          {locales.length > 1 ? (
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-3 text-lg font-semibold">{textos.etiquetas.enQueLocal}</legend>
              {locales.map((l) => (
                <Eleccion key={l.id} grupo="local" elegida={l.id === localId} onElegir={() => { setLocalId(l.id); setEquipoId(''); setAreaId(''); }}>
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
                  setEquipoId(hallado.id);
                  setAreaId('');
                  ir(2);
                }}
              />
              {delLocal.map((e) => (
                <Eleccion key={e.id} grupo="equipo" elegida={e.id === equipoId} onElegir={() => { setEquipoId(e.id); setAreaId(''); setAviso(null); }}>
                  {e.nombre}
                </Eleccion>
              ))}
              <Eleccion grupo="equipo" elegida={sinEquipo} onElegir={() => { setEquipoId(SIN_EQUIPO); setAviso(null); }}>
                <span className="inline-flex items-center gap-2">
                  <HelpCircle aria-hidden="true" className="size-5" />
                  {T.noEsEquipo}
                </span>
              </Eleccion>
            </fieldset>
          ) : null}
          {sinEquipo ? (
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-3 text-lg font-semibold">{T.deQueTipo}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {[...areas, { id: OTRO_TIPO, nombre: T.otroTipo }].map((a) => (
                  <Eleccion key={a.id} grupo="tipo" elegida={a.id === areaId} onElegir={() => { setAreaId(a.id); setAviso(null); }}>
                    {a.nombre}
                  </Eleccion>
                ))}
              </div>
            </fieldset>
          ) : null}
        </>
      ) : null}

      {paso === 2 ? (
        <>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-lg font-semibold">{T.quePasa}</legend>
            <p className="mb-2 text-texto-2">{T.marcaTodo}</p>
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
            <AreaTexto name="descripcion" maxLength={4000} rows={3} value={descripcion} onChange={(ev) => setDescripcion(ev.target.value)} />
          </Campo>
        </>
      ) : null}

      {paso === 3 ? (
        <>
          <Pregunta titulo={T.funciona} grupo="funciona" valores={FUNCIONA} textosOpciones={TEXTO_FUNCIONA} valor={funciona} onElegir={(v) => { setFunciona(v); setAviso(null); }} />
          <Pregunta titulo={T.afectaVenta} grupo="afecta" valores={AFECTA_VENTA} textosOpciones={TEXTO_AFECTA} valor={afectaVenta} onElegir={(v) => { setAfectaVenta(v); setAviso(null); }} />
          <Pregunta titulo={T.desde} grupo="desde" valores={DESDE_CUANDO} textosOpciones={TEXTO_DESDE} valor={desde} onElegir={(v) => { setDesde(v); setAviso(null); }} />
          {funciona && afectaVenta ? (
            <div className="hoja flex flex-col gap-1 p-4" data-prueba="urgencia-calculada">
              <p className="flex flex-wrap items-center gap-2 font-semibold">
                {T.urgencia}
                <Insignia tono={PRIORIDAD_ORDEN[urgencia].tono}>{PRIORIDAD_ORDEN[urgencia].texto}</Insignia>
              </p>
              <p className="text-texto-2">{T.urgenciaAyuda}</p>
            </div>
          ) : null}
        </>
      ) : null}

      {paso === 4 ? (
        <>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-lg font-semibold">{textos.etiquetas.fotos}</legend>
            <p className="text-texto-2">{sinEquipo ? T.fotoChapita : textos.mensajes.hastaTresFotos}</p>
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
          <Pregunta titulo={T.horario} grupo="horario" valores={HORARIO_ACCESO} textosOpciones={TEXTO_HORARIO} valor={horario} columnas={2} onElegir={(v) => { setHorario(v); setAviso(null); }} />
          {horario === 'otro' ? (
            <Campo etiqueta={T.horarioDetalle} error={errores.horarioDetalle}>
              <Entrada name="horarioDetalle" maxLength={120} autoComplete="off" value={horarioDetalle} onChange={(ev) => setHorarioDetalle(ev.target.value)} />
            </Campo>
          ) : null}
          <fieldset className="flex flex-col gap-4">
            <legend className="mb-3 text-lg font-semibold">{T.contacto}</legend>
            <Campo etiqueta={T.nombre} error={errores.contactoNombre}>
              <Entrada name="contactoNombre" maxLength={120} autoComplete="name" value={contactoNombre} onChange={(ev) => setContactoNombre(ev.target.value)} />
            </Campo>
            <Campo etiqueta={T.telefono} error={errores.contactoTelefono}>
              <Entrada name="contactoTelefono" type="tel" inputMode="tel" maxLength={40} autoComplete="tel" value={contactoTelefono} onChange={(ev) => setContactoTelefono(ev.target.value)} />
            </Campo>
          </fieldset>
        </>
      ) : null}

      {paso === 5 ? (
        <section aria-label={T.revisar} className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">{T.revisar}</h2>
          {estado.errores && Object.keys(estado.errores).length ? (
            <ul className="list-disc pl-5 text-peligro">
              {Object.values(estado.errores).filter(Boolean).map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          ) : null}
          <Bloque titulo={PASOS_REPORTE[0]} onCambiar={() => ir(1)}>{resumenDonde}</Bloque>
          <Bloque titulo={PASOS_REPORTE[1]} onCambiar={() => ir(2)}>
            {peligros.length ? (
              <p className="font-semibold text-peligro">{T.peligro}: {peligros.map((p) => TEXTO_PELIGRO[p]).join(', ')}</p>
            ) : null}
            {sintomas.length ? <p>{sintomas.map((s) => TEXTO_SINTOMA[s]).join(', ')}</p> : null}
            {descripcion.trim() ? <p className="whitespace-pre-line text-texto-2 [overflow-wrap:anywhere]">{descripcion.trim()}</p> : null}
          </Bloque>
          <Bloque titulo={PASOS_REPORTE[2]} onCambiar={() => ir(3)}>
            <p>{T.funciona} {funciona ? TEXTO_FUNCIONA[funciona] : '—'}</p>
            <p>{T.afectaVenta} {afectaVenta ? TEXTO_AFECTA[afectaVenta] : '—'}</p>
            <p>{T.desde} {desde ? TEXTO_DESDE[desde] : '—'}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2">
              {T.urgencia}
              <Insignia tono={PRIORIDAD_ORDEN[urgencia].tono}>{PRIORIDAD_ORDEN[urgencia].texto}</Insignia>
            </p>
          </Bloque>
          <Bloque titulo={PASOS_REPORTE[3]} onCambiar={() => ir(4)}>
            <p>{textos.etiquetas.fotos}: {fotos.length}</p>
            <p>{T.horarioEtiqueta}: {horario ? (horario === 'otro' ? horarioDetalle.trim() : TEXTO_HORARIO[horario]) : '—'}</p>
            <p className="[overflow-wrap:anywhere]">{T.contactoEtiqueta}: {contactoNombre.trim()} · {contactoTelefono.trim()}</p>
          </Bloque>
        </section>
      ) : null}

      {navegacion}
    </div>
  );
}

function Bloque({ titulo, onCambiar, children }: { titulo: string; onCambiar: () => void; children: React.ReactNode }) {
  return (
    <div className="hoja flex flex-wrap items-start gap-3 p-4">
      <div className="min-w-0 flex-1">
        <h3 className="mb-1 text-sm font-semibold text-texto-2">{titulo}</h3>
        {children}
      </div>
      <Boton type="button" variante="secundario" icono={<Pencil className="size-4" />} onClick={onCambiar} aria-label={`${textos.botones.cambiarEquipo}: ${titulo}`}>
        {textos.botones.cambiarEquipo}
      </Boton>
    </div>
  );
}
