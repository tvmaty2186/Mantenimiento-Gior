import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Updates from 'expo-updates';
import { reportarError } from './errores';
import { clasificarErrorActualizacion } from '@/utils/actualizaciones';

/**
 * Actualizaciones automáticas de la app (ADR 064, EAS Update): al abrir y al volver a la app se busca una versión
 * nueva y se baja sola; se aplica al reabrir la app o con "Actualizar ahora". El botón "Buscar actualizaciones" hace
 * lo mismo a mano. En el modo de desarrollo o un APK sin canal de actualizaciones, avisa que hay que instalar el APK.
 */
export type EstadoActualizacion = 'sin_buscar' | 'buscando' | 'al_dia' | 'descargando' | 'lista' | 'no_disponible' | 'sin_conexion';

const CADA_MS = 30 * 60_000;

export function useActualizaciones() {
  const [estado, setEstado] = useState<EstadoActualizacion>('sin_buscar');
  const ultima = useRef(0);
  const ocupado = useRef(false);

  const buscar = useCallback(async (manual: boolean) => {
    if (!Updates.isEnabled) {
      if (manual) setEstado('no_disponible');
      return;
    }
    if (ocupado.current) return;
    ocupado.current = true;
    ultima.current = Date.now();
    if (manual) setEstado('buscando');
    try {
      const r = await Updates.checkForUpdateAsync();
      if (r.isAvailable) {
        setEstado('descargando');
        const f = await Updates.fetchUpdateAsync();
        setEstado(f.isNew ? 'lista' : 'al_dia');
      } else if (manual) {
        setEstado('al_dia');
      }
    } catch (e) {
      const r = clasificarErrorActualizacion(e);
      if (manual) setEstado(r === 'sin_versiones' ? 'al_dia' : 'sin_conexion');
      if (r === 'otro') reportarError(e, 'actualizaciones');
    } finally {
      ocupado.current = false;
    }
  }, []);

  useEffect(() => {
    void buscar(false);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - ultima.current > CADA_MS) void buscar(false);
    });
    return () => sub.remove();
  }, [buscar]);

  const aplicar = useCallback(async () => {
    try {
      await Updates.reloadAsync();
    } catch (e) {
      reportarError(e, 'actualizaciones');
    }
  }, []);

  return { estado, buscar: () => void buscar(true), aplicar: () => void aplicar() };
}
