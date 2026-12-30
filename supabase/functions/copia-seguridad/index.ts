// Edge Function "copia-seguridad" (ADR 178): arma la copia de la base y de los archivos, la cifra y la entrega al programa
// de Google (docs/copias/Copias.gs) que la guarda en el Drive del dueño.
// · Pide la clave propia de ese programa en `x-gior-clave`; la base guarda solo su huella. Sin eso no contesta nada.
// · Cifra con la frase COPIAS_FRASE (secreto de esta función, que cargó el dueño): a Google llega cerrada.
// · Se publica con verify_jwt = false: la autorización es esa clave.
import pg from 'npm:pg@8.16.3';
import { cifrar, comprimir, empaquetar, filas, sha256, volcar } from './nucleo.ts';

const TOPE_PAQUETE = 15 * 1024 * 1024;
const TOPE_COPIA = 45 * 1024 * 1024; // Google no recibe respuestas de más de 50 MB.

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

const entregar = (datos: Uint8Array, id: string, nombre: string, huella: string, quedan = false) => {
  if (datos.length > TOPE_COPIA) throw new Error(`La copia pesa ${datos.length} bytes: hay que partirla.`);
  return new Response(datos as Uint8Array<ArrayBuffer>, {
    headers: { 'Content-Type': 'application/octet-stream', 'x-gior-id': id, 'x-gior-nombre': nombre, 'x-gior-sha256': huella, 'x-gior-quedan': quedan ? 'si' : 'no' },
  });
};

/** 2026-12-30_0412, hora argentina. */
const sello = () =>
  new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 16).replace('T', '_').replace(':', '');

async function copiaBase(bd: pg.Client, frase: string) {
  const v = await volcar(bd);
  const cerrada = await cifrar(comprimir(v.sql), frase);
  const huella = await sha256(cerrada);
  const [a] = await filas<{ id: string }>(bd, `select privado.copia_anotar('base', $1, $2, $3) as id`, [cerrada.length, v.filas, huella]);
  return entregar(cerrada, a!.id, `base_${sello()}.sql.gz.gior`, huella);
}

async function copiaArchivos(bd: pg.Client, frase: string) {
  const [desde] = await filas<{ fecha: string; id: string }>(bd, 'select fecha::text, id from privado.copia_desde()');
  // Los de los últimos minutos esperan a la próxima: podría haber uno anterior todavía guardándose.
  const lista = await filas<{ id: string; balde: string; nombre: string; fecha: string; peso: number }>(bd, `
    select id, bucket_id as balde, name as nombre, coalesce(updated_at, created_at)::text as fecha, coalesce((metadata->>'size')::bigint, 0)::int as peso
    from storage.objects
    where coalesce(updated_at, created_at) < now() - interval '10 minutes'
      and (coalesce(updated_at, created_at), id) > ($1::timestamptz, $2::uuid)
    order by coalesce(updated_at, created_at), id limit 200`,
    [desde?.fecha ?? '-infinity', desde?.id ?? '00000000-0000-0000-0000-000000000000']);
  if (lista.length === 0) return responder({ nada: true });
  const tanda: typeof lista = [];
  let peso = 0;
  for (const o of lista) {
    if (tanda.length > 0 && peso + o.peso > TOPE_PAQUETE) break;
    tanda.push(o);
    peso += o.peso;
  }
  const servicio = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const bajar = async (o: { balde: string; nombre: string; fecha: string }) => {
    const ruta = [o.balde, ...o.nombre.split('/')].map(encodeURIComponent).join('/');
    const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/storage/v1/object/${ruta}`, { headers: { Authorization: `Bearer ${servicio}`, apikey: servicio } });
    const datos = new Uint8Array(await r.arrayBuffer());
    if (!r!.ok) {
      // Lo borraron recién: no hay nada que copiar. Cualquier otra falla corta la tanda, así no se saltea ninguno.
      const [sigue] = await filas(bd, 'select 1 from storage.objects where bucket_id = $1 and name = $2', [o.balde, o.nombre]);
      if (!sigue) return null;
      throw new Error(`No se pudo leer un archivo (${r.status}).`);
    }
    return { nombre: `${o.balde}/${o.nombre}`, datos, fecha: new Date(o.fecha) };
  };
  const archivos: NonNullable<Awaited<ReturnType<typeof bajar>>>[] = [];
  for (let i = 0; i < tanda.length; i += 8) {
    for (const a of await Promise.all(tanda.slice(i, i + 8).map(bajar))) if (a) archivos.push(a);
  }
  const ultimo = tanda[tanda.length - 1]!;
  const cerrada = await cifrar(empaquetar(archivos), frase);
  const huella = await sha256(cerrada);
  const [a] = await filas<{ id: string }>(bd, `select privado.copia_anotar('archivos', $1, $2, $3, $4, $5) as id`,
    [cerrada.length, archivos.length, huella, ultimo.fecha, ultimo.id]);
  return entregar(cerrada, a!.id, `archivos_${sello()}_${a!.id.slice(0, 4)}.tar.gior`, huella, tanda.length < lista.length || lista.length === 200);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return responder({ error: 'Método no permitido.' }, 405);
  const clave = req.headers.get('x-gior-clave') ?? '';
  let pedido: { que?: unknown; codigo?: unknown; id?: unknown; bytes?: unknown };
  try {
    pedido = (await req.json()) as typeof pedido;
  } catch {
    return responder({ error: 'Pedido inválido.' }, 400);
  }
  if (clave.length < 40 || clave.length > 200) return responder({ error: 'No autorizado.' }, 401);
  const bd = new pg.Client({ connectionString: Deno.env.get('SUPABASE_DB_URL')!, connectionTimeoutMillis: 15_000 });
  try {
    await bd.connect();
    const frase = Deno.env.get('COPIAS_FRASE')?.trim() ?? '';
    const sinFrase = () => responder({ error: 'Falta cargar la frase en Supabase, o tiene menos de 16 letras.' }, 409);
    if (pedido.que === 'vincular') {
      if (frase.length < 16) return sinFrase();
      const [r] = await filas<{ ok: boolean }>(bd, 'select privado.copia_vincular($1, $2) as ok', [String(pedido.codigo ?? ''), clave]);
      return r!.ok ? responder({ ok: true }) : responder({ error: 'El código ya se usó o venció.' }, 401);
    }
    const [r] = await filas<{ ok: boolean }>(bd, 'select privado.copia_autorizada($1) as ok', [clave]);
    if (!r!.ok) return responder({ error: 'No autorizado.' }, 401);
    if (pedido.que === 'guardada') {
      const [g] = await filas<{ ok: boolean }>(bd, 'select privado.copia_confirmar($1, $2) as ok', [String(pedido.id), Number(pedido.bytes)]);
      return g!.ok ? responder({ ok: true }) : responder({ error: 'La copia no llegó entera.' }, 409);
    }
    if (frase.length < 16) return sinFrase();
    if (pedido.que === 'base') return await copiaBase(bd, frase);
    if (pedido.que === 'archivos') return await copiaArchivos(bd, frase);
    return responder({ error: 'Pedido inválido.' }, 400);
  } catch (e) {
    console.error('copia-seguridad', e instanceof Error ? e.message : e);
    return responder({ error: 'No se pudo armar la copia.' }, 500);
  } finally {
    await bd.end().catch(() => {});
  }
});
