import type { Bloque, Ficha } from './tipos';

/** Buscador de preguntas de Ayuda (ADR 173): entiende la pregunta como la diría una persona. Corre en el navegador. */
export interface Entrada {
  clave: string;
  ficha: string;
  fichaTitulo: string;
  tema: string;
  titulo: string;
  bloques: Bloque[];
  peso: number;
  t: string[];
  f: string[];
  c: Set<string>;
}

const VACIAS = new Set(
  ('a al algo ante aca ahi asi bien como con cual cuales cuando de del desde donde e el ella en es esa ese eso esta este esto estoy hay hace hacer hacen hago haces la las le les lo los me mi mis '
    + 'necesito no o para pasa pero podemos poder por porque puede puedo que quien quiero saber se ser si sirve sobre son su sus te tengo tiene tu un una unas uno unos y ya yo ver veo sistema').split(' '),
);

/** Palabras que la gente usa para lo mismo. La primera de cada grupo representa a todas. */
const SINONIMOS = [
  'ot ots orden ordenes', 'ticket tickets reclamo reclamos', 'contrasena clave password contrasenas', 'eliminar borrar sacar quitar borro elimino saco quito',
  'crear agregar nuevo nueva cargar armar sumar alta agrego cargo armo creo sumo generar genero', 'persona usuario usuarios personas empleado empleados gente', 'mail correo email mails gmail',
  'celular telefono movil', 'excel planilla xls', 'pdf imprimir imprimo impresion', 'comprar compras compro compra', 'local locales sucursal sucursales', 'vehiculo vehiculos camioneta auto autos camion',
  'turno turnos guardia guardias horario horarios franco francos', 'preventivo preventivos plan planes', 'gps ubicacion mapa seguimiento posicion', 'logo logos marca', 'foto fotos imagen imagenes',
  'pedir pido pedido pedidos solicitud solicitudes solicitar', 'entregar entrego entrega entregas dar doy', 'asignar asigno asignacion mandar mando enviar envio', 'cambiar cambio editar edito modificar modifico corregir corrijo',
  'proveedor proveedores contratista contratistas tercero terceros', 'tecnico tecnicos', 'herramienta herramientas', 'formulario formularios checklist planillas', 'bajar bajo descargar descargo exportar exporto',
  'invitar invito invitacion', 'entrar entro ingresar ingreso', 'prestar presto prestamo prestamos', 'devolver devuelvo devolucion devoluciones', 'aviso avisos notificacion notificaciones alerta alertas campanita',
  'permiso permisos rol roles', 'cancelar cancelo rechazar rechazo anular anulo', 'reporte reportes informe informes', 'pausar pauso pausa', 'terminar termino finalizar finalizo cerrar cierro', 'firmar firmo firma firmas', 'tildar tildo casilla tilde',
];
const REPRESENTA = new Map(SINONIMOS.flatMap((g) => g.split(' ').map((p, _, l) => [p, l[0]!] as const)));

const normal = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Raíz simple: "herramientas" y "herramienta", "asignarle" y "asignar". */
const raiz = (p: string) => (p.length <= 4 ? p : p.replace(/(?:l[aeo]s?|nos|me|se)$/, (x) => (/r$/.test(p.slice(0, -x.length)) ? '' : x)).replace(/(?:es|s)$/, '').replace(/(?:ando|iendo|ados?|adas?|ar|er|ir|an|en|[aeo])$/, ''));

export function palabras(texto: string): string[] {
  return (normal(texto).match(/[a-z0-9ñ]+/g) ?? []).filter((p) => !VACIAS.has(p)).map((p) => REPRESENTA.get(p) ?? raiz(REPRESENTA.get(p.replace(/(?:l[aeo]s?)$/, '')) ?? p));
}

const plano = (b: Bloque) => (b.t === 'p' ? b.x : b.t === 'tabla' ? b.f.flat().join(' ') : b.i.join(' '));

export function armarIndice(fichas: Ficha[]): Entrada[] {
  return fichas.flatMap((f) => {
    const entrada = (tema: string, titulo: string, bloques: Bloque[], peso: number, clave = tema): Entrada => ({
      clave: `${f.id}/${clave}`, ficha: f.id, fichaTitulo: f.titulo, tema, titulo, bloques, peso,
      t: palabras(titulo), f: palabras(f.titulo), c: new Set(palabras(bloques.map(plano).join(' '))),
    });
    return f.temas.flatMap((t) => {
      if (t.accion) return [entrada(t.id, t.titulo, t.bloques, 1.6)];
      // De las tablas de una pantalla, cada renglón contesta "qué es / para qué sirve" ese botón o campo.
      const renglones = t.bloques.flatMap((b) =>
        b.t === 'tabla' ? b.f.map((r, n) => entrada(t.id, r[0]!.replace(/\*\*/g, ''), [{ t: 'tabla' as const, c: b.c, f: [r] }], 0.8, `${t.id}/${b.c[0]}/${n}`)) : [],
      );
      const resto = t.bloques.filter((b) => b.t !== 'tabla');
      return [...(resto.length ? [entrada(t.id, t.titulo, resto, 1)] : []), ...renglones];
    });
  });
}

/** ¿Se parecen salvo una letra de más, de menos o cambiada? */
function casiIgual(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}

export function buscarAyuda(indice: Entrada[], pregunta: string, tope = 8): Entrada[] {
  const buscadas = [...new Set(palabras(pregunta))];
  if (buscadas.length === 0) return [];
  const calza = (q: string, p: string) => p === q || (q.length >= 3 && p.startsWith(q));
  const cuantas = (q: string) => indice.reduce((n, e) => n + (e.t.some((p) => calza(q, p)) || e.f.some((p) => calza(q, p)) || [...e.c].some((p) => calza(q, p)) ? 1 : 0), 0);
  const usadas = buscadas.map((q) => {
    const n = cuantas(q);
    if (n > 0 || q.length < 3) return { q, n };
    // A medio escribir ("clav") o mal escrita ("provedor"): se toma la palabra que más se parece.
    const comun = [...REPRESENTA].find(([p]) => p.startsWith(q)) ?? (q.length >= 5 ? [...REPRESENTA].find(([p]) => casiIgual(p, q)) : undefined);
    if (comun) return { q: comun[1], n: cuantas(comun[1]) };
    if (q.length < 5) return { q, n };
    const otra = indice.flatMap((e) => [...e.t, ...e.c]).find((p) => casiIgual(p, q));
    return otra ? { q: otra, n: cuantas(otra) } : { q, n };
  });
  const minimo = Math.ceil(usadas.length * 0.6);
  const vistas = new Set<string>();
  return indice
    .map((e) => {
      let puntos = 0;
      let halladas = 0;
      let enTitulo = 0;
      for (const { q, n } of usadas) {
        const valor = Math.log(1 + indice.length / Math.max(1, n));
        const titulo = e.t.some((p) => calza(q, p));
        const v = titulo ? 6 : e.f.some((p) => calza(q, p)) ? 3 : [...e.c].some((p) => calza(q, p)) ? 1 : 0;
        if (v) halladas++;
        if (titulo) enTitulo++;
        puntos += v * valor;
      }
      // Un título corto que dice justo lo preguntado gana sobre uno largo que lo nombra al pasar.
      const justo = e.t.length ? enTitulo / e.t.length : 0;
      return { e, halladas, puntos: puntos * e.peso * (1 + 0.5 * justo) * (halladas / usadas.length) ** 2 };
    })
    .filter((x) => x.halladas >= minimo)
    .sort((a, b) => b.puntos - a.puntos)
    .filter(({ e }) => {
      // El mismo mensaje en varias pantallas se muestra una vez.
      const k = `${e.titulo}|${plano(e.bloques[0]!).slice(0, 80)}`;
      return !vistas.has(k) && vistas.add(k);
    })
    .slice(0, tope)
    .map((x) => x.e);
}
