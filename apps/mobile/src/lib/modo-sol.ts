import { DevSettings, Platform } from 'react-native';
import * as Updates from 'expo-updates';
import { CLAVE_MODO_SOL, modoSol } from '@/theme';

/**
 * Prende o apaga el modo sol (ADR 180) y vuelve a abrir la app, porque los colores se leen una sola vez al abrir.
 * No se pierde nada: lo que se está completando queda guardado en el celular.
 */
export async function cambiarModoSol(): Promise<void> {
  localStorage.setItem(CLAVE_MODO_SOL, modoSol ? '0' : '1');
  if (Platform.OS === 'web') {
    globalThis.location?.reload();
    return;
  }
  try {
    await Updates.reloadAsync();
  } catch {
    // Modo de desarrollo o APK sin actualizaciones.
    DevSettings.reload();
  }
}
