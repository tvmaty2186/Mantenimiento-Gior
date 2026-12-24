import { todosLosCampos, type DefinicionFormulario, type Valores } from '@gior/shared';

export interface FormularioConRespuesta {
  definicion: DefinicionFormulario;
  respuesta: { valores: Valores } | null;
}

/** Ids de las fotos, firmas y archivos que están en las respuestas de un formulario. */
export function adjuntosDe(f: FormularioConRespuesta): string[] {
  if (!f.respuesta) return [];
  const { valores } = f.respuesta;
  return todosLosCampos(f.definicion)
    .filter((c) => c.tipo === 'imagen' || c.tipo === 'firma' || c.tipo === 'archivo')
    .flatMap((c) => {
      const v = valores[c.id] as unknown;
      return (Array.isArray(v) ? v : v ? [v] : [])
        .map((a) => (a as { adjunto_id?: unknown }).adjunto_id)
        .filter((id): id is string => typeof id === 'string');
    });
}
