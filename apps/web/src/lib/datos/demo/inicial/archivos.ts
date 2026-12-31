import 'server-only';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import type { DatosDocumento } from '@/lib/datos/tipos';
import { diaDe, sumarDias } from '@/lib/fechas';
import type { ArchivoDemo, DocumentoDemo } from '../tipos';

/** Documentos de ejemplo: uno vencido, uno por vencer y otros vigentes o sin vencimiento. */
export function crearDocumentos() {
  const hoy = diaDe(new Date());
  const docs = new Map<string, DocumentoDemo>();
  const doc = (id: string, empresaId: string, datos: Partial<DatosDocumento> & Pick<DatosDocumento, 'nombre' | 'categoria'>) =>
    docs.set(id, {
      id, empresaId, localId: null, equipoId: null, vehiculoId: null, numero: null, emitidoEn: null, venceEn: null, avisoDias: 30,
      enlace: null, notas: null, activo: true, actualizadoEn: '2026-11-15T12:00:00.000Z', version: 1, ...datos,
    });
  doc('doc-seguro', 'emp-demo-1', {
    nombre: 'Seguro de responsabilidad civil', categoria: 'seguro', numero: 'RC-558120',
    emitidoEn: sumarDias(hoy, -245), venceEn: sumarDias(hoy, 120),
  });
  doc('doc-hab-palermo', 'emp-demo-1', {
    nombre: 'Habilitación municipal', categoria: 'habilitacion', localId: 'loc-palermo', numero: 'HAB-2231/22',
    venceEn: sumarDias(hoy, 12), notas: 'Pedir turno en la comuna con un mes de anticipación.',
  });
  doc('doc-fumigacion-belgrano', 'emp-demo-1', {
    nombre: 'Certificado de fumigación', categoria: 'certificado', localId: 'loc-belgrano',
    emitidoEn: sumarDias(hoy, -33), venceEn: sumarDias(hoy, -3), avisoDias: 7,
  });
  doc('doc-manual-termo', 'emp-demo-1', {
    nombre: 'Manual del termotanque', categoria: 'manual', localId: 'loc-belgrano', equipoId: 'eq-emp-demo-1-7',
    enlace: 'https://example.com/manuales/termotanque.pdf',
  });
  doc('doc-matafuegos-recoleta', 'emp-demo-1', {
    nombre: 'Carga de matafuegos', categoria: 'certificado', localId: 'loc-recoleta', venceEn: sumarDias(hoy, 200),
  });
  doc('doc-veh-cedula', 'emp-demo-1', { nombre: 'Cédula verde', categoria: 'cedula_verde', vehiculoId: 'veh-1', numero: 'AB123CD' });
  doc('doc-veh-seguro', 'emp-demo-1', {
    nombre: 'Seguro del vehículo', categoria: 'seguro', vehiculoId: 'veh-1', numero: 'POL-778120', emitidoEn: sumarDias(hoy, -100), venceEn: sumarDias(hoy, 265),
  });
  doc('doc-cafe', 'emp-demo-2', { nombre: 'Habilitación del café', categoria: 'habilitacion', localId: 'loc-cafe-centro' });
  return docs;
}

/** PDF mínimo de una página con un texto, para los archivos de ejemplo. */
function pdfDemo(texto: string): Uint8Array {
  const contenido = `BT /F1 18 Tf 60 760 Td (${texto}) Tj ET`;
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objetos.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) pdf += `${String(o).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

/** PNG de ejemplo: un rectángulo de color con una franja más clara (para logos e imágenes demo). */
function pngDemo(ancho: number, alto: number, [r, g, b]: [number, number, number]): Uint8Array {
  const crc = (datos: Uint8Array) => {
    let c = ~0;
    for (const x of datos) {
      c ^= x;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const bloque = (tipo: string, datos: Uint8Array) => {
    const b = new Uint8Array(12 + datos.length);
    const v = new DataView(b.buffer);
    v.setUint32(0, datos.length);
    b.set(new TextEncoder().encode(tipo), 4);
    b.set(datos, 8);
    v.setUint32(8 + datos.length, crc(b.subarray(4, 8 + datos.length)));
    return b;
  };
  const cab = new Uint8Array(13);
  const vc = new DataView(cab.buffer);
  vc.setUint32(0, ancho);
  vc.setUint32(4, alto);
  cab.set([8, 2, 0, 0, 0], 8);
  const filas = new Uint8Array(alto * (1 + ancho * 3));
  for (let y = 0; y < alto; y++) {
    const claro = y > alto * 0.4 && y < alto * 0.6;
    for (let x = 0; x < ancho; x++) {
      const i = y * (1 + ancho * 3) + 1 + x * 3;
      filas.set(claro ? [255, 255, 255] : [r, g, b], i);
    }
  }
  const partes = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloque('IHDR', cab),
    bloque('IDAT', new Uint8Array(deflateSync(filas))),
    bloque('IEND', new Uint8Array()),
  ];
  const total = new Uint8Array(partes.reduce((t, p) => t + p.length, 0));
  let o = 0;
  for (const p of partes) {
    total.set(p, o);
    o += p.length;
  }
  return total;
}

/** Logo de la empresa demo e imagen de Palermo; los demás locales y la otra empresa sin imagen. */
export function crearImagenes() {
  return new Map([
    ['empresa:emp-demo-1', { datos: pngDemo(96, 48, [113, 75, 103]), mime: 'image/png', version: 1 }],
    ['local:loc-palermo', { datos: pngDemo(240, 140, [47, 122, 59]), mime: 'image/png', version: 1 }],
  ]);
}

/** Archivos de ejemplo: la habilitación con dos versiones y el seguro con una; los demás sin archivo. */
export function crearArchivos() {
  const archivos = new Map<string, ArchivoDemo>();
  const arch = (id: string, entidadId: string, nombre: string, texto: string, creadoEn: string) => {
    const datos = pdfDemo(texto);
    archivos.set(id, {
      id, empresaId: 'emp-demo-1', entidad: 'documento', entidadId, nombre, tipoMime: 'application/pdf', datos,
      sha256: createHash('sha256').update(datos).digest('hex'), subidoPor: 'usr-admin', creadoEn,
    });
  };
  arch('arch-hab-2025', 'doc-hab-palermo', 'habilitacion-2025.pdf', 'Habilitación municipal 2025', '2025-11-20T13:00:00.000Z');
  arch('arch-hab-2026', 'doc-hab-palermo', 'habilitacion-2026.pdf', 'Habilitación municipal 2026', '2026-11-18T14:30:00.000Z');
  arch('arch-veh-cedula', 'doc-veh-cedula', 'cedula-verde.pdf', 'Cédula verde AB123CD', '2026-12-01T12:00:00.000Z');
  arch('arch-seguro', 'doc-seguro', 'poliza-rc.pdf', 'Póliza de responsabilidad civil', '2026-04-02T12:00:00.000Z');
  // Fotos de las auditorías de herramientas de ejemplo (ADR 041).
  const foto = (id: string, itemId: string, tecnicoId: string, color: [number, number, number], horas: number) => {
    const datos = pngDemo(320, 240, color);
    archivos.set(id, {
      id, empresaId: 'emp-demo-1', entidad: 'auditoria_item', entidadId: itemId, nombre: `${id}.png`, tipoMime: 'image/png', datos,
      sha256: createHash('sha256').update(datos).digest('hex'), subidoPor: tecnicoId,
      creadoEn: new Date(Date.now() - horas * 3600_000).toISOString(),
    });
  };
  foto('foto-ini-dest', 'it-ini-dest', 'usr-tec2', [180, 60, 40], 230);
  foto('foto-ini-mult', 'it-ini-mult', 'usr-tec2', [230, 170, 20], 230);
  foto('foto-ini-esc', 'it-ini-esc', 'usr-tec', [120, 120, 130], 228);
  foto('foto-ctl-mano', 'it-ctl-mano', 'usr-tec', [40, 90, 160], 3);
  foto('foto-ctl-pinza', 'it-ctl-pinza', 'usr-tec2', [200, 120, 20], 2);
  foto('foto-ctl-dest', 'it-ctl-dest', 'usr-tec2', [150, 50, 35], 2);
  foto('foto-ctl-lint', 'it-ctl-lint', 'usr-tec2', [30, 30, 30], 2);
  // Fotos y archivos de tickets y OTs (ADR 043): la pérdida de la bacha, y el termotanque con foto y presupuesto.
  const adjunto = (id: string, entidad: 'ticket' | 'orden' | 'articulo', entidadId: string, nombre: string, quien: string, horas: number, color?: [number, number, number]) => {
    const datos = color ? pngDemo(320, 240, color) : pdfDemo(nombre);
    archivos.set(id, {
      id, empresaId: 'emp-demo-1', entidad, entidadId, nombre, tipoMime: color ? 'image/png' : 'application/pdf', datos,
      sha256: createHash('sha256').update(datos).digest('hex'), subidoPor: quien,
      creadoEn: new Date(Date.now() - horas * 3600_000).toISOString(),
    });
  };
  // Foto de referencia de un artículo (ADR 163).
  adjunto('foto-art-burlete', 'articulo', 'art-burlete', 'burlete.png', 'usr-admin', 400, [90, 95, 105]);
  adjunto('foto-art-guantes', 'articulo', 'art-guantes', 'guantes.png', 'usr-admin', 400, [60, 120, 170]);
  adjunto('foto-tk1-bacha', 'ticket', 'tk-1', 'bacha-cocina.png', 'usr-enc', 2.5, [70, 110, 150]);
  adjunto('foto-ot2-termo', 'orden', 'ot-2', 'termotanque.png', 'usr-tec', 20, [160, 90, 60]);
  adjunto('arch-ot2-presupuesto', 'orden', 'ot-2', 'presupuesto-valvula.pdf', 'usr-tec', 19);
  return archivos;
}
