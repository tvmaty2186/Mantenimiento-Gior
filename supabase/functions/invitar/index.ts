// Edge Function "invitar" (ADR 031).
// La clave de servicio la pone Supabase en el entorno de la función: nunca sale de Supabase ni llega al panel.
// 1. Con la sesión de quien invita llama a public.invitar_usuario (ahí se controlan permisos y roles).
// 2. Si la persona no tiene cuenta, Supabase Auth le manda el mail de invitación.
// "reenviar": a quien todavía no entró, le manda el mail para elegir contraseña.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_SUPABASE = Deno.env.get('SUPABASE_URL')!;
const CLAVE_ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const CLAVE_SERVICIO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return responder({ error: 'Método no permitido.' }, 405);
  const autorizacion = req.headers.get('Authorization');
  if (!autorizacion) return responder({ error: 'Falta la sesión.' }, 401);
  let d: Record<string, unknown>;
  try {
    d = await req.json();
  } catch {
    return responder({ error: 'Formato inválido.' }, 400);
  }
  const redirigirA = typeof d.redirigirA === 'string' ? d.redirigirA : undefined;
  const usuario = createClient(URL_SUPABASE, CLAVE_ANON, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (d.accion === 'reenviar') {
    const { data: email, error } = await usuario.rpc('email_para_reenviar', { p_empresa: d.empresa, p_usuario: d.usuario });
    if (error) return responder({ error: error.message, codigo: error.code }, 400);
    const r = await usuario.auth.resetPasswordForEmail(email as string, { redirectTo: redirigirA });
    if (r.error) return responder({ error: 'No pudimos mandar el mail. Probá de nuevo en un rato.', codigo: 'mail' }, 502);
    return responder({ resultado: 'reenviado' });
  }

  const { data, error } = await usuario.rpc('invitar_usuario', {
    p_empresa: d.empresa, p_email: d.email, p_nombre: d.nombre ?? '', p_rol: d.rol, p_locales: d.locales ?? [],
  });
  if (error) return responder({ error: error.message, codigo: error.code }, 400);
  const res = data as { resultado: 'agregado' | 'pendiente'; id: string };
  if (res.resultado === 'pendiente') {
    const servicio = createClient(URL_SUPABASE, CLAVE_SERVICIO, { auth: { persistSession: false, autoRefreshToken: false } });
    const r = await servicio.auth.admin.inviteUserByEmail(String(d.email).trim().toLowerCase(), {
      redirectTo: redirigirA,
      data: { nombre: typeof d.nombre === 'string' ? d.nombre : '' },
    });
    if (r.error) return responder({ error: 'Guardamos la invitación pero no pudimos mandar el mail. Probá de nuevo en un rato.', codigo: 'mail' }, 502);
    await servicio.rpc('marcar_invitacion_enviada', { p_invitacion: res.id });
    return responder({ resultado: 'invitado' });
  }
  return responder({ resultado: 'agregado' });
});
