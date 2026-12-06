import 'expo-sqlite/localStorage/install';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { SUPABASE_ANON_KEY, SUPABASE_URL, configurada } from './config';

/** Cliente con la sesión guardada en el celular (SQLite local), como recomienda Supabase para Expo. */
export const supabase = createClient(configurada ? SUPABASE_URL : 'https://sin-configurar.invalid', SUPABASE_ANON_KEY || 'x', {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Renueva el token solo mientras la app está en pantalla.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (estado) => {
    if (estado === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
