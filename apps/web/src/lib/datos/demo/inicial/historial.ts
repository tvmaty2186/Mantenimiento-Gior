import 'server-only';
import { createHash } from 'node:crypto';
import { claveHuellaError } from '@gior/shared';
import type { ReporteError } from '@gior/shared';
import type { Cambio, CasoError, GrupoError } from '@/lib/datos/tipos';
import { camposCambiados } from '@/lib/historial';

export function huellaDemo(origen: string, mensaje: string, pila: string | null): string {
  return createHash('md5').update(claveHuellaError(origen as ReporteError['origen'], mensaje, pila)).digest('hex');
}

/** Dos errores de ejemplo: uno nuevo y uno ya pasado a GitHub (ADR 064). */
export function crearErrores(): Map<string, GrupoError & { huella: string; casos: CasoError[] }> {
  const m = new Map<string, GrupoError & { huella: string; casos: CasoError[] }>();
  const hace = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  const pila1 = "TypeError: Cannot read properties of undefined (reading 'nombre')\n    at TablaOrdenes (app/admin/ordenes/TablaOrdenes.tsx:42:18)";
  m.set('err-1', {
    id: 'err-1', huella: huellaDemo('panel', "Cannot read properties of undefined (reading 'nombre')", pila1), origen: 'panel',
    mensaje: "Cannot read properties of undefined (reading 'nombre')", cantidad: 3, primeraVez: hace(300), ultimaVez: hace(20),
    ultimaVersion: 'demo', estado: 'nuevo', issueNumero: null, nota: null, version: 1,
    casos: [20, 90, 300].map((min, i) => ({
      id: `err-1-${i}`, mensaje: "Cannot read properties of undefined (reading 'nombre')", pila: pila1, ruta: '/admin/ordenes',
      versionSistema: 'demo', dispositivo: 'Chrome 131 / Windows', ocurridoEn: hace(min),
    })),
  });
  m.set('err-2', {
    id: 'err-2', huella: huellaDemo('app', 'Network request failed', null), origen: 'app', mensaje: 'Network request failed',
    cantidad: 7, primeraVez: hace(2880), ultimaVez: hace(600), ultimaVersion: '1.0.0', estado: 'revisando', issueNumero: 12,
    nota: 'Pasa sin señal: la cola lo reintenta.', version: 2,
    casos: [{ id: 'err-2-0', mensaje: 'Network request failed', pila: null, ruta: 'ordenes', versionSistema: '1.0.0', dispositivo: 'Android 14', ocurridoEn: hace(600) }],
  });
  return m;
}

/** Historial de cambios de ejemplo (ADR 042): de personas, del sistema y de otra empresa (no se ve). */
export function crearHistorial(ahora: number) {
  const lista: Array<Cambio & { empresaId: string }> = [];
  const n = (id: string | null) => ({ 'usr-admin': 'Ana Administradora', 'usr-coord': 'Carlos Coordinador', 'usr-tec': 'Tomás Técnico' } as Record<string, string>)[id ?? ''] ?? null;
  const c = (horas: number, empresaId: string, actorId: string | null, accion: Cambio['accion'], tabla: string, registroId: string,
    antes: Record<string, unknown> | null, despues: Record<string, unknown> | null) => {
    lista.push({
      id: `cam-${lista.length + 1}`, empresaId, creadoEn: new Date(ahora - horas * 3600_000).toISOString(), accion, tabla, registroId,
      actorId, actorNombre: n(actorId), actorTipo: actorId ? 'usuario' : 'sistema', titulo: '', resumen: '',
      campos: camposCambiados(accion, antes, despues), antes, despues,
    });
  };
  c(120, 'emp-demo-1', 'usr-tec', 'UPDATE', 'ordenes_trabajo', 'ot-1',
    { numero: 1, titulo: 'Cámara de frío no enfría', estado: 'asignada', version: 2 }, { numero: 1, titulo: 'Cámara de frío no enfría', estado: 'en_curso', version: 3 });
  c(100, 'emp-demo-1', 'usr-admin', 'DELETE', 'sitios', 'sit-viejo',
    { nombre: 'Depósito Barracas viejo', direccion: 'Av. Montes de Oca 1500', activo: false }, null);
  c(70, 'emp-demo-1', null, 'INSERT', 'ordenes_trabajo', 'ot-7',
    null, { numero: 7, titulo: 'Limpieza de campana', tipo: 'preventiva', estado: 'nueva', prioridad: 'media' });
  c(50, 'emp-demo-1', 'usr-admin', 'INSERT', 'invitaciones', 'inv-1', null, { email: 'nora@demo.gior', nombre: 'Nora Nueva' });
  c(30, 'emp-demo-1', 'usr-admin', 'UPDATE', 'roles', 'rol-panol',
    { nombre: 'Pañol / Suministro', descripcion: 'Pañol', version: 1 }, { nombre: 'Pañol / Suministro', descripcion: 'Pañol, depósitos y entregas', version: 2 });
  c(26, 'emp-demo-1', 'usr-coord', 'INSERT', 'ordenes_trabajo', 'ot-3',
    null, { numero: 3, titulo: 'Revisar cámara de frío', tipo: 'correctiva', estado: 'nueva', prioridad: 'alta' });
  c(5, 'emp-demo-1', 'usr-admin', 'UPDATE', 'herramientas', 'her-soldadora',
    { codigo: 'SOL-01', nombre: 'Soldadora inverter', estado: 'disponible', version: 1 }, { codigo: 'SOL-01', nombre: 'Soldadora inverter', estado: 'en_reparacion', version: 2 });
  c(2, 'emp-demo-1', 'usr-admin', 'UPDATE', 'locales', 'loc-palermo',
    { nombre: 'Palermo', codigo: 'PAL', horario: 'Lunes a domingo de 9 a 23', version: 1 }, { nombre: 'Palermo', codigo: 'PAL', horario: 'Lunes a domingo de 8 a 24', version: 2 });
  // Una persona que ya no está en la empresa y filas sin nombre propio (informe 16/12).
  c(90, 'emp-demo-1', 'usr-ex', 'UPDATE', 'ordenes_trabajo', 'ot-1',
    { numero: 1, titulo: 'Cámara de frío no enfría', prioridad: 'media', version: 1 }, { numero: 1, titulo: 'Cámara de frío no enfría', prioridad: 'alta', version: 2 });
  c(8, 'emp-demo-1', 'usr-tec', 'INSERT', 'fichas_turno', 'fic-1', null, { usuario_id: 'usr-tec', inicio: new Date(ahora - 8 * 3600_000).toISOString(), hash_contenido: 'a1b2' });
  c(3, 'emp-demo-2', 'usr-admin', 'UPDATE', 'locales', 'loc-otra', { nombre: 'Cafetería Centro' }, { nombre: 'Cafetería Centro Norte' });
  return lista;
}
