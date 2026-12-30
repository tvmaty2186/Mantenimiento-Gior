import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { quitarDispositivoPush, registrarDispositivoPush } from './datos';
import { pantallaDePush, type DatosAviso } from '@/utils/avisos';
import { esPedidoUbicacion, registrarTareaPedidos, responderPedidosUbicacion } from './pedidos-ubicacion';

const CLAVE_TOKEN = 'gior.pushToken';
const CANAL = 'avisos';
/** Canal de alarma para la OT asignada (ADR 130): suena por el volumen de alarma, vibra largo y salta "No molestar". */
const CANAL_OT = 'ot-asignada';
const CLAVE_NO_MOLESTAR = 'gior.noMolestarPedido';

/** Crea los canales de Android. El de OT no se puede cambiar después de creado: por eso tiene su propio nombre. */
async function crearCanales() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CANAL, {
    name: textos.etiquetas.canalAvisos,
    importance: Notifications.AndroidImportance.HIGH,
  });
  await Notifications.setNotificationChannelAsync(CANAL_OT, {
    name: textos.etiquetas.canalOtAsignada,
    description: textos.ayudas.canalOtAsignada,
    importance: Notifications.AndroidImportance.MAX,
    sound: 'default',
    audioAttributes: {
      usage: Notifications.AndroidAudioUsage.ALARM,
      contentType: Notifications.AndroidAudioContentType.SONIFICATION,
    },
    vibrationPattern: [0, 1000, 500, 1000, 500, 1000, 500, 1000],
    enableVibrate: true,
    enableLights: true,
    lightColor: '#FF0000',
    bypassDnd: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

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
  await crearCanales();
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
  // eslint-disable-next-line react-hooks/rules-of-hooks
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
      const datos = n.request.content.data as (DatosAviso & { critico?: boolean }) | undefined;
      if (esPedidoUbicacion(datos)) void responderPedidosUbicacion(empresaId);
      // OT asignada con la app abierta (ADR 130): se abre el aviso enseguida para confirmarlo.
      else if (datos?.critico && datos.tipo !== 'ot.sin_confirmar') router.push(pantallaDePush(datos));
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

/**
 * Avisos apagados (ADR 130): sin el permiso del celular, la OT asignada no llega. El Inicio lo muestra en rojo con
 * un botón para activarlos. En Android, además, una vez se ofrece dejar que la alarma suene en "No molestar".
 */
export function usePermisoAvisos(empresaId: string | null) {
  const [apagados, setApagados] = useState(false);
  const [ofrecerNoMolestar, setOfrecerNoMolestar] = useState(false);

  const revisar = useCallback(async () => {
    if (!empresaId || Platform.OS === 'web') return setApagados(false);
    try {
      const p = await Notifications.getPermissionsAsync();
      setApagados(!p.granted);
      setOfrecerNoMolestar(Platform.OS === 'android' && p.granted && localStorage.getItem(CLAVE_NO_MOLESTAR) !== 'si');
    } catch {
      setApagados(false);
    }
  }, [empresaId]);

  useEffect(() => {
    void revisar();
    // Al volver de los ajustes del celular se revisa de nuevo.
    const s = AppState.addEventListener('change', (e) => e === 'active' && void revisar());
    return () => s.remove();
  }, [revisar]);

  const activar = useCallback(async () => {
    if (!empresaId) return;
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted && p.canAskAgain) {
      const nuevo = await Notifications.requestPermissionsAsync();
      if (nuevo.granted) await registrar(empresaId).catch(() => undefined);
    } else if (!p.granted) {
      await Linking.openSettings();
    }
    await revisar();
  }, [empresaId, revisar]);

  const permitirNoMolestar = useCallback(async () => {
    localStorage.setItem(CLAVE_NO_MOLESTAR, 'si');
    setOfrecerNoMolestar(false);
    try {
      await Linking.sendIntent('android.settings.NOTIFICATION_POLICY_ACCESS_SETTINGS');
    } catch {
      await Linking.openSettings();
    }
  }, []);

  return { apagados, activar, ofrecerNoMolestar, permitirNoMolestar };
}
