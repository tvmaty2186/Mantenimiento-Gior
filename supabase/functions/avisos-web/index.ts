// Edge Function "avisos-web" (ADR 125): manda una notificación por Web Push a los navegadores de la persona.
// La llama la base (pg_net, disparador de public.notificaciones) con la clave compartida en `x-gior-clave`.
// · Lee el aviso, los navegadores y las claves VAPID con public.aviso_web_para_enviar (Vault; solo service_role).
// · Cifra y firma con `web-push`; los navegadores que ya no existen (404/410) se dan de baja.
// · Con { "preparar": true } genera las claves VAPID y las guarda en Vault
//   (public.guardar_vapid_web): la privada nunca sale de Supabase. Devuelve la pública.
// Se publica con verify_jwt = false: la autorización es la clave compartida, que valida la base.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const URL_SUPABASE = Deno.env.get('SUPABASE_URL')!;
const CLAVE_SERVICIO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CONTACTO = 'https://mantenimiento-gior.vercel.app';

interface Suscripcion {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}
interface Aviso {
  titulo: string;
  cuerpo: string;
  url: string;
  etiqueta: string;
  urgente: boolean;
  vapid_publica: string | null;
  vapid_privada: string | null;
  suscripciones: Suscripcion[];
}

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return responder({ error: 'Método no permitido.' }, 405);
  const clave = req.headers.get('x-gior-clave');
  let pedido: { notificacion_id?: unknown; preparar?: unknown };
  try {
    pedido = (await req.json()) as typeof pedido;
  } catch {
    return responder({ error: 'Pedido inválido.' }, 400);
  }
  if (!clave) return responder({ error: 'Pedido inválido.' }, 400);
  const sb = createClient(URL_SUPABASE, CLAVE_SERVICIO, { auth: { persistSession: false } });
  const preparar = async () => {
    const nuevas = webpush.generateVAPIDKeys();
    const { data, error } = await sb.rpc('guardar_vapid_web', { p_clave: clave, p_publica: nuevas.publicKey, p_privada: nuevas.privateKey });
    return error ? null : (data as string);
  };
  if (pedido.preparar === true) {
    const publica = await preparar();
    return publica ? responder({ publica }) : responder({ error: 'No autorizado.' }, 401);
  }
  const id = pedido.notificacion_id;
  if (typeof id !== 'string') return responder({ error: 'Pedido inválido.' }, 400);
  const { data, error } = await sb.rpc('aviso_web_para_enviar', { p_clave: clave, p_notificacion: id });
  if (error) return responder({ error: 'No autorizado.' }, 401);
  const aviso = data as Aviso | null;
  if (!aviso || aviso.suscripciones.length === 0) return responder({ enviados: 0 });
  if (!aviso.vapid_publica || !aviso.vapid_privada) return responder({ error: 'Faltan las claves VAPID.' }, 500);

  webpush.setVapidDetails(CONTACTO, aviso.vapid_publica, aviso.vapid_privada);
  const contenido = JSON.stringify({ titulo: aviso.titulo, cuerpo: aviso.cuerpo, url: aviso.url, etiqueta: aviso.etiqueta });
  const bajas: string[] = [];
  let enviados = 0;
  await Promise.all(
    aviso.suscripciones.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, contenido, {
          TTL: 60 * 60 * 24,
          urgency: aviso.urgente ? 'high' : 'normal',
        });
        enviados += 1;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) bajas.push(s.id);
      }
    }),
  );
  if (bajas.length > 0) await sb.rpc('bajar_suscripciones_web', { p_clave: clave, p_ids: bajas });
  return responder({ enviados, bajas: bajas.length });
});
