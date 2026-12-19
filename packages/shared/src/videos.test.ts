import { describe, expect, it } from 'vitest';
import { detectarTipoVideo, esVideo, rutaVideo, rutaVideoValida, TAMANO_MAXIMO_VIDEO, TIPOS_VIDEO } from './videos';

const bytes = (...partes: Array<string | number[]>) =>
  new Uint8Array(partes.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));

describe('detectarTipoVideo (ADR 135)', () => {
  it('reconoce MP4, MOV y WebM por su contenido', () => {
    expect(detectarTipoVideo(bytes([0, 0, 0, 0x18], 'ftypisom', [0, 0, 2, 0]))).toBe('video/mp4');
    expect(detectarTipoVideo(bytes([0, 0, 0, 0x14], 'ftypqt  ', [0, 0, 2, 0]))).toBe('video/quicktime');
    expect(detectarTipoVideo(bytes([0x1a, 0x45, 0xdf, 0xa3, 0x9f]))).toBe('video/webm');
  });
  it('rechaza lo que no es video aunque se llame .mp4', () => {
    expect(detectarTipoVideo(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBeNull();
    expect(detectarTipoVideo(bytes('%PDF-1.7'))).toBeNull();
    expect(detectarTipoVideo(bytes([0, 0, 0, 0x18], 'ftyp'))).toBeNull();
    expect(detectarTipoVideo(new Uint8Array())).toBeNull();
  });
  it('tipos y tamaño coinciden con la base (30 MB, extensiones de 3 o 4)', () => {
    expect(TAMANO_MAXIMO_VIDEO).toBe(31457280);
    expect(Object.values(TIPOS_VIDEO).every((e) => /^[a-z0-9]{3,4}$/.test(e))).toBe(true);
    expect(esVideo('video/mp4')).toBe(true);
    expect(esVideo('image/png')).toBe(false);
  });
});

describe('rutaVideo (ADR 135)', () => {
  const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
  it('arma y reconoce la ruta del video del pedido', () => {
    const r = rutaVideo('emp', 'tk', 'video/quicktime', id);
    expect(r).toBe(`emp/ticket/tk/${id}.mov`);
    expect(rutaVideoValida(r, 'emp', 'tk', 'video/quicktime')).toBe(true);
  });
  it('no acepta otra empresa, otro pedido, otra extensión ni carpetas metidas', () => {
    const r = rutaVideo('emp', 'tk', 'video/mp4', id);
    expect(rutaVideoValida(r, 'otra', 'tk', 'video/mp4')).toBe(false);
    expect(rutaVideoValida(r, 'emp', 'tk2', 'video/mp4')).toBe(false);
    expect(rutaVideoValida(r, 'emp', 'tk', 'video/webm')).toBe(false);
    expect(rutaVideoValida(`emp/ticket/tk/../x/${id}.mp4`, 'emp', 'tk', 'video/mp4')).toBe(false);
  });
});
