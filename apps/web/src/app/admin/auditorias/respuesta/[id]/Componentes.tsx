'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { Check, MessageSquareWarning, Plus, Save, Send, Trash2, TriangleAlert, CheckCheck } from 'lucide-react';
import { TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Selector, textos } from '@gior/ui';
import type { EstadoHerrAuditada, ItemAuditoria, SituacionAuditada, TipoEntregaHerramienta } from '@/lib/datos/tipos';
import { ESTADO_HERR_AUDITADA, SITUACION_AUDITADA, TIPO_ENTREGA_HERRAMIENTA } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { achicarFoto, reemplazarArchivo } from '@/lib/fotos';
import { agregarItem, enviarAuditoria, quitarItem, responderItem, revisarItem, type EstadoAuditoriaForm, aceptarLasBien } from '../../acciones';

/** Ubicación del celular (si la persona la permite). */
function ubicacion(): Promise<GeolocationPosition | null> {
  return new Promise((ok) => {
    if (!('geolocation' in navigator)) return ok(null);
    navigator.geolocation.getCurrentPosition(ok, () => ok(null), { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 });
  });
}

/** Una herramienta de la auditoría: foto nueva, cómo está y dónde está. */
export function ItemRespuesta({
  respuestaId,
  item,
  tecnicos,
}: {
  respuestaId: string;
  item: ItemAuditoria;
  tecnicos: Array<{ id: string; nombre: string }>;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoAuditoriaForm>(responderItem.bind(null, respuestaId, item.id), {});
  const e = estado.errores ?? {};
  const [situacion, setSituacion] = useState<SituacionAuditada | ''>(item.situacion ?? '');
  const [vista, setVista] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [posicion, setPosicion] = useState<{ lat: number; lng: number } | null>(null);
  const [quitando, iniciarQuitar] = useTransition();
  const [errorQuitar, setErrorQuitar] = useState<string | null>(null);
  useEffect(() => () => (vista ? URL.revokeObjectURL(vista) : undefined), [vista]);

  const elegirFoto = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const campo = ev.target;
    const original = campo.files?.[0];
    setAviso(null);
    if (!original) return setVista(null);
    const foto = await achicarFoto(original);
    if (foto.size > TAMANO_MAXIMO_ARCHIVO) {
      setAviso(textos.mensajes.fotoPesada);
      campo.value = '';
      return setVista(null);
    }
    if (foto !== original) reemplazarArchivo(campo, foto);
    setVista(URL.createObjectURL(foto));
    void ubicacion().then((p) => setPosicion(p ? { lat: p.coords.latitude, lng: p.coords.longitude } : null));
  };

  const otros = tecnicos.filter((t) => t.id !== item.prestadaA);
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <input type="hidden" name="version" value={item.version} />
      <input type="hidden" name="tieneFoto" value={item.fotoId ? 'si' : ''} />
      <input type="hidden" name="lat" value={posicion?.lat ?? ''} />
      <input type="hidden" name="lng" value={posicion?.lng ?? ''} />
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.itemAuditoriaGuardado}</Alerta> : null}
      {errorQuitar ? <Alerta tono="peligro">{errorQuitar}</Alerta> : null}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Campo etiqueta={textos.etiquetas.fotoNueva} ayuda={textos.ayudas.fotoAuditoria} error={aviso ?? e.foto} className="md:col-span-2">
          <Entrada
            type="file"
            name="foto"
            accept="image/*"
            capture="environment"
            onChange={elegirFoto}
            className="py-2 file:mr-3 file:rounded file:border-0 file:bg-marca-suave file:px-3 file:font-semibold file:text-marca"
          />
        </Campo>
        <Campo etiqueta={textos.etiquetas.comoEsta} error={e.estado}>
          <Selector name="estado" defaultValue={item.estado ?? ''}>
            <option value="">—</option>
            {(Object.keys(ESTADO_HERR_AUDITADA) as EstadoHerrAuditada[]).map((x) => (
              <option key={x} value={x}>
                {ESTADO_HERR_AUDITADA[x].texto}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.dondeLaTenes} error={e.situacion}>
          <Selector name="situacion" value={situacion} onChange={(ev) => setSituacion(ev.target.value as SituacionAuditada)}>
            <option value="">—</option>
            {(Object.keys(SITUACION_AUDITADA) as SituacionAuditada[]).map((x) => (
              <option key={x} value={x}>
                {SITUACION_AUDITADA[x].texto}
              </option>
            ))}
          </Selector>
        </Campo>
        {situacion === 'prestada' ? (
          <Campo etiqueta={textos.etiquetas.prestadaA} error={e.prestadaA}>
            <Selector name="prestadaA" defaultValue={item.prestadaA ?? ''}>
              <option value="">—</option>
              {item.prestadaA ? <option value={item.prestadaA}>{item.prestadaANombre ?? '—'}</option> : null}
              {otros.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </Selector>
          </Campo>
        ) : null}
      </div>
      {vista ? (
        // eslint-disable-next-line @next/next/no-img-element -- vista previa local de la foto elegida.
        <img src={vista} alt={textos.etiquetas.fotoNueva} className="h-40 w-auto max-w-full self-start rounded border border-borde object-contain" />
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
          {textos.botones.guardarHerramientaAud}
        </Boton>
        {item.esNueva ? (
          <Boton
            type="button"
            variante="secundario"
            icono={<Trash2 className="size-5" />}
            cargando={quitando}
            onClick={() =>
              iniciarQuitar(async () => {
                const r = await quitarItem(respuestaId, item.id);
                setErrorQuitar(r.mensaje ?? null);
              })
            }
          >
            {textos.botones.quitarHerramientaAud}
          </Boton>
        ) : null}
      </div>
    </form>
  );
}

/** "Tengo otra herramienta que no está en la lista". */
export function AgregarItem({ respuestaId }: { respuestaId: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoAuditoriaForm>(agregarItem.bind(null, respuestaId), {});
  const e = estado.errores ?? {};
  const opciones: TipoEntregaHerramienta[] = ['asignacion', 'prestamo'];
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.queHerramienta} error={e.descripcion}>
          <Entrada name="descripcion" maxLength={120} autoComplete="off" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.tipoEntregaHerr} ayuda={textos.ayudas.modalidadHerramienta} error={e.modalidad}>
          <Selector name="modalidad" defaultValue="asignacion">
            {opciones.map((m) => (
              <option key={m} value={m}>
                {TIPO_ENTREGA_HERRAMIENTA[m]}
              </option>
            ))}
          </Selector>
        </Campo>
      </div>
      <div>
        <Boton type="submit" variante="secundario" icono={<Plus className="size-5" />} cargando={enviando}>
          {textos.botones.agregarHerramientaAud}
        </Boton>
      </div>
    </form>
  );
}

/** Envía la auditoría con la ubicación del celular. Sin ubicación avisa; si se toca de nuevo, la envía igual. */
export function EnviarAuditoria({ respuestaId }: { respuestaId: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoAuditoriaForm>(enviarAuditoria.bind(null, respuestaId), {});
  const [buscando, setBuscando] = useState(false);
  const [sinUbicacion, setSinUbicacion] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);
  const campos = useRef<{ lat: string; lng: string; precision: string }>({ lat: '', lng: '', precision: '' });
  const [, forzar] = useState(0);
  return (
    <form
      ref={formulario}
      onSubmit={async (ev) => {
        if (campos.current.lat || sinUbicacion) return enviar(ev);
        ev.preventDefault();
        const destino = ev.currentTarget;
        setBuscando(true);
        const p = await ubicacion();
        setBuscando(false);
        if (!p) return setSinUbicacion(true);
        campos.current = { lat: String(p.coords.latitude), lng: String(p.coords.longitude), precision: String(Math.round(p.coords.accuracy)) };
        forzar((n) => n + 1);
        requestAnimationFrame(() => destino.requestSubmit());
      }}
      noValidate
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="lat" value={campos.current.lat} />
      <input type="hidden" name="lng" value={campos.current.lng} />
      <input type="hidden" name="precision" value={campos.current.precision} />
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {sinUbicacion && !estado.mensaje ? (
        <Alerta tono="alerta">
          <span className="inline-flex items-center gap-2">
            <TriangleAlert className="size-5 shrink-0" aria-hidden />
            {textos.mensajes.sinUbicacionEnvio}
          </span>
        </Alerta>
      ) : null}
      <div>
        <Boton type="submit" icono={<Send className="size-5" />} cargando={enviando || buscando}>
          {textos.botones.enviarAuditoria}
        </Boton>
      </div>
    </form>
  );
}

/** El pañol acepta u observa una herramienta (observar pide nota). */
export function RevisarItem({ respuestaId, item }: { respuestaId: string; item: ItemAuditoria }) {
  const { estado, enviar, enviando } = useEnvio<EstadoAuditoriaForm>(revisarItem.bind(null, respuestaId, item.id), {});
  // Aceptada: el formulario se va pero el aviso queda en la misma tarjeta, sin que nada salte de lugar.
  if (item.revision === 'aceptada') return estado.ok ? <Alerta tono="exito">{textos.mensajes.itemRevisado}</Alerta> : null;
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-3 border-t border-borde pt-4">
      <input type="hidden" name="version" value={item.version} />
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.itemRevisado}</Alerta> : null}
      <Campo etiqueta={textos.etiquetas.notaRevision} opcional error={estado.errores?.nota}>
        <AreaTexto name="nota" maxLength={300} defaultValue={item.notaRevision ?? ''} />
      </Campo>
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" name="resultado" value="aceptada" icono={<Check className="size-5" />} cargando={enviando}>
          {textos.botones.aceptarItem}
        </Boton>
        <Boton type="submit" name="resultado" value="observada" variante="secundario" icono={<MessageSquareWarning className="size-5" />} disabled={enviando}>
          {textos.botones.observarItem}
        </Boton>
      </div>
    </form>
  );
}

/** Acepta juntas las que están bien (ADR 184). */
export function AceptarLasBien({ respuestaId, items }: { respuestaId: string; items: Array<{ id: string; version: number }> }) {
  const { estado, enviar, enviando } = useEnvio<EstadoAuditoriaForm>(aceptarLasBien.bind(null, respuestaId), {});
  if (items.length === 0) return estado.ok ? <Alerta tono="exito">{textos.oficina.aceptadasLasBien}</Alerta> : null;
  return (
    <form onSubmit={enviar} noValidate className="hoja flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      {items.map((i) => (
        <input key={i.id} type="hidden" name="item" value={`${i.id}:${i.version}`} />
      ))}
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <p className="text-texto-2">{textos.oficina.aceptarLasBienAyuda}</p>
      <Boton type="submit" icono={<CheckCheck className="size-5" />} cargando={enviando}>
        {items.length === 1 ? textos.oficina.aceptarLaBien : textos.oficina.aceptarLasBien.replace('{n}', String(items.length))}
      </Boton>
    </form>
  );
}
