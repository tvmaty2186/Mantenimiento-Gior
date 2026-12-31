import 'server-only';
import { diaMesHoraLatina, fechaHoraLatina } from '@gior/shared';
import type { Cambio } from '@/lib/datos/tipos';
import { camposCambiados } from '@/lib/historial';
import { generarNombreUsuario } from '@/lib/legajo';
import { estado } from '../estado';
import { TIPOS_EQUIPO_INICIALES } from '../inicial/estructura';
import type { UsuarioDemo } from '../tipos';

/** Tipos de la empresa: la primera vez se arman con los ya usados en equipos y formularios y la lista inicial. */
export function tiposDeEmpresa(empresaId: string) {
  const e = estado();
  let lista = [...e.tiposEquipo.values()].filter((t) => t.empresaId === empresaId);
  if (lista.length === 0) {
    const usados = [
      ...[...e.equipos.values()].filter((q) => q.empresaId === empresaId).map((q) => q.tipo ?? ''),
      ...[...e.formularios.values()].filter((f) => f.empresaId === empresaId).flatMap((f) => f.tiposEquipo ?? []),
      ...TIPOS_EQUIPO_INICIALES,
    ];
    for (const n of usados.map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean)) {
      if (lista.some((t) => t.nombre.toLowerCase() === n.toLowerCase())) continue;
      const t = { id: `tipo-${crypto.randomUUID()}`, empresaId, nombre: n, activo: true, version: 1 };
      e.tiposEquipo.set(t.id, t);
      lista = [...lista, t];
    }
  }
  return lista;
}

/** Nombre de usuario de la demo (ADR 093): se arma la primera vez que hace falta. */
export function nombreUsuarioDe(u: UsuarioDemo): string {
  if (!u.nombreUsuario) {
    u.nombreUsuario = generarNombreUsuario(u.nombre, u.apellido ?? '', (x) => estado().usuarios.some((o) => o !== u && o.nombreUsuario === x));
  }
  return u.nombreUsuario;
}

export const nombreUsuario = (id: string) => estado().usuarios.find((u) => u.usuarioId === id)?.nombre ?? '';
export const codigoTicket = (n: number) => `TK-${String(n).padStart(6, '0')}`;

export const fechaCorta = (iso: string) => diaMesHoraLatina(iso);

/** Como el trigger privado.auditar(): guarda el cambio con las columnas en snake_case. */
export function registrarCambioDemo(empresaId: string, actorId: string | null, accion: Cambio['accion'], tabla: string, registroId: string,
  antes: object | null, despues: object | null) {
  const snake = (o: object | null) =>
    o ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'empresaId').map(([k, v]) => [k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`), v])) : null;
  const a = snake(antes);
  const d = snake(despues);
  estado().historial.push({
    id: `cam-${crypto.randomUUID()}`, empresaId, creadoEn: new Date().toISOString(), accion, tabla, registroId, actorId,
    actorNombre: actorId ? nombreDe(actorId) || null : null, actorTipo: actorId ? 'usuario' : 'sistema',
    titulo: '', resumen: '', campos: camposCambiados(accion, a, d), antes: a, despues: d,
  });
}

/** Nombre y apellido, como en la base (los usuarios demo tienen todo en el nombre). */
export const nombreDe = (usuarioId: string) => {
  const u = estado().usuarios.find((x) => x.usuarioId === usuarioId);
  return u ? `${u.nombre} ${u.apellido ?? ''}`.trim() : '';
};

export const codigoOt = (n: number) => `OT-${String(n).padStart(6, '0')}`;

// ---- Solicitudes (ADR 035): como las funciones de la base.
export const codigoSolicitud = (n: number) => `SOL-${String(n).padStart(6, '0')}`;

export const redondo = (n: number) => Math.round(n * 100) / 100;

export const fechaHoraAr = (iso: string) => fechaHoraLatina(iso);
