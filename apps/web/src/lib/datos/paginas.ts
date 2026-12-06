/**
 * Supabase devuelve como máximo 1000 filas por consulta (max_rows). Para listas que pueden pasar ese número,
 * se piden de a 1000 hasta traer todo (tope de seguridad: 50.000). La consulta tiene que tener un orden único.
 */
export const PAGINA = 1000;
export async function todas<T>(
  pedir: (desde: number, hasta: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  tope = 50_000,
): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; desde < tope; desde += PAGINA) {
    const { data, error } = await pedir(desde, desde + PAGINA - 1);
    if (error) throw error;
    filas.push(...(data ?? []));
    if (!data || data.length < PAGINA) break;
  }
  return filas;
}
