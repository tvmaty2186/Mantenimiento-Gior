'use client';

import { useRef, useState } from 'react';
import { Paperclip, Pen, Trash2 } from 'lucide-react';
import { LIENZO_FIRMA, firmaValida, trazosAPath, type ValorCampo } from '@gior/shared';
import { Boton, PanelFirma, textos } from '@gior/ui';

/** Sube un archivo de la OT a Storage y devuelve el adjunto (ADR 098). */
export type SubirAdjunto = (datos: FormData) => Promise<{ adjunto_id: string; nombre: string } | { mensaje: string }>;

type Adjunto = { adjunto_id: string; nombre?: string };

const MIMES: Record<string, string> = {
  pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png', xlsx: '.xlsx', xls: '.xls', csv: '.csv',
  docx: '.docx', doc: '.doc', txt: '.txt', dwg: '.dwg',
};

/** Fotos o archivos de una pregunta, completada desde el panel: cada uno se sube al elegirlo. */
export function AdjuntosCampo({
  tipo,
  etiqueta,
  valor,
  alCambiar,
  max,
  extensiones,
  subir,
}: {
  tipo: 'imagen' | 'archivo';
  etiqueta: string;
  valor: ValorCampo | undefined;
  alCambiar: (v: ValorCampo | undefined) => void;
  max: number;
  extensiones?: readonly string[];
  subir: SubirAdjunto;
}) {
  const lista = Array.isArray(valor) ? (valor as Adjunto[]) : [];
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const accept = tipo === 'imagen' ? 'image/jpeg,image/png,image/webp' : (extensiones ?? []).map((e) => MIMES[e] ?? `.${e}`).join(',');

  async function elegir(archivos: FileList | null) {
    const elegidos = [...(archivos ?? [])].slice(0, max - lista.length);
    if (elegidos.length === 0) return;
    setSubiendo(true);
    setError(null);
    let nueva = lista;
    for (const a of elegidos) {
      const datos = new FormData();
      datos.set('archivo', a);
      if (tipo === 'imagen') datos.set('soloImagen', 'si');
      if (extensiones?.length) datos.set('extensiones', extensiones.join(','));
      const r = await subir(datos);
      if ('mensaje' in r) {
        setError(r.mensaje);
        break;
      }
      nueva = [...nueva, r];
      alCambiar(nueva as unknown as ValorCampo);
    }
    setSubiendo(false);
    if (entrada.current) entrada.current.value = '';
  }

  return (
    <div className="flex flex-col gap-2">
      {lista.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {lista.map((a, i) => (
            <li key={a.adjunto_id} className="flex flex-wrap items-center gap-3">
              <span className="min-w-0 [overflow-wrap:anywhere]">{a.nombre ?? '—'}</span>
              <Boton
                variante="secundario"
                tamano="compacto"
                icono={<Trash2 className="size-4" />}
                onClick={() => {
                  const resto = lista.filter((_, j) => j !== i);
                  alCambiar(resto.length ? (resto as unknown as ValorCampo) : undefined);
                }}
              >
                {textos.botones.quitar}
              </Boton>
            </li>
          ))}
        </ul>
      ) : null}
      {lista.length < max ? (
        <div>
          <input
            ref={entrada}
            type="file"
            className="sr-only"
            aria-label={etiqueta}
            accept={accept}
            multiple={max - lista.length > 1}
            onChange={(e) => void elegir(e.currentTarget.files)}
          />
          <Boton variante="secundario" icono={<Paperclip className="size-5" />} cargando={subiendo} onClick={() => entrada.current?.click()}>
            {subiendo ? textos.mensajes.subiendoArchivo : tipo === 'imagen' ? textos.botones.agregarFoto : textos.botones.subirArchivo}
          </Boton>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="font-semibold text-peligro">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Dibuja la firma como PNG (fondo blanco, trazo negro) en el lienzo fijo de 600 × 200. */
async function firmaPng(trazos: unknown): Promise<Blob | null> {
  if (!firmaValida(trazos)) return null;
  const lienzo = document.createElement('canvas');
  lienzo.width = LIENZO_FIRMA.ancho;
  lienzo.height = LIENZO_FIRMA.alto;
  const ctx = lienzo.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(trazosAPath(trazos)));
  return new Promise((ok) => lienzo.toBlob(ok, 'image/png'));
}

/** Firma de una pregunta completada desde el panel: se dibuja, se guarda como PNG y se sube. */
export function FirmaCampo({
  etiqueta,
  valor,
  alCambiar,
  subir,
}: {
  etiqueta: string;
  valor: ValorCampo | undefined;
  alCambiar: (v: ValorCampo | undefined) => void;
  subir: SubirAdjunto;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cargada = !!valor && typeof valor === 'object' && 'adjunto_id' in valor;

  if (cargada) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-semibold text-exito">{textos.mensajes.firmaCargada}</span>
        <Boton variante="secundario" tamano="compacto" icono={<Trash2 className="size-4" />} onClick={() => alCambiar(undefined)}>
          {textos.botones.quitar}
        </Boton>
      </div>
    );
  }

  async function usar() {
    setError(null);
    const oculto = caja.current?.querySelector<HTMLInputElement>('input[type="hidden"]');
    let trazos: unknown = null;
    try {
      trazos = oculto?.value ? JSON.parse(oculto.value) : null;
    } catch {
      trazos = null;
    }
    const png = await firmaPng(trazos);
    if (!png) {
      setError(textos.mensajes.firmaVacia);
      return;
    }
    setSubiendo(true);
    const datos = new FormData();
    datos.set('archivo', new File([png], `firma-${Date.now()}.png`, { type: 'image/png' }));
    datos.set('soloImagen', 'si');
    const r = await subir(datos);
    setSubiendo(false);
    if ('mensaje' in r) setError(r.mensaje);
    else alCambiar(r as unknown as ValorCampo);
  }

  return (
    <div ref={caja} className="flex flex-col gap-2">
      <PanelFirma name="firmaFormulario" etiqueta={etiqueta} textoBorrar={textos.botones.borrarFirma} />
      <div className="flex flex-wrap gap-2">
        <Boton variante="secundario" icono={<Pen className="size-5" />} cargando={subiendo} onClick={() => void usar()}>
          {textos.botones.usarFirma}
        </Boton>
      </div>
      {error ? (
        <p role="alert" className="font-semibold text-peligro">
          {error}
        </p>
      ) : null}
    </div>
  );
}
