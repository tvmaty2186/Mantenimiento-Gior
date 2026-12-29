const normalizar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Opciones que contienen todas las palabras buscadas, sin importar tildes ni orden; la elegida nunca se esconde. */
export function filtrarOpciones<T extends { id: string; texto: string }>(opciones: T[], buscado: string, elegida: string | null): T[] {
  const palabras = normalizar(buscado).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return opciones;
  return opciones.filter((o) => o.id === elegida || palabras.every((p) => normalizar(o.texto).includes(p)));
}
