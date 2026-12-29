import 'server-only';
import manual from './manual.json';
import type { Ficha } from './tipos';

export const MANUAL = manual as unknown as Ficha[];

/** Preguntas frecuentes de las fichas que ve la persona, con su respuesta. */
export function conRespuesta(lista: Array<[pregunta: string, ficha: string, tema: string]>, visibles: Ficha[]) {
  return lista.flatMap(([pregunta, ficha, tema]) => {
    const f = visibles.find((x) => x.id === ficha);
    const t = f?.temas.find((x) => x.id === tema);
    return f && t ? [{ pregunta, ficha: f, bloques: t.bloques }] : [];
  });
}
