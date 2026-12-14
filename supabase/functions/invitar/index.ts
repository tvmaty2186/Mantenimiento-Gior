// Edge Function "invitar" (ADR 032 y 093).
// La clave de servicio la pone Supabase en el entorno de la función: nunca sale de Supabase ni llega al panel.
// 1. Con la sesión de quien invita llama a public.invitar_usuario (ahí se controlan permisos y roles).
// 2. Si la persona no tiene cuenta, se la crea con nombre, apellido, teléfono y nombre de usuario:
//    · canal "mail": Supabase Auth le manda el mail de invitación;
//    · canal "whatsapp": se genera el enlace de invitación y se devuelve, para mandarlo por WhatsApp.
//      Si no tiene mail, la cuenta usa uno interno "<usuario>@sin-mail.invalid" (dominio reservado: no llega nada).
// "reenviar": a quien todavía no entró, le manda el mail para elegir contraseña o devuelve un enlace nuevo.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_SUPABASE = Deno.env.get('SUPABASE_URL')!;
const CLAVE_ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const CLAVE_SERVICIO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const SIN_MAIL = '@sin-mail.invalid';

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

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
  const canal = d.canal === 'whatsapp' ? 'whatsapp' : 'mail';
  const usuario = createClient(URL_SUPABASE, CLAVE_ANON, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const servicio = createClient(URL_SUPABASE, CLAVE_SERVICIO, { auth: { persistSession: false, autoRefreshToken: false } });

  if (d.accion === 'reenviar') {
    const { data: email, error } = await usuario.rpc('email_para_reenviar', { p_empresa: d.empresa, p_usuario: d.usuario });
    if (error) return responder({ error: error.message, codigo: error.code }, 400);
    if (canal === 'whatsapp' || String(email).endsWith(SIN_MAIL)) {
      const r = await servicio.auth.admin.generateLink({ type: 'recovery', email: email as string, options: { redirectTo: redirigirA } });
      if (r.error) return responder({ error: 'No pudimos armar el enlace. Probá de nuevo en un rato.', codigo: 'enlace' }, 502);
      return responder({ resultado: 'reenviado', enlace: r.data.properties.action_link });
    }
    const r = await usuario.auth.resetPasswordForEmail(email as string, { redirectTo: redirigirA });
    if (r.error) return responder({ error: 'No pudimos mandar el mail. Probá de nuevo en un rato.', codigo: 'mail' }, 502);
    return responder({ resultado: 'reenviado' });
  }

  const nombre = texto(d.nombre, 80);
  const apellido = texto(d.apellido, 80);
  const telefono = texto(d.telefono, 30);
  const nombreUsuario = texto(d.nombreUsuario, 30).toLowerCase();
  let email = texto(d.email, 254).toLowerCase();
  if (!email) {
    if (canal !== 'whatsapp') return responder({ error: 'Escribí el mail o elegí WhatsApp.', codigo: '22023' }, 400);
    if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(nombreUsuario)) return responder({ error: 'Revisá el nombre de usuario.', codigo: '22023' }, 400);
    email = `${nombreUsuario}${SIN_MAIL}`;
  }

  const { data, error } = await usuario.rpc('invitar_usuario', {
    p_empresa: d.empresa, p_email: email, p_nombre: `${nombre} ${apellido}`.trim(), p_rol: d.rol, p_locales: d.locales ?? [],
  });
  if (error) return responder({ error: error.message, codigo: error.code }, 400);
  const res = data as { resultado: 'agregado' | 'pendiente'; id: string };

  if (res.resultado === 'agregado') {
    const { data: m } = await servicio.from('membresias').select('usuario_id').eq('id', res.id).single();
    return responder({ resultado: 'agregado', usuarioId: m?.usuario_id ?? null });
  }

  const metadatos = { nombre, apellido, telefono, nombre_usuario: nombreUsuario };
  if (canal === 'whatsapp') {
    const r = await servicio.auth.admin.generateLink({ type: 'invite', email, options: { redirectTo: redirigirA, data: metadatos } });
    if (r.error) return responder({ error: 'Guardamos la invitación pero no pudimos armar el enlace. Probá de nuevo en un rato.', codigo: 'enlace' }, 502);
    await servicio.rpc('marcar_invitacion_enviada', { p_invitacion: res.id });
    return responder({ resultado: 'invitado', usuarioId: r.data.user.id, enlace: r.data.properties.action_link });
  }
  const r = await servicio.auth.admin.inviteUserByEmail(email, { redirectTo: redirigirA, data: metadatos });
  if (r.error) return responder({ error: 'Guardamos la invitación pero no pudimos mandar el mail. Probá de nuevo en un rato.', codigo: 'mail' }, 502);
  await servicio.rpc('marcar_invitacion_enviada', { p_invitacion: res.id });
  return responder({ resultado: 'invitado', usuarioId: r.data.user?.id ?? null });
});
