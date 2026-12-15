import { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { quitarDispositivoPush, registrarDispositivoPush } from './datos';
import { pantallaDePush, type DatosAviso } from '@/utils/avisos';
import { esPedidoUbicacion, registrarTareaPedidos, responderPedidosUbicacion } from './pedidos-ubicacion';

const CLAVE_TOKEN = 'gior.pushToken';
const CANAL = 'avisos';

// Con la app abierta, el aviso también se muestra arriba y suena.
// El pedido de ubicación del panel (ADR 095) no se muestra: la app lo contesta sola.
Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    const mostrar = !esPedidoUbicacion(n.request.content.data);
    return { shouldShowBanner: mostrar, shouldShowList: mostrar, shouldPlaySound: mostrar, shouldSetBadge: false };
  },
});

function idProyecto(): string | undefined {
  return (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
}

/** Pide el permiso de avisos (una vez), obtiene el token de Expo y lo registra. Si algo falta, no hace nada. */
async function registrar(empresaId: string) {
  if (Platform.OS === 'web') return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL, {
      name: textos.etiquetas.canalAvisos,
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  let permiso = await Notifications.getPermissionsAsync();
  if (!permiso.granted && permiso.canAskAgain) permiso = await Notifications.requestPermissionsAsync();
  if (!permiso.granted) return;
  const projectId = idProyecto();
  if (!projectId) return; // Sin proyecto de EAS (desarrollo) no hay token.
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await registrarDispositivoPush(empresaId, token, Platform.OS === 'ios' ? 'ios' : 'android');
  localStorage.setItem(CLAVE_TOKEN, token);
}

/** Al salir: este celular deja de recibir los avisos de la persona. */
export async function olvidarDispositivoPush() {
  const token = localStorage.getItem(CLAVE_TOKEN);
  if (!token) return;
  try {
    await quitarDispositivoPush(token);
  } catch {
    // Sin conexión: el próximo que entre en el celular lo toma para sí (ver registrar_dispositivo_push).
  }
  localStorage.removeItem(CLAVE_TOKEN);
}

/**
 * Avisos push (ADR 061): registra el celular con sesión, empresa y términos aceptados, y al tocar un aviso lo abre para confirmar la lectura (ADR 066).
 */
export function useAvisosPush(empresaId: string | null) {
  // En web no hay avisos push (Platform.OS no cambia mientras corre la app: el hook se llama siempre igual).
  const respuesta = Platform.OS === 'web' ? null : Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!empresaId) return;
    registrar(empresaId).catch(() => {
      // Sin permiso o sin conexión: se vuelve a probar la próxima vez que se abra la app.
    });
    void registrarTareaPedidos();
    if (Platform.OS === 'web') return;
    // Con la app abierta, el pedido de ubicación del panel se contesta al momento (ADR 095).
    const llegada = Notifications.addNotificationReceivedListener((n) => {
      if (esPedidoUbicacion(n.request.content.data)) void responderPedidosUbicacion(empresaId);
    });
    return () => llegada.remove();
  }, [empresaId]);

  useEffect(() => {
    if (!empresaId || !respuesta) return;
    const datos = respuesta.notification.request.content.data as DatosAviso | undefined;
    router.push(pantallaDePush(datos));
    Notifications.clearLastNotificationResponse();
  }, [empresaId, respuesta]);
}
