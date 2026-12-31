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
  // Más unidades para pedir y para materiales usados desde la app (ADR 189).
  { valor: 'docena', nombre: 'Docena' },
  { valor: 'kit', nombre: 'Kit' },
  { valor: 'bidon', nombre: 'Bidón' },
  { valor: 'balde', nombre: 'Balde' },
  { valor: 'lata', nombre: 'Lata' },
  { valor: 'tubo', nombre: 'Tubo' },
  { valor: 'pomo', nombre: 'Pomo' },
  { valor: 'frasco', nombre: 'Frasco' },
  { valor: 'botella', nombre: 'Botella' },
  { valor: 'garrafa', nombre: 'Garrafa' },
  { valor: 'tambor', nombre: 'Tambor' },
  { valor: 'barra', nombre: 'Barra' },
  { valor: 'placa', nombre: 'Placa' },
  { valor: 'plancha', nombre: 'Plancha' },
  { valor: 'tira', nombre: 'Tira' },
  { valor: 'bobina', nombre: 'Bobina' },
  { valor: 'pallet', nombre: 'Pallet' },
  { valor: 'cm', nombre: 'Centímetro (cm)' },
  { valor: 'mm', nombre: 'Milímetro (mm)' },
  { valor: 'm3', nombre: 'Metro cúbico (m³)' },
  { valor: 'cc', nombre: 'Centímetro cúbico (cc)' },
  { valor: 't', nombre: 'Tonelada (t)' },
] as const;

/** Nombre para mostrar de una unidad guardada (el código corto); si no está en la lista, la misma. */
export function nombreUnidad(valor: string | null | undefined): string {
  const v = valor?.trim() ?? '';
  return UNIDADES_ARTICULO.find((u) => u.valor === v)?.nombre ?? v;
}

/** Opciones para elegir la unidad. Si el artículo ya tenía otra (cargada antes como texto), se suma al final. */
export function opcionesUnidad(actual?: string | null): Array<{ valor: string; nombre: string }> {
  const lista: Array<{ valor: string; nombre: string }> = UNIDADES_ARTICULO.map((u) => ({ ...u }));
  const a = actual?.trim();
  if (a && !lista.some((u) => u.valor === a)) lista.push({ valor: a, nombre: a });
  return lista;
}
