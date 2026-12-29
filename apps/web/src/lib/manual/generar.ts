import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Bloque, Ficha, Tema } from './tipos.ts';

/**
 * Pasa `docs/manual/**.md` a `manual.json`, lo que muestra Ayuda (ADR 173). Saca lo que es del equipo y no de quien usa
 * el sistema: capturas, datos de prueba, números de decisión, códigos de permiso y direcciones.
 */
const PERFILES = ['gestion', 'encargados', 'tecnicos'] as const;

export const idTema = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

export function limpiar(texto: string, titulos: Record<string, string> = {}): string {
  return texto
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/\s*\*\*Capturas?:\*\*.*$/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`?(?:\.\.\/)?(?:[a-z]+\/)?\b([a-z-]+)\.md\b`?/g, (_, f: string) => `**${titulos[f] ?? f}**`)
    .replace(/\s*[·–-]\s*pedido del dueño[^.;)|]*/gi, '')
    .replace(/\s*\((?:[^()]*?\b)?(?:pedido del dueño|informe de prueba|informe de uso)[^()]*\)/gi, '')
    // (ADR 12), (… – ADR 12), ADR 12:
    .replace(/\s*\((?:ver )?(?:ADR \d+(?:\s*(?:,|y|a)\s*(?:ADR )?\d+)*)\)/g, '')
    .replace(/\s*[;,·–-]?\s*(?:ver )?ADR \d+(?:\s*(?:,|y|a)\s*(?:ADR )?\d+)*/g, '')
    // Direcciones y permisos
    .replace(/\s*\((?:`\/[^`]*`(?:\s*[,;y]\s*)?)+\)/g, '')
    .replace(/\s*\((?:con )?permisos? `[a-z_]+\.[a-z_]+`(?:\s*(?:,|o|y)\s*`[a-z_]+\.[a-z_]+`)*\)/g, '')
    .replace(/((?:[Ss]in|[Cc]on|[Pp]ide|[Ff]alta) )(el |los )?permisos? `[a-z_]+\.[a-z_]+`(?:\s*(?:,|o|y|ni)\s*`[a-z_]+\.[a-z_]+`)*/g, '$1permiso')
    .replace(/`[a-z]+(?:_[a-z]+)*\.[a-z]+(?:_[a-z]+)*`/g, (x) => (/\.(com|ar|jpg|png|pdf|eml|xlsx)`$/.test(x) ? x : 'permiso'))
    .replace(/permiso(?:\s*(?:,|\/|(?:o|y|ni)(?: el)?)?\s+permiso)+/g, 'permiso')
    // Datos de prueba
    .replace(/\s*\((?:en la )?[Dd]emo[^()]*\)/g, '')
    .replace(/\s*\b(?:En la demo|Demo|Datos demo)\b:?[^|]*?(?:\.(?=\s|$)|$)/g, '')
    .replace(/`([^`]+)`/g, '"$1"')
    .replace(/""/g, '"')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+([.,;:)])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const celdas = (l: string) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));

function leerBloques(lineas: string[], limpia: (t: string) => string): Bloque[] {
  const b: Bloque[] = [];
  let abierto = false;
  for (const [n, l] of lineas.entries()) {
    const ultimo = b.at(-1);
    if (!l.trim()) {
      abierto = false;
    } else if (/^\s*\|/.test(l)) {
      const c = celdas(l);
      if (c.every((x) => /^:?-*:?$/.test(x))) continue;
      const conTitulos = /^\s*\|[\s:|-]+\|\s*$/.test(lineas[n + 1] ?? '');
      if (ultimo?.t === 'tabla' && (abierto || !conTitulos)) ultimo.f.push(c);
      else b.push({ t: 'tabla', c, f: [] });
      abierto = true;
    } else if (/^(\d+\.|[-*]) /.test(l)) {
      const t = /^\d/.test(l) ? 'ol' : 'ul';
      const x = l.replace(/^(\d+\.|[-*]) /, '');
      if (ultimo?.t === t) ultimo.i.push(x);
      else b.push({ t, i: [x] });
      abierto = true;
    } else if (abierto && ultimo && (ultimo.t === 'ul' || ultimo.t === 'ol') && !/^\*\*(Resultado|Captura)/.test(l)) {
      ultimo.i[ultimo.i.length - 1] += ` ${l.trim().replace(/^[-*] /, '· ')}`;
    } else if (abierto && ultimo?.t === 'p' && !/^\*\*(Resultado|Captura)/.test(l)) {
      ultimo.x += ` ${l.trim()}`;
    } else {
      b.push({ t: 'p', x: l.trim() });
      abierto = true;
    }
  }
  return b.flatMap((x): Bloque[] => {
    if (x.t === 'p') return limpia(x.x) ? [{ t: 'p', x: limpia(x.x) }] : [];
    if (x.t === 'tabla') {
      // "Tipo" (botón, campo…) es para quien arma los videos: no hace falta para usar el sistema.
      const sinTipo = (r: string[]) => r.filter((_, n) => !/^Tipo$/i.test(x.c[n] ?? ''));
      const f = x.f.map((r) => sinTipo(r).map(limpia)).filter((r) => r[0]);
      return f.length ? [{ t: 'tabla', c: sinTipo(x.c).map(limpia), f }] : [];
    }
    const i = x.i.map(limpia).filter(Boolean);
    return i.length ? [{ t: x.t, i }] : [];
  });
}

const OMITIR = /datos demo|para practicar/i;

export function leerFicha(id: string, perfil: Ficha['perfil'], md: string, titulos: Record<string, string>): Ficha {
  const limpia = (t: string) => limpiar(t, titulos);
  const lineas = md.replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const titulo = limpia((lineas.find((l) => l.startsWith('# ')) ?? `# ${id}`).slice(2));
  const primera = lineas.findIndex((l) => l.startsWith('## '));
  const cabeza = lineas.slice(1, primera < 0 ? undefined : primera).join(' ');
  const parte = (r: RegExp) => limpia((r.exec(cabeza)?.[1] ?? '').replace(/[\s·]+$/, ''));
  const quien = /\*\*Quién l[ao] ve:\*\*(.*?)(?=\*\*Cómo se llega|$)/.exec(cabeza)?.[1] ?? '';
  const temas: Tema[] = [];
  let seccion = '';
  let nombre: string | null = null;
  let junta: string[] = [];
  const cerrar = () => {
    if (nombre && !OMITIR.test(seccion) && !OMITIR.test(nombre)) {
      const bloques = leerBloques(junta, limpia);
      const accion = /acciones/i.test(seccion);
      if (/mensajes/i.test(nombre)) {
        // Cada mensaje es una pregunta: por qué aparece y qué hacer.
        for (const b of bloques) {
          if (b.t !== 'tabla') continue;
          for (const f of b.f) {
            const x = b.c.slice(1).flatMap((c, n) => (f[n + 1] && !/^[—–-]$/.test(f[n + 1]!) ? [`**${c}:** ${f[n + 1]}`] : []));
            if (x.length) temas.push({ id: idTema(f[0]!), titulo: `Mensaje: ${f[0]!.replace(/\*\*|^"|"$/g, '')}`, bloques: x.map((p) => ({ t: 'p', x: p })) });
          }
        }
      } else if (bloques.length) temas.push({ id: idTema(limpia(nombre)), titulo: limpia(nombre).replace(/\*\*/g, ''), ...(accion ? { accion: true as const } : {}), bloques });
    }
    junta = [];
  };
  for (const l of primera < 0 ? [] : lineas.slice(primera)) {
    const h = /^(##|###) (.*)$/.exec(l);
    if (!h) junta.push(l.replace(/^#### (.*)$/, '**$1**'));
    else {
      cerrar();
      if (h[1] === '##') seccion = h[2]!;
      nombre = h[2]!;
    }
  }
  cerrar();
  const usados = new Set<string>();
  for (const t of temas) {
    const base = t.id;
    for (let n = 2; usados.has(t.id); n++) t.id = `${base}-${n}`;
    usados.add(t.id);
  }
  return {
    id,
    perfil,
    titulo,
    para: parte(/\*\*Para qué sirve:\*\*(.*?)(?=\*\*(?:Quién l[ao] ve|Cómo se llega)|$)/),
    llega: parte(/\*\*Cómo se llega:\*\*(.*?)(?=\*\*Quién l[ao] ve|$)/),
    permisos: [...new Set([...quien.matchAll(/`([a-z_]+\.[a-z_]+)`/g)].map((m) => m[1]!))],
    soloSuperadmin: /solo el superadministrador/i.test(quien),
    temas,
  };
}

export function generarManual(docs: string): Ficha[] {
  const archivos = PERFILES.flatMap((perfil) =>
    readdirSync(join(docs, perfil))
      .filter((f) => f.endsWith('.md'))
      .sort()
      .map((f) => {
        const base = f.slice(0, -3);
        return { base, perfil, id: perfil === 'tecnicos' && base !== 'app' ? `app-${base}` : base, md: readFileSync(join(docs, perfil, f), 'utf8') };
      }),
  );
  const titulos = Object.fromEntries(archivos.map((a) => [a.base, (/^# (.*)$/m.exec(a.md)?.[1] ?? a.base).trim()]).reverse());
  return archivos.map((a) => leerFicha(a.id, a.perfil, a.md, titulos));
}

export const escribirJson = (fichas: Ficha[]) => `[\n${fichas.map((f) => JSON.stringify(f)).join(',\n')}\n]\n`;

/** Rehace `manual.json` si cambió la documentación. Sin la carpeta `docs`, deja el que está. */
export function actualizarManual(docs: string, salida: string) {
  if (!existsSync(docs)) return;
  const nuevo = escribirJson(generarManual(docs));
  if (!existsSync(salida) || readFileSync(salida, 'utf8') !== nuevo) writeFileSync(salida, nuevo);
}
