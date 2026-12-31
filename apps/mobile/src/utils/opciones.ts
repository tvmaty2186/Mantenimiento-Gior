import { coincideTexto } from '@gior/shared';

/** Opciones que contienen todas las palabras buscadas, sin importar tildes ni orden; la elegida nunca se esconde. */
export function filtrarOpciones<T extends { id: string; texto: string }>(opciones: T[], buscado: string, elegida: string | null): T[] {
  return opciones.filter((o) => o.id === elegida || coincideTexto(o.texto, buscado));
}
