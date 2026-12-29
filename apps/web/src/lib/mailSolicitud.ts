/**
 * Mail de una solicitud para pasarla a otro sector (ADR 143): asunto, texto, enlace mailto: y un borrador .eml con
 * el PDF adjunto. El navegador no puede adjuntar archivos a un mailto:, por eso el .eml: Outlook lo abre como un mail
 * nuevo listo para enviar (cabecera X-Unsent).
 */

export interface RenglonMail {
  descripcion: string;
  observaciones: string | null;
  talle: string | null;
  /** Cantidad ya con su unidad (ej.: "2 u"). */
  cantidad: string;
}

export interface DatosMailSolicitud {
  codigo: string;
  tipo: string;
  empresa: string;
  paraNombre: string;
  pedidoPor: string;
  /** dd/mm/aaaa hh:mm */
  fecha: string;
  area: string | null;
  local: string | null;
  motivo: string | null;
  urgente: boolean;
  /** Dirección de la solicitud en el panel. */
  enlace: string;
  comentario: string | null;
  renglones: RenglonMail[];
}

export const asuntoMail = (d: DatosMailSolicitud) =>
  `${d.urgente ? 'URGENTE · ' : ''}Solicitud ${d.codigo} · ${d.tipo}${d.local ? ` · ${d.local}` : ''}`;

const renglonTexto = (r: RenglonMail) => `${r.cantidad} ${r.descripcion}${r.talle ? ` (talle ${r.talle})` : ''}${r.observaciones ? ` - ${r.observaciones}` : ''}`;

export function cuerpoMail(d: DatosMailSolicitud): string {
  const l: string[] = ['Hola,', '', `Les paso la solicitud ${d.codigo} (${d.tipo}) para que gestionen lo siguiente:`, ''];
  d.renglones.forEach((r, n) => l.push(`${n + 1}. ${renglonTexto(r)}`));
  l.push('');
  if (d.comentario) l.push(d.comentario, '');
  l.push(`Para: ${d.paraNombre}`);
  if (d.local) l.push(`Local: ${d.local}`);
  l.push(`Pedida por: ${d.pedidoPor} el ${d.fecha}`);
  if (d.area) l.push(`Sector: ${d.area}`);
  if (d.motivo) l.push(`Motivo: ${d.motivo}`);
  if (d.urgente) l.push('Es urgente.');
  l.push('', `Ver la solicitud: ${d.enlace}`, '', 'Gracias.', d.empresa);
  return l.join('\r\n');
}

/** Abre el programa de mail de la PC con el texto armado (sin adjunto). */
export function enlaceMailto(para: string, d: DatosMailSolicitud): string {
  const q = `subject=${encodeURIComponent(asuntoMail(d))}&body=${encodeURIComponent(cuerpoMail(d))}`;
  return `mailto:${para.split(/[;,\s]+/).filter(Boolean).map(encodeURIComponent).join(',')}?${q}`;
}

const utf8Base64 = (s: string) => bytesBase64(new TextEncoder().encode(s));

function bytesBase64(b: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(bin);
}

const cortar = (s: string) => s.replace(/.{1,76}/g, '$&\r\n').trimEnd();

/** Borrador .eml con el PDF adjunto: al abrirlo, Outlook lo muestra como un mail nuevo para enviar. */
export function armarEml(para: string, d: DatosMailSolicitud, pdf: Uint8Array, nombrePdf: string): string {
  const limite = `gior-${d.codigo}-${pdf.length}`;
  const destinos = para.split(/[;,\s]+/).filter(Boolean).join(', ');
  return [
    'X-Unsent: 1',
    ...(destinos ? [`To: ${destinos}`] : []),
    `Subject: =?UTF-8?B?${utf8Base64(asuntoMail(d))}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${limite}"`,
    '',
    `--${limite}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    cortar(utf8Base64(cuerpoMail(d))),
    `--${limite}`,
    `Content-Type: application/pdf; name="${nombrePdf}"`,
    `Content-Disposition: attachment; filename="${nombrePdf}"`,
    'Content-Transfer-Encoding: base64',
    '',
    cortar(bytesBase64(pdf)),
    `--${limite}--`,
    '',
  ].join('\r\n');
}

/** Direcciones usadas (ADR 143): la más nueva primero, sin repetir, hasta 30. */
export function recordarMails(previos: string[], para: string): string[] {
  const nuevas = para.split(/[;,\s]+/).map((m) => m.trim().toLowerCase()).filter((m) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m));
  return [...new Set([...nuevas, ...previos])].slice(0, 30);
}

/** La dirección que se está escribiendo: lo que va después de la última coma o punto y coma. */
const ultima = (texto: string) => texto.split(/[;,]/).pop()!.trim().toLowerCase();

/** Sugerencias para lo que se está escribiendo (sin las que ya están puestas). */
export function sugerirMails(previos: string[], texto: string, max = 6): string[] {
  const parcial = ultima(texto);
  const puestas = new Set(texto.split(/[;,]/).slice(0, -1).map((m) => m.trim().toLowerCase()));
  return previos.filter((m) => !puestas.has(m) && m !== parcial && m.includes(parcial)).slice(0, max);
}

/** Reemplaza la dirección a medio escribir por la sugerida y deja lista la coma para otra. */
export function completarMail(texto: string, mail: string): string {
  const antes = texto.split(/[;,]/).slice(0, -1).map((m) => m.trim()).filter(Boolean);
  return [...antes, mail].join(', ') + ', ';
}
