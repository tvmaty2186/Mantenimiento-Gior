#!/usr/bin/env node
/**
 * Corre solo las pruebas e2e que tocan los archivos cambiados respecto de origin/main (doc 09 §2.1).
 * - Pantalla cambiada (apps/web/src/app/<ruta>/...): las pruebas que la visitan y sus controles de diseño.
 * - Prueba cambiada (e2e/*.spec.ts): esa prueba.
 * - Algo compartido (componentes, lib, packages/ui salvo textos, packages/shared, estilos, configuración): TODO.
 * Uso: pnpm --filter @gior/web e2e:cambios [--base <rama>] [--ver] [--archivos a,b] [--todo] [--grupo flujos|diseno]
 *   --ver: solo muestra qué correría. --todo: corre todo. --grupo: solo ese grupo (en GitHub va cada uno en su trabajo).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'origin/main';
const soloVer = args.includes('--ver');
const grupo = args.includes('--grupo') ? args[args.indexOf('--grupo') + 1] : null;
const raiz = execFileSync('git', ['rev-parse', '--show-toplevel']).toString().trim();
const web = join(raiz, 'apps/web');
const git = (...a) => execFileSync('git', a, { cwd: raiz }).toString().split('\n').filter(Boolean);
// --archivos a,b,c: para probar qué correría con esos archivos cambiados.
const lista = args.includes('--archivos') ? args[args.indexOf('--archivos') + 1].split(',') : null;
const cambiados = lista ?? [...new Set([
  ...git('diff', '--name-only', `${base}...HEAD`),
  ...git('diff', '--name-only', 'HEAD'),
  ...git('ls-files', '--others', '--exclude-standard'),
])];

const COMPARTIDO = [
  /^apps\/web\/src\/(componentes|lib|proxy\.ts)/,
  /^apps\/web\/src\/app\/(layout|globals|error|global-error)/,
  /^apps\/web\/src\/app\/admin\/layout/,
  /^apps\/web\/(playwright\.config|next\.config|package\.json|e2e\/ayudas)/,
  /^packages\/ui\/src\/(?!textos\/)/,
  /^packages\/shared\/src\//,
  /^pnpm-lock\.yaml$/,
];
const todo = args.includes('--todo') ? 'pedido con --todo' : cambiados.find((f) => COMPARTIDO.some((r) => r.test(f)));

const specs = readdirSync(join(web, 'e2e')).filter((f) => f.endsWith('.spec.ts') && f !== 'diseno.spec.ts');
const textoSpec = Object.fromEntries(specs.map((f) => [f, readFileSync(join(web, 'e2e', f), 'utf8')]));
const diseno = readFileSync(join(web, 'e2e/diseno.spec.ts'), 'utf8');
const pantallas = [...diseno.matchAll(/\{ ruta: '([^']+)', nombre: '([^']+)'/g)].map((m) => ({ ruta: m[1], nombre: m[2] }));

const flujos = new Set();
const nombresDiseno = new Set();
let disenoEntero = false;
for (const f of cambiados) {
  const spec = f.match(/^apps\/web\/e2e\/([^/]+\.spec\.ts)$/);
  if (spec) {
    if (spec[1] === 'diseno.spec.ts') disenoEntero = true;
    else flujos.add(spec[1]);
    continue;
  }
  const pagina = f.match(/^apps\/web\/src\/app\/(.+)\/[^/]+$/);
  if (!pagina) continue;
  // Ruta hasta el primer segmento dinámico; sin grupos "(...)".
  const partes = [];
  for (const p of pagina[1].split('/')) {
    if (p.startsWith('(')) continue;
    if (p.startsWith('[')) break;
    partes.push(p);
  }
  const ruta = `/${partes.join('/')}`;
  for (const [nombre, texto] of Object.entries(textoSpec)) if (texto.includes(`'${ruta}`) || texto.includes(`\`${ruta}`)) flujos.add(nombre);
  for (const p of pantallas) if (p.ruta === ruta || p.ruta.startsWith(`${ruta}/`) || p.ruta.startsWith(`${ruta}?`)) nombresDiseno.add(p.nombre);
}

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let corridas = [];
if (todo) {
  console.log(`Cambió algo compartido (${todo}): corren TODAS las pruebas.`);
  corridas.push(['--project=flujos'], ['--project=diseno', '--workers=4']);
} else {
  if (flujos.size) corridas.push(['--project=flujos', ...[...flujos].map((s) => `e2e/${s}`)]);
  if (disenoEntero) corridas.push(['--project=diseno', '--workers=4']);
  else if (nombresDiseno.size) corridas.push(['--project=diseno', '--workers=4', '-g', `(${[...nombresDiseno].map(escapar).join('|')}) (diseño correcto|texto agrandado|a pantalla completa|accesibilidad)`]);
}
if (grupo) corridas = corridas.filter((c) => c[0] === `--project=${grupo}`);
console.log(`Archivos cambiados respecto de ${base}: ${cambiados.length}.`);
if (!corridas.length) {
  console.log('Ningún cambio toca el panel: no hay pruebas e2e para correr.');
  process.exit(0);
}
for (const c of corridas) console.log(`→ playwright test ${c.join(' ')}`);
if (soloVer) process.exit(0);
for (const c of corridas) {
  const r = spawnSync('npx', ['playwright', 'test', '--trace', 'off', ...c], { cwd: web, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
