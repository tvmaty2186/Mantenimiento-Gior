import { puede, type PermisosEfectivos } from '@gior/shared';
import type { TonoEstado } from '@gior/ui';
import { textos } from '@gior/ui/textos';
import type { Orden, RespuestaFormulario } from '@/lib/datos';

/** Como la base (ADR 019): técnico asignado, con permiso de ejecutar y la OT en curso. */
export function puedeCompletarFormularios(orden: Orden, usuarioId: string, permisos: PermisosEfectivos): boolean {
  return orden.estado === 'en_curso' && orden.asignados.some((a) => a.id === usuarioId) && puede(permisos, 'ordenes.ejecutar');
}

/** Estado de la respuesta para mostrar: sin empezar, borrador o enviado. */
export function estadoRespuesta(r: RespuestaFormulario | null): { tono: TonoEstado; texto: string } {
  if (!r) return { tono: 'neutro', texto: textos.estados.sinEmpezar };
  if (r.estado === 'borrador') return { tono: 'alerta', texto: textos.estados.borrador };
  return { tono: 'exito', texto: textos.estados.enviado };
}
