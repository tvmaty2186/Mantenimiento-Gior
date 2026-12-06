/**
 * Datos públicos del proyecto de Supabase (URL y clave "anon"/publicable). Nunca la clave service_role.
 * Se cargan como EXPO_PUBLIC_* en .env (ver .env.example) o en los "environment variables" de EAS.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const configurada = SUPABASE_URL.startsWith('https://') && SUPABASE_ANON_KEY.length > 20;
