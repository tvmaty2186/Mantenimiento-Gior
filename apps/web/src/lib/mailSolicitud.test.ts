import { describe, expect, it } from 'vitest';
import { armarEml, asuntoMail, completarMail, cuerpoMail, enlaceMailto, recordarMails, sugerirMails, type DatosMailSolicitud } from './mailSolicitud';
import { pdfSolicitud } from './pdfSolicitud';

const d: DatosMailSolicitud = {
  codigo: 'SOL-000003', tipo: 'EPP', empresa: 'Gior', paraNombre: 'Tomás Técnico', pedidoPor: 'Ana Admin',
  fecha: '19/12/2026 10:11', area: 'Pañol', local: 'Palermo', motivo: 'Reposición', urgente: true,
  enlace: 'https://x/admin/solicitudes/1', comentario: 'Cotizar por favor',
  renglones: [{ descripcion: 'Gafas de seguridad', observaciones: 'Con lente oscuro', talle: null, cantidad: '2 u' }, { descripcion: 'Camisa', observaciones: null, talle: 'L', cantidad: '1 u' }],
};

describe('mail de la solicitud (ADR 143)', () => {
  it('asunto y texto con solo los renglones elegidos', () => {
    expect(asuntoMail(d)).toBe('URGENTE · Solicitud SOL-000003 · EPP · Palermo');
    const c = cuerpoMail(d);
    expect(c).toContain('1. 2 u Gafas de seguridad - Con lente oscuro');
    expect(c).toContain('2. 1 u Camisa (talle L)');
    expect(c).toContain('Cotizar por favor');
    expect(c).toContain('Ver la solicitud: https://x/admin/solicitudes/1');
  });
  it('mailto con varios destinatarios y texto codificado', () => {
    const m = enlaceMailto('a@x.com; b@x.com', d);
    expect(m.startsWith('mailto:a%40x.com,b%40x.com?subject=')).toBe(true);
    expect(decodeURIComponent(m.split('body=')[1]!)).toContain('2 u Gafas de seguridad');
  });
  it('el .eml es un borrador con el PDF adjunto', async () => {
    const pdf = await pdfSolicitud(d);
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe('%PDF-');
    const eml = armarEml('compras@x.com', d, pdf, 'SOL-000003.pdf');
    expect(eml).toMatch(/^X-Unsent: 1\r\nTo: compras@x.com\r\nSubject: =\?UTF-8\?B\?/);
    expect(eml).toContain('Content-Disposition: attachment; filename="SOL-000003.pdf"');
    expect(eml.split('\r\n').every((l) => l.length <= 998)).toBe(true);
  });
});

describe('direcciones recordadas (ADR 143)', () => {
  it('guarda las nuevas primero, sin repetir y solo mails válidos', () => {
    expect(recordarMails(['b@x.com', 'a@x.com'], 'A@x.com; nuevo@y.com, mal')).toEqual(['a@x.com', 'nuevo@y.com', 'b@x.com']);
  });
  it('sugiere lo que coincide con la dirección que se escribe y completa', () => {
    const previos = ['compras@gior.com', 'pañol@gior.com', 'proveedor@z.com'];
    expect(sugerirMails(previos, 'gior')).toEqual(['compras@gior.com', 'pañol@gior.com']);
    expect(sugerirMails(previos, 'compras@gior.com, gi')).toEqual(['pañol@gior.com']);
    expect(completarMail('compras@gior.com, pa', 'pañol@gior.com')).toBe('compras@gior.com, pañol@gior.com, ');
  });
});
