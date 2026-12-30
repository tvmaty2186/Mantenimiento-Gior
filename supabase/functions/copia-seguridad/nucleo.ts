// Armado y cifrado de las copias (ADR 178). Sin red ni secretos: se prueba solo con una base local.
import { gunzipSync, gzipSync } from 'node:zlib';
import { Buffer } from 'node:buffer';
import type { Client } from 'npm:pg@8.16.3';

export async function filas<T>(bd: Client, sql: string, datos: unknown[] = []): Promise<T[]> {
  return (await bd.query(sql, datos)).rows as T[];
}

/** Formato .gior: "GIOR1" + sal (16) + vector (12) + AES-256-GCM. Lo abre scripts/produccion/abrir_copia.py. */
const MARCA = new TextEncoder().encode('GIOR1');
export const VUELTAS = 600_000;

async function llave(frase: string, sal: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(frase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: VUELTAS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export function hex(b: ArrayBuffer | Uint8Array) {
  return Buffer.from(b as ArrayBuffer).toString('hex');
}
export async function sha256(b: Uint8Array) {
  return hex(await crypto.subtle.digest('SHA-256', b as Uint8Array<ArrayBuffer>));
}

/** Cifra y, antes de entregar, vuelve a abrir lo cifrado y lo compara: una copia que no abre no sale. */
export async function cifrar(datos: Uint8Array, frase: string): Promise<Uint8Array> {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await llave(frase, sal);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, datos as Uint8Array<ArrayBuffer>));
  const abierto = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, k, cifrado));
  if ((await sha256(abierto)) !== (await sha256(datos))) throw new Error('La copia no abre igual.');
  const todo = new Uint8Array(MARCA.length + 28 + cifrado.length);
  todo.set(MARCA, 0);
  todo.set(sal, 5);
  todo.set(iv, 21);
  todo.set(cifrado, 33);
  return todo;
}

const FUERA = new Set(['privado.copias_config', 'privado.copias_seguridad', 'privado.intentos_ingreso']);
const DE_AUTH = ['users', 'identities', 'mfa_factors'];

const ESCAPES: Record<string, string> = { '\\': '\\\\', '\t': '\\t', '\n': '\\n', '\r': '\\r' };
/** Un valor en el formato de texto de COPY. */
export const paraCopy = (v: string | null) => (v === null ? '\\N' : v.replace(/[\\\t\n\r]/g, (c) => ESCAPES[c]!));

/**
 * Todos los datos en un .sql que se carga con psql sobre una base nueva que ya tiene las migraciones.
 * Sale de una sola foto de la base (repeatable read): nada queda a medio guardar.
 */
export async function volcar(bd: Client): Promise<{ sql: Uint8Array; filas: number; tablas: number }> {
  await bd.query('begin isolation level repeatable read read only');
  try {
    const tablas = await filas<{ esquema: string; tabla: string; columnas: string; textos: string }>(bd, `
      select n.nspname as esquema, c.relname as tabla,
             string_agg(quote_ident(a.attname), ', ' order by a.attnum) as columnas,
             string_agg(quote_ident(a.attname) || '::text', ', ' order by a.attnum) as textos
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
      where c.relkind in ('r', 'p') and not c.relispartition
        and (n.nspname in ('public', 'privado') or (n.nspname = 'auth' and c.relname = any('{${DE_AUTH.join(',')}}')))
      group by 1, 2 order by 1, 2`);
    const [cual] = await filas<{ version: string; fecha: string }>(bd, `select max(version) as version, now()::text as fecha from supabase_migrations.schema_migrations`);
    const secuencias = await filas<{ orden: string }>(bd, `
      select format('select setval(%L, %s, true);', quote_ident(schemaname) || '.' || quote_ident(sequencename), last_value) as orden
      from pg_sequences where schemaname in ('public', 'privado') and last_value is not null order by 1`);
    const van = tablas.filter((x) => !FUERA.has(`${x.esquema}.${x.tabla}`));
    const nombre = (x: { esquema: string; tabla: string }) => `"${x.esquema}"."${x.tabla}"`;
    const partes: Uint8Array[] = [];
    const texto = (s: string) => partes.push(new TextEncoder().encode(s));
    texto(
      `-- Copia de seguridad de Mantenimiento Gior del ${cual!.fecha}. Base en la migración ${cual!.version}.\n` +
        `-- Se carga sobre una base NUEVA con las migraciones aplicadas: psql -v ON_ERROR_STOP=1 -f este.sql\n` +
        `\\set ON_ERROR_STOP on\nbegin;\nset local session_replication_role = replica;\nset local client_encoding = 'UTF8';\n` +
        `do $$ begin\n  if exists (select 1 from auth.users) then raise exception 'Esta base ya tiene usuarios: la copia va sobre una base nueva.'; end if;\n` +
        `  if (select max(version) from supabase_migrations.schema_migrations) <> '${cual!.version}' then raise exception 'La base tiene que estar en la migración ${cual!.version}.'; end if;\nend $$;\n` +
        `truncate ${van.filter((x) => x.esquema !== 'auth').map(nombre).join(', ')};\n`,
    );
    let total = 0;
    for (const x of van) {
      texto(`\ncopy ${nombre(x)} (${x.columnas}) from stdin;\n`);
      // Con consultas comunes y de a tandas: el modo COPY de las librerías se cuelga en Deno con las tablas vacías.
      await bd.query(`declare gior no scroll cursor for select ${x.textos} from ${nombre(x)}`);
      for (;;) {
        const { rows } = await bd.query({ text: 'fetch 2000 from gior', rowMode: 'array' });
        if (rows.length === 0) break;
        texto(rows.map((f: (string | null)[]) => f.map(paraCopy).join('\t') + '\n').join(''));
        total += rows.length;
      }
      await bd.query('close gior');
      texto('\\.\n');
    }
    texto(`\n${secuencias.map((s) => s.orden).join('\n')}\ncommit;\n`);
    return { sql: Buffer.concat(partes), filas: total, tablas: van.length };
  } finally {
    await bd.query('rollback');
  }
}

export const comprimir = (b: Uint8Array): Uint8Array => gzipSync(b, { level: 3 });
export const descomprimir = (b: Uint8Array): Uint8Array => gunzipSync(b);

/** Paquete .tar común con varios archivos (nombres largos con registro pax). */
export function empaquetar(archivos: { nombre: string; datos: Uint8Array; fecha: Date }[]): Uint8Array {
  const e = new TextEncoder();
  const partes: Uint8Array[] = [];
  const entrada = (nombre: Uint8Array, tipo: string, datos: Uint8Array, fecha: Date) => {
    const c = new Uint8Array(512);
    const pone = (s: string, en: number) => c.set(e.encode(s), en);
    const octal = (n: number, largo: number) => n.toString(8).padStart(largo - 1, '0') + '\0';
    c.set(nombre.subarray(0, 100), 0);
    pone(octal(0o600, 8), 100);
    pone(octal(0, 8), 108);
    pone(octal(0, 8), 116);
    pone(octal(datos.length, 12), 124);
    pone(octal(Math.max(0, Math.floor(fecha.getTime() / 1000)), 12), 136);
    pone('        ', 148);
    pone(tipo, 156);
    pone('ustar\x0000', 257);
    pone(c.reduce((a, b) => a + b, 0).toString(8).padStart(6, '0') + '\0 ', 148);
    partes.push(c, datos, new Uint8Array((512 - (datos.length % 512)) % 512));
  };
  for (const a of archivos) {
    const n = e.encode(a.nombre);
    if (n.length > 100) {
      const cuerpo = e.encode(` path=${a.nombre}\n`).length;
      let largo = cuerpo + 1;
      while (String(largo).length + cuerpo !== largo) largo = String(largo).length + cuerpo;
      entrada(e.encode('pax'), 'x', e.encode(`${largo} path=${a.nombre}\n`), a.fecha);
    }
    entrada(n, '0', a.datos, a.fecha);
  }
  partes.push(new Uint8Array(1024));
  return Buffer.concat(partes);
}
