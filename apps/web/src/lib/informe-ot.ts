import { adjuntosDe, type FormularioConRespuesta } from './adjuntos-respuesta';

/**
 * Archivos de la OT que van en "Fotos y archivos" del informe (ADR 158): los que no se ven ya en las respuestas de los
 * formularios. Las firmas que se rehicieron (quedan guardadas como prueba) tampoco: la que vale está en su pregunta.
 */
export function archivosSueltos<A extends { id: string; nombre: string }>(archivos: A[], formularios: FormularioConRespuesta[]): A[] {
  const yaVistos = new Set(formularios.flatMap(adjuntosDe));
  return archivos.filter((a) => !yaVistos.has(a.id) && !/^firma-\d+\.png$/i.test(a.nombre));
}
