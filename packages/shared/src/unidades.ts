/**
 * Unidades de los artículos de stock (informe de prueba 16/12: "Unidad es texto libre" → lista).
 * Se guarda el código corto (como antes, texto de hasta 12 caracteres); la lista muestra el nombre.
 */
export const UNIDADES_ARTICULO = [
  { valor: 'u', nombre: 'Unidad (u)' },
  { valor: 'par', nombre: 'Par' },
  { valor: 'juego', nombre: 'Juego' },
  { valor: 'caja', nombre: 'Caja' },
  { valor: 'paquete', nombre: 'Paquete' },
  { valor: 'bolsa', nombre: 'Bolsa' },
  { valor: 'rollo', nombre: 'Rollo' },
  { valor: 'm', nombre: 'Metro (m)' },
  { valor: 'm2', nombre: 'Metro cuadrado (m²)' },
  { valor: 'l', nombre: 'Litro (l)' },
  { valor: 'ml', nombre: 'Mililitro (ml)' },
  { valor: 'kg', nombre: 'Kilo (kg)' },
  { valor: 'g', nombre: 'Gramo (g)' },
] as const;

/** Opciones para elegir la unidad. Si el artículo ya tenía otra (cargada antes como texto), se suma al final. */
export function opcionesUnidad(actual?: string | null): Array<{ valor: string; nombre: string }> {
  const lista: Array<{ valor: string; nombre: string }> = UNIDADES_ARTICULO.map((u) => ({ ...u }));
  const a = actual?.trim();
  if (a && !lista.some((u) => u.valor === a)) lista.push({ valor: a, nombre: a });
  return lista;
}
