'use server';

import { revalidatePath } from 'next/cache';
import { avisoObligatorio, avisosDisponibles, dibujoDeAviso, esAvisoUrgente, type ColorAviso, type DibujoAviso } from '@gior/shared';
import { hace, partirCuerpo, unirRepetidos } from '@/lib/avisos-lista';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import type { SuscripcionWeb } from '@/lib/datos/tipos';

export interface EstadoAvisos {
  mensaje?: string;
}

/** Marca los avisos como leídos: todos (portal) o los del grupo que se está viendo (panel, ADR 158). */
export async function leerTodos(formulario: FormData) {
  const { empresa } = await contexto();
  if (!empresa) return;
  const grupo = formulario.get('grupo');
  await (await repositorio()).leerNotificaciones(empresa.id, null, grupo === 'hacer' || grupo === 'saber' ? grupo : undefined);
  revalidatePath('/admin', 'layout');
  revalidatePath('/local', 'layout');
}

/**
 * Guarda sí o no para cada aviso que le corresponde a la persona (los demás no se tocan). Se llama sola en cada cambio
 * de Mis avisos (ADR 182): no hay botón Guardar.
 */
export async function guardarMisAvisos(elegidos: Record<string, boolean>): Promise<EstadoAvisos> {
  const { empresa, permisos } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const valores = Object.fromEntries(
    avisosDisponibles(permisos).filter((c) => !avisoObligatorio(c) && typeof elegidos?.[c] === 'boolean').map((c) => [c, elegidos[c] === true]),
  );
  const res = await (await repositorio()).guardarPreferenciasAvisos(empresa.id, valores);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/avisos/configurar');
  revalidatePath('/local/avisos/configurar');
  return {};
}

/** El navegador de este celular empieza a recibir avisos (Web Push, ADR 125). */
export async function activarAvisosWeb(suscripcion: SuscripcionWeb): Promise<{ ok: boolean; mensaje?: string }> {
  const { empresa } = await contexto();
  if (!empresa) return { ok: false, mensaje: 'Elegí una empresa.' };
  const res = await (await repositorio()).registrarSuscripcionWeb(empresa.id, {
    endpoint: String(suscripcion.endpoint ?? ''),
    p256dh: String(suscripcion.p256dh ?? ''),
    auth: String(suscripcion.auth ?? ''),
  });
  return res.ok ? { ok: true } : { ok: false, mensaje: res.mensaje };
}

/** Deja de mandar avisos a este navegador. */
export async function desactivarAvisosWeb(endpoint: string): Promise<{ ok: boolean }> {
  const res = await (await repositorio()).quitarSuscripcionWeb(String(endpoint ?? ''));
  return { ok: res.ok };
}

/** Un aviso para el menú de la campanita (ADR 183): solo datos, ya armados en el servidor. */
export interface AvisoCampana {
  id: string;
  titulo: string;
  detalle: string;
  cuando: string;
  color: ColorAviso;
  dibujo: DibujoAviso;
  nuevo: boolean;
  urgente: boolean;
  href: string;
}

/** Los últimos avisos para la campanita: lo urgente sin leer arriba, después lo más nuevo. Se pide al abrirla. */
export async function ultimosAvisos(base: '/admin' | '/local'): Promise<{ avisos: AvisoCampana[]; sinLeer: number }> {
  const { empresa } = await contexto();
  if (!empresa) return { avisos: [], sinLeer: 0 };
  const ahora = Date.now();
  const todos = unirRepetidos(await (await repositorio()).notificaciones(empresa.id));
  const urgente = (a: (typeof todos)[number]) => !a.leida && esAvisoUrgente(a.tipo);
  const orden = [...todos].sort((a, b) => Number(urgente(b)) - Number(urgente(a)) || b.creadoEn.localeCompare(a.creadoEn));
  return {
    sinLeer: todos.filter((a) => !a.leida).length,
    avisos: orden.slice(0, 8).map((a) => {
      const d = dibujoDeAviso(a.tipo, a.titulo);
      return {
        id: a.id,
        titulo: a.titulo,
        detalle: partirCuerpo(a.cuerpo, ahora).detalle,
        cuando: hace(a.creadoEn, ahora),
        color: d.color,
        dibujo: d.dibujo,
        nuevo: !a.leida,
        urgente: urgente(a),
        href: `${base}/avisos/ir/${encodeURIComponent(a.id)}`,
      };
    }),
  };
}

/** "Marcar todo leído" desde la campanita: todos los avisos, de los dos grupos. */
export async function leerTodosCampana(): Promise<void> {
  const { empresa } = await contexto();
  if (!empresa) return;
  await (await repositorio()).leerNotificaciones(empresa.id, null);
  revalidatePath('/admin', 'layout');
  revalidatePath('/local', 'layout');
}
