import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { armarIndice, buscarAyuda } from './buscar';
import { escribirJson, generarManual, limpiar } from './generar';
import { FRECUENTES, FRECUENTES_LOCAL, GRUPOS_AYUDA, fichasDeRuta, veFicha } from './indice';

const ruta = (r: string) => fileURLToPath(new URL(r, import.meta.url));
const fichas = generarManual(ruta('../../../../../docs/manual'));

describe('manual de Ayuda (ADR 173)', () => {
  it('manual.json está al día con docs/manual (si falla: pnpm --filter @gior/web manual)', () => {
    expect(readFileSync(ruta('./manual.json'), 'utf8') === escribirJson(fichas)).toBe(true);
  });

  it('no muestra datos internos', () => {
    for (const f of fichas) {
      const todo = JSON.stringify([f.titulo, f.para, f.llega, f.temas]);
      const malos = todo.match(/.{0,40}(?:ADR|demo\d|@demo|dueño|`|\.md\b|\/admin|(?<!…)\/local\b|informe de prueba|Captura:|"[a-z]+\.(?:ver|crear|editar|administrar|gestionar)\b).{0,20}/g);
      expect(malos, f.id).toBeNull();
    }
  });

  it('todas las fichas están en un grupo, y una sola vez', () => {
    expect(GRUPOS_AYUDA.flatMap((g) => g.fichas.map(([id]) => id)).sort()).toEqual(fichas.map((f) => f.id).sort());
  });

  it('las preguntas frecuentes tienen respuesta', () => {
    for (const [p, ficha, tema] of [...FRECUENTES, ...FRECUENTES_LOCAL]) {
      expect(fichas.find((f) => f.id === ficha)?.temas.some((t) => t.id === tema), p).toBe(true);
    }
  });

  it('limpia lo del equipo y deja lo demás', () => {
    expect(limpiar('Tocá **Guardar** (ADR 12, 14). Elegí `Compras`.')).toBe('Tocá **Guardar**. Elegí "Compras".');
    expect(limpiar('Sin permiso `tickets.crear`')).toBe('Sin permiso');
  });

  it('la ayuda de la pantalla es la de la ruta más específica', () => {
    const ids = fichas.map((f) => f.id);
    expect(fichasDeRuta('/admin/tecnicos/en-vivo', ids)).toEqual(['cuadrillas-en-vivo']);
    expect(fichasDeRuta('/admin/solicitudes/x', ids)).toEqual(['solicitudes']);
    expect(fichasDeRuta('/admin/loquesea', ids)).toEqual([]);
  });

  it('cada uno ve lo que puede usar', () => {
    const nadie = { permisos: new Map(), esSuperadmin: false, usaStock: false };
    const f = (id: string) => fichas.find((x) => x.id === id)!;
    expect(veFicha(f('usuarios'), nadie)).toBe(false);
    expect(veFicha(f('empresas'), nadie)).toBe(false);
    expect(veFicha(f('inicio'), nadie)).toBe(true);
    expect(veFicha(f('stock'), { ...nadie, esSuperadmin: true })).toBe(false);
  });
});

describe('buscador de preguntas', () => {
  const indice = armarIndice(fichas);
  const primeras = (p: string, n = 3) => buscarAyuda(indice, p).slice(0, n).map((e) => `${e.ficha}/${e.tema}`);
  it.each([
    ['¿Cómo asigno un técnico a una OT?', 'asignar-tecnicos/asignar'],
    ['como mando un proveedor', 'asignar-tecnicos/mandar-un-proveedor-y-cerrar-su-trabajo'],
    ['quiero cambiar la clave', 'mi-legajo/cambiar-la-contrasena'],
    ['contraseña nueva para un empleado', 'usuarios/poner-una-contrasena-nueva-a-una-persona'],
    ['pedir por correo', 'solicitudes/pedir-por-mail-lo-de-un-pedido-todo-o-una-parte'],
    ['prestar una herramienta', 'herramientas/prestar-o-asignar-panol'],
    ['cómo borro un turno', 'turnos/borrar-un-turno'],
    ['cargar multa', 'vehiculos/cargar-una-multa'],
    ['tareas para tildar', 'formularios/armar-una-lista-de-tareas-para-tildar'],
    ['imprimir etiquetas qr', 'locales/imprimir-las-etiquetas-qr-de-un-local'],
    ['rechazar un pedido', 'solicitudes/rechazar-o-cancelar'],
    ['bajar reporte a excel', 'reportes/bajarlo-a-excel'],
    ['clav', 'mi-legajo/cambiar-la-contrasena'],
    ['provedor nuevo', 'proveedores/agregar-un-proveedor'],
    ['invitar', 'usuarios/invitar-a-una-persona-con-su-legajo'],
  ])('%s', (pregunta, esperado) => {
    expect(primeras(pregunta), primeras(pregunta).join(' ')).toContain(esperado);
  });
  it('sin palabras útiles o sin nada parecido, no inventa', () => {
    expect(buscarAyuda(indice, '¿cómo hago?')).toEqual([]);
    expect(buscarAyuda(indice, 'xilofón cuántico')).toEqual([]);
  });
});
