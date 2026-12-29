import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import { asuntoMail, type DatosMailSolicitud } from './mailSolicitud';

/** Las fuentes estándar del PDF solo tienen Latin-1 (alcanza para el español); lo demás se reemplaza. */
const limpio = (s: string) => s.normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');

function partir(texto: string, fuente: PDFFont, tam: number, ancho: number): string[] {
  const out: string[] = [];
  for (const parrafo of limpio(texto).split(/\r?\n/)) {
    let linea = '';
    for (const palabra of parrafo.split(' ')) {
      const prueba = linea ? `${linea} ${palabra}` : palabra;
      if (fuente.widthOfTextAtSize(prueba, tam) <= ancho || !linea) linea = prueba;
      else {
        out.push(linea);
        linea = palabra;
      }
    }
    out.push(linea);
  }
  return out;
}

/** PDF A4 con el detalle de la solicitud (solo los renglones elegidos para el mail – ADR 143). */
export async function pdfSolicitud(d: DatosMailSolicitud): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(asuntoMail(d));
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const negrita = await doc.embedFont(StandardFonts.HelveticaBold);
  const [W, H, M] = [595.28, 841.89, 48];
  let pag = doc.addPage([W, H]);
  let y = H - M;
  const gris = rgb(0.35, 0.35, 0.35);
  const nueva = () => {
    pag = doc.addPage([W, H]);
    y = H - M;
  };
  const escribir = (t: string, o: { f?: PDFFont; tam?: number; x?: number; ancho?: number; color?: ReturnType<typeof rgb> } = {}) => {
    const tam = o.tam ?? 10.5;
    for (const l of partir(t, o.f ?? normal, tam, o.ancho ?? W - 2 * M - (o.x ?? 0))) {
      if (y < M + tam) nueva();
      pag.drawText(l, { x: M + (o.x ?? 0), y: y - tam, size: tam, font: o.f ?? normal, color: o.color ?? rgb(0, 0, 0) });
      y -= tam * 1.4;
    }
  };

  escribir(d.empresa, { tam: 10, color: gris });
  y -= 4;
  escribir(`Solicitud ${d.codigo}`, { f: negrita, tam: 18 });
  escribir(`${d.tipo}${d.urgente ? ' · URGENTE' : ''}`, { tam: 12 });
  y -= 8;
  const datos: Array<[string, string | null]> = [
    ['Para', d.paraNombre],
    ['Local', d.local],
    ['Pedida por', `${d.pedidoPor} el ${d.fecha}`],
    ['Sector', d.area],
    ['Motivo', d.motivo],
    ['Comentario', d.comentario],
  ];
  for (const [k, v] of datos) {
    if (!v) continue;
    const yAntes = y;
    escribir(`${k}:`, { f: negrita });
    y = yAntes;
    escribir(v, { x: 80 });
  }
  y -= 10;
  escribir('Lo que se pide', { f: negrita, tam: 13 });
  y -= 2;
  // Tabla: N.º, descripción, talle y cantidad.
  const cols = [{ x: 0, w: 28, t: 'N.º' }, { x: 30, w: 300, t: 'Descripción' }, { x: 340, w: 70, t: 'Talle' }, { x: 415, w: 84, t: 'Cantidad' }];
  const fila = (valores: string[], f: PDFFont) => {
    const lineas = valores.map((v, i) => partir(v, f, 10.5, cols[i]!.w));
    const alto = Math.max(...lineas.map((l) => l.length)) * 14.7 + 6;
    if (y - alto < M) nueva();
    lineas.forEach((ls, i) => ls.forEach((l, j) => pag.drawText(l, { x: M + cols[i]!.x, y: y - 13 - j * 14.7, size: 10.5, font: f })));
    y -= alto;
    pag.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: rgb(0.75, 0.75, 0.75) });
  };
  fila(cols.map((c) => c.t), negrita);
  d.renglones.forEach((r, n) => fila([String(n + 1), r.observaciones ? `${r.descripcion}\n${r.observaciones}` : r.descripcion, r.talle ?? '', r.cantidad], normal));
  y -= 14;
  escribir(`Ver la solicitud: ${d.enlace}`, { tam: 9, color: gris });
  return doc.save();
}
