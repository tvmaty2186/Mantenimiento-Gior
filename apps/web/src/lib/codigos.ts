/**
 * Lectura de códigos escritos o escaneados (ADR 184): el QR de una herramienta trae la dirección de su ficha
 * (`…/admin/herramientas/<id>`); un lector USB la "escribe" como un teclado; a mano se escribe el código.
 * Tolera minúsculas, guiones y ceros a la izquierda: "tal1" encuentra "TAL-01" y "EQ-3" encuentra "EQ-000003".
 */

/** "EQ-000003" → "EQ3"; "tal-01" → "TAL1". */
export function claveCodigo(texto: string): string {
  return texto
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '')
    .replace(/(^|[A-Z])0+(\d)/g, '$1$2');
}

/** Busca por QR (dirección con el id), por código exacto o por código sin ceros ni guiones. */
export function buscarPorCodigo<T extends { id: string; codigo: string }>(texto: string, lista: T[], ruta = '/admin/herramientas/'): T | null {
  const limpio = texto.trim();
  if (!limpio) return null;
  const i = limpio.indexOf(ruta);
  if (i >= 0) {
    const id = decodeURIComponent(limpio.slice(i + ruta.length).split(/[/?#\s]/)[0] ?? '');
    return lista.find((x) => x.id === id) ?? null;
  }
  const exacto = lista.find((x) => x.codigo.toUpperCase() === limpio.toUpperCase());
  if (exacto) return exacto;
  const clave = claveCodigo(limpio);
  return clave ? lista.find((x) => claveCodigo(x.codigo) === clave) ?? null : null;
}

/** ¿El texto buscado coincide con el código, aunque falten ceros o guiones? Para los buscadores de las tablas. */
export function coincideCodigo(codigo: string, buscado: string): boolean {
  const b = claveCodigo(buscado);
  return b.length > 0 && claveCodigo(codigo).includes(b);
}
