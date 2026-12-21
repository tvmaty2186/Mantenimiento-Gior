'use client';

import { useEffect, useState } from 'react';
import { Download, FileText, Mail } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, textos } from '@gior/ui';
import { armarEml, enlaceMailto, type DatosMailSolicitud } from '@/lib/mailSolicitud';

const CLAVE_PARA = 'gior:mail-solicitud-para';

export type RenglonParaMail = { id: string; descripcion: string; talle: string | null; unidad: string; pide: number };

/** Mandar por mail lo elegido de la solicitud a otro sector, con el PDF del detalle (ADR 143). */
export function MailSolicitud({
  datos,
  renglones,
}: {
  datos: Omit<DatosMailSolicitud, 'renglones' | 'comentario' | 'enlace'>;
  renglones: RenglonParaMail[];
}) {
  const [elegidos, setElegidos] = useState<Record<string, boolean>>(() => Object.fromEntries(renglones.map((r) => [r.id, true])));
  const [cantidades, setCantidades] = useState<Record<string, string>>(() => Object.fromEntries(renglones.map((r) => [r.id, String(r.pide)])));
  const [para, setPara] = useState('');
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [armando, setArmando] = useState(false);
  // Se recuerda el último destinatario en esta PC (preferencia guardada, doc 11).
  useEffect(() => setPara(localStorage.getItem(CLAVE_PARA) ?? ''), []);

  const armar = (): DatosMailSolicitud | null => {
    const lista = renglones
      .filter((r) => elegidos[r.id])
      .map((r) => ({ r, n: Number((cantidades[r.id] ?? '').replace(',', '.')) }));
    if (lista.length === 0) {
      setError(textos.mensajes.elegiAlgunRenglon);
      return null;
    }
    if (lista.some(({ n }) => !Number.isFinite(n) || n <= 0)) {
      setError(textos.mensajes.cantidadMayorACero);
      return null;
    }
    setError(null);
    localStorage.setItem(CLAVE_PARA, para.trim());
    return {
      ...datos,
      comentario: comentario.trim() || null,
      enlace: window.location.href.replace(/[?#].*$/, ''),
      renglones: lista.map(({ r, n }) => ({
        descripcion: r.descripcion,
        talle: r.talle,
        cantidad: `${n.toLocaleString('es-AR', { maximumFractionDigits: 2 })} ${r.unidad}`,
      })),
    };
  };

  const bajar = (contenido: BlobPart, tipo: string, nombre: string) => {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const pdf = async (d: DatosMailSolicitud) => (await import('@/lib/pdfSolicitud')).pdfSolicitud(d);

  const conPdf = async () => {
    const d = armar();
    if (!d) return;
    setArmando(true);
    try {
      bajar(armarEml(para, d, await pdf(d), `${d.codigo}.pdf`), 'message/rfc822', `${d.codigo}.eml`);
    } finally {
      setArmando(false);
    }
  };
  const soloPdf = async () => {
    const d = armar();
    if (!d) return;
    setArmando(true);
    try {
      bajar((await pdf(d)) as BlobPart, 'application/pdf', `${d.codigo}.pdf`);
    } finally {
      setArmando(false);
    }
  };
  const sinPdf = () => {
    const d = armar();
    if (d) window.location.href = enlaceMailto(para, d);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-semibold">{textos.titulos.pedirPorMail}</h3>
        <p className="text-texto-2">{textos.ayudas.pedirPorMail}</p>
      </div>
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-semibold">{textos.etiquetas.queVaEnElMail}</legend>
        <ul className="flex flex-col gap-2">
          {renglones.map((r) => (
            <li key={r.id} className="grid items-center gap-3 rounded border border-borde p-2 sm:grid-cols-[minmax(0,1fr)_10rem]">
              <Casilla
                etiqueta={`${r.descripcion}${r.talle ? ` · ${textos.etiquetas.talle} ${r.talle}` : ''}`}
                checked={!!elegidos[r.id]}
                onChange={(e) => setElegidos((x) => ({ ...x, [r.id]: e.target.checked }))}
              />
              <Campo etiqueta={`${textos.etiquetas.cantidad} (${r.unidad})`}>
                <Entrada
                  inputMode="decimal"
                  value={cantidades[r.id] ?? ''}
                  disabled={!elegidos[r.id]}
                  onChange={(e) => setCantidades((x) => ({ ...x, [r.id]: e.target.value }))}
                />
              </Campo>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.mailPara} opcional>
          <Entrada type="email" multiple value={para} onChange={(e) => setPara(e.target.value)} placeholder="compras@empresa.com" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.textoParaElMail} opcional>
          <Entrada value={comentario} maxLength={500} onChange={(e) => setComentario(e.target.value)} />
        </Campo>
      </div>
      <div className="flex flex-wrap gap-3">
        <Boton type="button" icono={<Mail className="size-5" />} cargando={armando} onClick={conPdf}>
          {textos.botones.mailConPdf}
        </Boton>
        <Boton type="button" variante="secundario" icono={<FileText className="size-5" />} onClick={sinPdf}>
          {textos.botones.mailSinPdf}
        </Boton>
        <Boton type="button" variante="secundario" icono={<Download className="size-5" />} onClick={soloPdf}>
          {textos.botones.descargarPdf}
        </Boton>
      </div>
    </div>
  );
}
