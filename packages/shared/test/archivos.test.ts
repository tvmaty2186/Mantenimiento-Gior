import { describe, expect, it } from 'vitest';
import { detectarTipoArchivo, nombreArchivoSeguro, tamanoLegible } from '../src/archivos';

const b = (...x: (number | string)[]) =>
  new Uint8Array(x.flatMap((v) => (typeof v === 'string' ? [...v].map((c) => c.charCodeAt(0)) : [v])));

describe('detectarTipoArchivo', () => {
  it('reconoce por el contenido, no por el nombre', () => {
    expect(detectarTipoArchivo(b('%PDF-1.7'), 'foto.jpg')).toBe('application/pdf');
    expect(detectarTipoArchivo(b(0xff, 0xd8, 0xff, 0xe0), 'x.pdf')).toBe('image/jpeg');
    expect(detectarTipoArchivo(b(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a), 'x')).toBe('image/png');
    expect(detectarTipoArchivo(b('RIFF', 0, 0, 0, 0, 'WEBP'), 'x')).toBe('image/webp');
  });
  it('Word y Excel solo si el contenido es ZIP', () => {
    expect(detectarTipoArchivo(b('PK', 3, 4), 'informe.DOCX')).toContain('wordprocessingml');
    expect(detectarTipoArchivo(b('PK', 3, 4), 'planilla.xlsx')).toContain('spreadsheetml');
    expect(detectarTipoArchivo(b('PK', 3, 4), 'comprimido.zip')).toBeNull();
    expect(detectarTipoArchivo(b('MZ'), 'informe.docx')).toBeNull();
  });
  it('rechaza lo que no está permitido', () => {
    expect(detectarTipoArchivo(b('<html>'), 'a.pdf')).toBeNull();
    expect(detectarTipoArchivo(new Uint8Array(), 'a.pdf')).toBeNull();
  });
});

describe('nombreArchivoSeguro y tamanoLegible', () => {
  it('saca carpetas y caracteres raros', () => {
    expect(nombreArchivoSeguro('../../etc/passwd')).toBe('passwd');
    expect(nombreArchivoSeguro('C:\\x\\"hab"\n.pdf')).toBe('hab.pdf');
    expect(nombreArchivoSeguro('   ')).toBe('archivo');
  });
  it('muestra KB o MB', () => {
    expect(tamanoLegible(500)).toBe('1 KB');
    expect(tamanoLegible(350 * 1024)).toBe('350 KB');
    expect(tamanoLegible(1.25 * 1024 * 1024)).toBe('1,3 MB');
  });
});
