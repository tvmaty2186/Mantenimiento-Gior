import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { subirAdjunto, subirArchivo } from './archivos';
import { supabase } from './supabase';
import { finalizarConCierre, sincronizarEstado, guardarRespuestaCola } from './datos';
import { enviarVisitaGuardada } from './visitas';
import { pedirMateriales } from './materiales';
import { reportarProblema } from './problemas';
import type { CategoriaPedido } from '@/utils/materiales';
import {
  agregarACola,
  conFalla,
  operacionDePedido,
  pendientes,
  rechazadas,
  reemplazarAdjuntosLocales,
  reintentada,
  sinRechazadasDe,
  type AdjuntoLocal,
  type ItemCola,
  type NuevoItemCola,
  PREFIJO_LOCAL,
} from '@/utils/cola';
import { textos } from '@gior/ui/textos';
import { esPasajero, esSinConexion, mensajeError } from '@/utils/errores';

/** Cola de lo hecho sin señal (ADR 062): se guarda por usuario y se manda en orden cuando vuelve la señal. */
const clave = (usuarioId: string) => `gior.cola.${usuarioId}`;
const oyentes = new Set<() => void>();
const REINTENTO_MS = 30_000;

export function leerCola(usuarioId: string): ItemCola[] {
  try {
    return JSON.parse(localStorage.getItem(clave(usuarioId)) ?? '[]') as ItemCola[];
  } catch {
    return [];
  }
}

function escribir(usuarioId: string, cola: ItemCola[]) {
  localStorage.setItem(clave(usuarioId), JSON.stringify(cola));
  oyentes.forEach((f) => f());
}

export function encolar(usuarioId: string, item: NuevoItemCola) {
  const completo = { ...item, id: Crypto.randomUUID(), hora: new Date().toISOString() } as ItemCola;
  escribir(usuarioId, agregarACola(leerCola(usuarioId), completo));
}

/** Vuelve a mandar algo que no se pudo enviar (ADR 177). */
export function reintentar(empresaId: string | null, usuarioId: string, id: string) {
  escribir(usuarioId, reintentada(leerCola(usuarioId), id, Crypto.randomUUID()));
  if (empresaId) void enviarCola(empresaId, usuarioId);
}

/** El formulario se guardó de nuevo con señal: lo rechazado de antes ya no sirve. */
export function olvidarRechazadas(usuarioId: string, otFormularioId: string) {
  const cola = leerCola(usuarioId);
  const queda = sinRechazadasDe(cola, otFormularioId);
  if (queda.length !== cola.length) escribir(usuarioId, queda);
}

/** El técnico ya leyó por qué no se pudo enviar. */
export function descartar(usuarioId: string, id: string) {
  escribir(
    usuarioId,
    leerCola(usuarioId).filter((i) => i.id !== id),
  );
}

/** Copia una foto, archivo o firma al celular para subirla cuando haya señal. */
export function guardarAdjuntoLocal(uri: string, nombre: string): AdjuntoLocal {
  const carpeta = new Directory(Paths.document, 'pendientes');
  if (!carpeta.exists) carpeta.create({ intermediates: true });
  const id = Crypto.randomUUID();
  const extension = nombre.includes('.') ? nombre.slice(nombre.lastIndexOf('.')) : '';
  const destino = new File(carpeta, `${id}${extension}`);
  new File(uri).copy(destino);
  return { adjunto_id: `${PREFIJO_LOCAL}${id}`, nombre, uri_local: destino.uri };
}

function borrarLocal(a: AdjuntoLocal) {
  try {
    const f = new File(a.uri_local);
    if (f.exists) f.delete();
  } catch {
    // No importa: es una copia.
  }
}

async function enviarItem(empresaId: string, usuarioId: string, item: ItemCola): Promise<string | null> {
  if (item.tipo === 'estado') {
    const r = item.cierre
      ? await finalizarConCierre(item.id, item.otId, item.cierre, item.posicion, item.hora)
      : await sincronizarEstado(item);
    return r.estado === 'rechazada' ? (r.mensaje ?? '') : null;
  }
  if (item.tipo === 'pedido') {
    const id = await pedirMateriales(empresaId, operacionDePedido(item), {
      categoria: item.categoria as CategoriaPedido, otId: item.otId, tareaId: item.tareaId, urgente: item.urgente, motivo: item.motivo, items: item.items,
    });
    // Las fotos van a la solicitud ya creada; si alguna falla, el pedido igual queda hecho (como con señal, ADR 141).
    for (const [n, f] of item.fotos.entries()) {
      try {
        await subirArchivo(empresaId, 'solicitud', id, f.uri_local, `foto-${n + 1}.jpg`, ['jpg']);
      } catch {
        // Sigue con las demás.
      }
      borrarLocal({ adjunto_id: '', uri_local: f.uri_local });
    }
    return null;
  }
  if (item.tipo === 'problema') {
    const id = await reportarProblema(empresaId, item.operacion, item);
    for (const [n, f] of item.fotos.entries()) {
      try {
        await subirArchivo(empresaId, 'ticket', id, f.uri_local, `foto-${n + 1}.jpg`, ['jpg']);
      } catch {
        // Sigue con las demás.
      }
      borrarLocal({ adjunto_id: '', uri_local: f.uri_local });
    }
    return null;
  }
  if (item.tipo === 'visita') {
    // Un rechazo de la base (por ejemplo, ya marcó la salida desde otro celular) tira un error que queda a la vista.
    await enviarVisitaGuardada(item);
    return null;
  }
  const subidos: AdjuntoLocal[] = [];
  const valores = await reemplazarAdjuntosLocales(item.valores, async (a) => {
    const nuevo = await subirAdjunto(empresaId, item.otId, a.uri_local, a.nombre ?? 'archivo');
    subidos.push(a);
    return nuevo;
  });
  // Lo ya subido queda anotado en la cola: si se corta la señal acá, no se vuelve a subir.
  if (subidos.length) {
    escribir(
      usuarioId,
      leerCola(usuarioId).map((i) => (i.id === item.id ? { ...item, valores } : i)),
    );
    subidos.forEach(borrarLocal);
  }
  await guardarRespuestaCola(item.otFormularioId, { valores, noConforme: item.noConforme, camposNoConformes: item.camposNoConformes }, item.enviar);
  return null;
}

let enviando = false;

/** Manda lo pendiente en orden. Sin señal se corta y se reintenta después; un rechazo queda a la vista y sigue. */
export async function enviarCola(empresaId: string, usuarioId: string) {
  if (enviando) return;
  enviando = true;
  try {
    // Con la sesión vencida y sin poder renovarla, la base rechazaría todo: se espera.
    if (!(await supabase.auth.getSession()).data.session) return;
    for (;;) {
      const item = pendientes(leerCola(usuarioId))[0];
      if (!item) break;
      let rechazo: string | null;
      try {
        rechazo = await enviarItem(empresaId, usuarioId, item);
      } catch (e) {
        if (esSinConexion(e)) break;
        if (esPasajero(e)) {
          // El servidor falló, no la señal ni la base: se vuelve a probar en el próximo intento, sin perder el orden.
          escribir(usuarioId, conFalla(leerCola(usuarioId), item.id, textos.mensajes.servidorNoResponde));
          break;
        }
        rechazo = mensajeError(e);
      }
      const cola = leerCola(usuarioId);
      escribir(
        usuarioId,
        rechazo === null ? cola.filter((i) => i.id !== item.id) : cola.map((i) => (i.id === item.id ? { ...i, rechazo: rechazo || '—' } : i)),
      );
    }
  } finally {
    enviando = false;
  }
}

/** La cola del usuario, actualizada al cambiar. */
export function useCola(usuarioId: string | null) {
  const [cola, setCola] = useState<ItemCola[]>(() => (usuarioId ? leerCola(usuarioId) : []));
  useEffect(() => {
    if (!usuarioId) return;
    const f = () => setCola(leerCola(usuarioId));
    f();
    oyentes.add(f);
    return () => {
      oyentes.delete(f);
    };
  }, [usuarioId]);
  return { cola, pendientes: pendientes(cola), rechazadas: rechazadas(cola) };
}

/** Manda la cola al abrir la app, al volver a ella y cada 30 s mientras haya pendientes. */
export function useEnvioCola(empresaId: string | null, usuarioId: string | null) {
  useEffect(() => {
    if (!empresaId || !usuarioId) return;
    const probar = () => {
      if (AppState.currentState === 'active' && pendientes(leerCola(usuarioId)).length) void enviarCola(empresaId, usuarioId);
    };
    probar();
    const t = setInterval(probar, REINTENTO_MS);
    const s = AppState.addEventListener('change', probar);
    return () => {
      clearInterval(t);
      s.remove();
    };
  }, [empresaId, usuarioId]);
}
