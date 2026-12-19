import { supabase } from './supabase';
import { fallo } from './datos';

const SIN_MAIL = '@sin-mail.invalid';

/** Legajo propio (public.legajo): lo que la persona puede cambiar desde la app (ADR 139). */
export interface LegajoApp {
  nombre: string;
  apellido: string;
  telefono: string;
  email: string;
  nombreUsuario: string;
  sector: string;
  vehiculo: string;
  talleRemera: string;
  tallePantalon: string;
  talleCalzado: string;
  talleCampera: string;
  version: number;
}

const t = (v: unknown) => (typeof v === 'string' ? v : '');

export async function miLegajo(empresaId: string, usuarioId: string): Promise<LegajoApp> {
  const { data, error } = await supabase.rpc('legajo', { p_empresa: empresaId, p_usuario: usuarioId });
  if (error) fallo(error);
  if (!data) fallo(null);
  const f = data as Record<string, unknown>;
  const email = t(f.email);
  return {
    nombre: t(f.nombre), apellido: t(f.apellido), telefono: t(f.telefono),
    email: email.endsWith(SIN_MAIL) ? '' : email, nombreUsuario: t(f.nombre_usuario), sector: t(f.sector),
    vehiculo: t(f.vehiculo), talleRemera: t(f.talle_remera), tallePantalon: t(f.talle_pantalon),
    talleCalzado: t(f.talle_calzado), talleCampera: t(f.talle_campera), version: Number(f.version ?? 0),
  };
}

/** Cambia el mail propio con la Edge Function "invitar" (la base controla que no lo use otra cuenta). */
export async function cambiarMiMail(empresaId: string, usuarioId: string, email: string): Promise<void> {
  const { error } = await supabase.functions.invoke('invitar', { body: { accion: 'mail', empresa: empresaId, usuario: usuarioId, email } });
  if (!error) {
    // La sesión guarda el mail: se renueva para que el perfil muestre el nuevo.
    await supabase.auth.refreshSession();
    return;
  }
  const respuesta = (error as { context?: Response }).context;
  let mensaje: string | undefined;
  try {
    mensaje = respuesta ? (await respuesta.json())?.error : undefined;
  } catch {
    // sin cuerpo legible
  }
  throw new Error(mensaje ?? error.message);
}

export async function guardarMiLegajo(empresaId: string, usuarioId: string, l: LegajoApp): Promise<void> {
  const { error } = await supabase.rpc('guardar_legajo', {
    p_empresa: empresaId, p_usuario: usuarioId, p_version: l.version,
    p_datos: {
      nombre: l.nombre, apellido: l.apellido, telefono: l.telefono, nombre_usuario: l.nombreUsuario,
      sector: l.sector, vehiculo: l.vehiculo, talle_remera: l.talleRemera, talle_pantalon: l.tallePantalon,
      talle_calzado: l.talleCalzado, talle_campera: l.talleCampera,
    },
  });
  if (error) fallo(error);
}
