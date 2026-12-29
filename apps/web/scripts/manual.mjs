// Rehace el manual que se ve en Ayuda (ADR 173): pnpm --filter @gior/web manual
import { fileURLToPath } from 'node:url';
import { actualizarManual } from '../src/lib/manual/generar.ts';

const ruta = (r) => fileURLToPath(new URL(r, import.meta.url));
actualizarManual(ruta('../../../docs/manual'), ruta('../src/lib/manual/manual.json'));
