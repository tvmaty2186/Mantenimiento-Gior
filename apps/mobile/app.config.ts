import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Agrega a app.json el google-services.json de Firebase para los avisos push (ADR 061).
 * El archivo no está en el repositorio: se carga en expo.dev como variable de tipo archivo GOOGLE_SERVICES_JSON.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const archivo = process.env.GOOGLE_SERVICES_JSON;
  return {
    ...config,
    android: { ...config.android, ...(archivo ? { googleServicesFile: archivo } : {}) },
  } as ExpoConfig;
};
