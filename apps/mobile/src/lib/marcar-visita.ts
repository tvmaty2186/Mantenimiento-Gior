import * as Crypto from 'expo-crypto';
import { encolar, enviarCola, leerCola } from './cola';
import { marcarVisita } from './visitas';
import type { Posicion } from './ubicacion';
import { pendientes } from '@/utils/cola';
import { esSinConexion } from '@/utils/errores';

/**
 * Marca "llegué" o "me fui" (ADR 094). Con señal va directo; sin señal (o si hay cosas sin mandar antes, para
 * respetar el orden) queda en la cola con la hora de ahora. Devuelve si quedó en la cola.
 */
export async function marcarOEncolar(
  empresaId: string,
  usuarioId: string,
  d: { localId: string; localNombre: string; marca: 'llegada' | 'salida'; posicion: Posicion },
): Promise<boolean> {
  const guardarEnCola = () => {
    encolar(usuarioId, { tipo: 'visita', ...d });
    void enviarCola(empresaId, usuarioId);
  };
  if (pendientes(leerCola(usuarioId)).length) {
    guardarEnCola();
    return true;
  }
  try {
    await marcarVisita({ id: Crypto.randomUUID(), localId: d.localId, marca: d.marca, posicion: d.posicion });
    return false;
  } catch (e) {
    if (!esSinConexion(e)) throw e;
    guardarEnCola();
    return true;
  }
}
