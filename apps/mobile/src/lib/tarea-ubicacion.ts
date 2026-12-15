import { Platform } from 'react-native';
import * as TaskManager from 'expo-task-manager';
import type { LocationObject } from 'expo-location';
import { CLAVE_EMPRESA, TAREA_UBICACION, procesarPosicion } from './seguimiento';
import { aPosicion } from './ubicacion';
import { TAREA_PEDIDO_UBICACION, responderPedidosUbicacion } from './pedidos-ubicacion';

/**
 * Tarea de fondo del seguimiento (ADR 090). Tiene que definirse al arrancar el JavaScript (ver `index.ts`):
 * el sistema la despierta con la app cerrada y le pasa las últimas ubicaciones; se manda la más nueva.
 */
if (Platform.OS === 'android' || Platform.OS === 'ios') {
  TaskManager.defineTask<{ locations?: LocationObject[] }>(TAREA_UBICACION, async ({ data, error }) => {
    if (error) return;
    const empresaId = localStorage.getItem(CLAVE_EMPRESA);
    const ultima = data?.locations?.at(-1);
    if (!empresaId || !ultima) return;
    try {
      await procesarPosicion(empresaId, aPosicion(ultima), new Date(ultima.timestamp));
    } catch {
      // Se prueba con la próxima ubicación.
    }
    // Ubicación en vivo (ADR 095): si el aviso del panel no llegó, se contesta con esta misma posición.
    await responderPedidosUbicacion(empresaId, aPosicion(ultima), new Date(ultima.timestamp));
  });

  // Push de datos con la app cerrada (ADR 095): si el panel pidió la ubicación, se manda la de ahora.
  TaskManager.defineTask(TAREA_PEDIDO_UBICACION, async () => {
    const empresaId = localStorage.getItem(CLAVE_EMPRESA);
    if (empresaId) await responderPedidosUbicacion(empresaId);
  });
}
