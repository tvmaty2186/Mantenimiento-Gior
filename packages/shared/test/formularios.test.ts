import { describe, expect, it } from 'vitest';
import {
  TIPOS_CAMPO,
  abrirBorrador,
  cambiarTipoCampo,
  completarBorrador,
  todosLosCampos,
  type TipoCampo,
  configInicial,
  describirValor,
  definicionInicial,
  duplicarCampo,
  evaluarCondiciones,
  nuevoCampo,
  validarDefinicion,
  validarRespuesta,
  type Campo,
  type DefinicionFormulario,
} from '../src/formularios';

/** Formulario de ejemplo: control de cámara frigorífica. */
function ejemplo(): DefinicionFormulario {
  return {
    version_esquema: 1,
    secciones: [
      {
        id: 's_1',
        titulo: 'Estado general',
        campos: [
          { id: 'c_funciona', tipo: 'si_no', etiqueta: '¿El equipo funciona?', obligatorio: true, config: {} },
          {
            id: 'c_foto',
            tipo: 'imagen',
            etiqueta: 'Foto de la falla',
            obligatorio: false,
            config: { max: 3, origen: ['camara', 'galeria'] },
            condicion: { campo: 'c_funciona', operador: 'igual', valor: false, accion: 'mostrar' },
          },
          {
            id: 'c_temp',
            tipo: 'medicion',
            etiqueta: 'Temperatura interior',
            obligatorio: true,
            config: { unidad: '°C', min_ok: 2, max_ok: 5, decimales: 1 },
          },
          {
            id: 'c_motivo',
            tipo: 'texto_largo',
            etiqueta: 'Motivo de la temperatura fuera de rango',
            obligatorio: false,
            config: { max_largo: 500 },
            condicion: { campo: 'c_temp', operador: 'fuera_de_rango', accion: 'obligar' },
          },
          {
            id: 'c_tipo',
            tipo: 'opcion_unica',
            etiqueta: 'Tipo de gas',
            obligatorio: false,
            config: { opciones: [{ id: 'o_r404', texto: 'R404A' }, { id: 'o_r134', texto: 'R134a' }] },
          },
          {
            id: 'c_check',
            tipo: 'checklist',
            etiqueta: 'Controles',
            obligatorio: true,
            config: { items: [{ id: 'o_burletes', texto: 'Burletes' }, { id: 'o_luz', texto: 'Luz interior' }], permitir_na: true },
          },
        ],
      },
    ],
  };
}

describe('definición del formulario', () => {
  it('acepta una definición correcta y completa valores por defecto', () => {
    const d = ejemplo();
    delete (d.secciones[0]!.campos[2]!.config as { decimales?: number }).decimales;
    const r = validarDefinicion(d);
    expect(r.ok).toBe(true);
    if (r.ok) expect((r.definicion.secciones[0]!.campos[2]!.config as { decimales: number }).decimales).toBe(1);
  });

  it('todos los tipos tienen configuración inicial válida', () => {
    const d = definicionInicial();
    d.secciones[0]!.campos = TIPOS_CAMPO.map((t) => nuevoCampo(t, `Campo ${t}`));
    expect(validarDefinicion(d)).toEqual({ ok: true, definicion: expect.anything() });
  });

  it('rechaza condiciones que miran preguntas posteriores (evita ciclos)', () => {
    const d = ejemplo();
    d.secciones[0]!.campos[0]!.condicion = { campo: 'c_temp', operador: 'tiene_valor', accion: 'mostrar' };
    const r = validarDefinicion(d);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problemas[0]).toMatchObject({ ref: 'c_funciona', mensaje: expect.stringMatching(/pregunta anterior/) });
  });

  it('rechaza condiciones con opciones que ya no existen', () => {
    const d = ejemplo();
    d.secciones[0]!.campos.push({
      id: 'c_x', tipo: 'texto_corto', etiqueta: 'Detalle', obligatorio: false, config: { max_largo: 100 },
      condicion: { campo: 'c_tipo', operador: 'igual', valor: 'o_borrada', accion: 'mostrar' },
    });
    const r = validarDefinicion(d);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problemas[0]?.mensaje).toMatch(/opción que ya no existe/);
  });

  it('detecta opciones repetidas, ids repetidos y rangos invertidos', () => {
    const d = ejemplo();
    const campos = d.secciones[0]!.campos;
    (campos[4]!.config as { opciones: { id: string; texto: string }[] }).opciones.push({ id: 'o_otro', texto: 'r404a' });
    (campos[2]!.config as { min_ok?: number }).min_ok = 10;
    campos.push({ ...campos[0]!, condicion: undefined });
    const r = validarDefinicion(d);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      const m = r.problemas.map((p) => p.mensaje).join('\n');
      expect(m).toMatch(/"R404A"|"r404a"/);
      expect(m).toMatch(/rango aceptable está invertido/);
      expect(m).toMatch(/repite un identificador/);
    }
  });

  it('explica en español los errores de esquema y señala el campo', () => {
    const d = ejemplo();
    d.secciones[0]!.campos[4]!.config = { opciones: [] };
    const r = validarDefinicion(d);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problemas[0]).toEqual({ ref: 'c_tipo', mensaje: 'Agregá al menos una opción.' });
  });

  it('rechaza un formulario sin secciones', () => {
    const r = validarDefinicion({ version_esquema: 1, secciones: [] });
    expect(r.ok).toBe(false);
  });
});

describe('condiciones', () => {
  it('muestra la foto solo si el equipo no funciona', () => {
    const d = ejemplo();
    expect(evaluarCondiciones(d, {}).get('c_foto')?.visible).toBe(false);
    expect(evaluarCondiciones(d, { c_funciona: true }).get('c_foto')?.visible).toBe(false);
    expect(evaluarCondiciones(d, { c_funciona: false }).get('c_foto')?.visible).toBe(true);
  });

  it('obliga el motivo solo si la temperatura está fuera de rango', () => {
    const d = ejemplo();
    expect(evaluarCondiciones(d, { c_temp: 4 }).get('c_motivo')).toEqual({ visible: true, obligatorio: false });
    expect(evaluarCondiciones(d, { c_temp: 8 }).get('c_motivo')).toEqual({ visible: true, obligatorio: true });
  });

  it('si la pregunta de la que depende está oculta, la condición no se cumple (en cadena)', () => {
    const d = ejemplo();
    d.secciones[0]!.campos.splice(2, 0, {
      id: 'c_detalle_foto', tipo: 'texto_corto', etiqueta: 'Detalle de la foto', obligatorio: false, config: { max_largo: 100 },
      condicion: { campo: 'c_foto', operador: 'tiene_valor', accion: 'mostrar' },
    });
    const valores = { c_funciona: true, c_foto: [{ adjunto_id: 'a1' }] };
    expect(evaluarCondiciones(d, valores).get('c_detalle_foto')?.visible).toBe(false);
  });
});

describe('respuestas', () => {
  const completa = {
    c_funciona: true,
    c_temp: 3.5,
    c_check: { o_burletes: 'ok', o_luz: 'na' },
  } as const;

  it('una respuesta completa es válida y conforme', () => {
    const r = validarRespuesta(ejemplo(), { ...completa }, 'enviar');
    expect(r).toMatchObject({ ok: true, noConforme: false, errores: {} });
  });

  it('al enviar exige los obligatorios visibles; como borrador no', () => {
    expect(validarRespuesta(ejemplo(), {}, 'borrador').ok).toBe(true);
    const r = validarRespuesta(ejemplo(), {}, 'enviar');
    expect(Object.keys(r.errores).sort()).toEqual(['c_check', 'c_funciona', 'c_temp']);
  });

  it('una medición fuera de rango marca la respuesta como no conforme y obliga el motivo', () => {
    const r = validarRespuesta(ejemplo(), { ...completa, c_temp: 9 }, 'enviar');
    expect(r.ok).toBe(false);
    expect(r.errores).toEqual({ c_motivo: 'Este dato es obligatorio.' });
    expect(r.noConforme).toBe(true);
    const r2 = validarRespuesta(ejemplo(), { ...completa, c_temp: 9, c_motivo: 'Puerta abierta' }, 'enviar');
    expect(r2).toMatchObject({ ok: true, noConforme: true, camposNoConformes: ['c_temp'] });
  });

  it('un ítem del checklist con falla es no conforme; el checklist obligatorio debe estar completo', () => {
    expect(validarRespuesta(ejemplo(), { ...completa, c_check: { o_burletes: 'no_ok', o_luz: 'ok' } }, 'enviar').noConforme).toBe(true);
    const r = validarRespuesta(ejemplo(), { ...completa, c_check: { o_burletes: 'ok' } }, 'enviar');
    expect(r.errores.c_check).toMatch(/todos los ítems/);
  });

  it('descarta valores de campos ocultos y de campos desconocidos', () => {
    const r = validarRespuesta(ejemplo(), { ...completa, c_foto: [{ adjunto_id: 'a1' }], hackeo: 'x' }, 'enviar');
    expect(r.ok).toBe(true);
    expect(r.valores).not.toHaveProperty('c_foto');
    expect(r.valores).not.toHaveProperty('hackeo');
  });

  it('valida el tipo de cada valor', () => {
    const r = validarRespuesta(ejemplo(), { ...completa, c_temp: 3.55, c_tipo: 'o_inexistente', c_funciona: 'si' as never }, 'enviar');
    expect(r.errores).toMatchObject({
      c_funciona: 'Elegí Sí o No.',
      c_temp: 'Usá hasta 1 decimales.',
      c_tipo: 'Elegí una de las opciones.',
    });
  });
});

describe('ayudas del constructor', () => {
  it('duplicar un campo genera ids nuevos también en las opciones y quita la condición', () => {
    const original = ejemplo().secciones[0]!.campos[4]!;
    original.condicion = { campo: 'c_funciona', operador: 'tiene_valor', accion: 'mostrar' };
    const copia = duplicarCampo(original);
    expect(copia.id).not.toBe(original.id);
    expect(copia.etiqueta).toBe('Tipo de gas (copia)');
    expect(copia.condicion).toBeUndefined();
    const ids = (c: typeof copia) => (c.config as { opciones: { id: string }[] }).opciones.map((o) => o.id);
    expect(ids(copia).some((i) => ids(original).includes(i))).toBe(false);
  });

  it('config inicial de opciones trae dos opciones', () => {
    expect((configInicial('lista') as { opciones: unknown[] }).opciones).toHaveLength(2);
  });
});

describe('describirValor', () => {
  const campo = (c: object) => c as Campo;
  it('muestra sí/no, mediciones con unidad y opciones por su texto', () => {
    expect(describirValor(campo({ id: 'a', tipo: 'si_no', etiqueta: 'x', obligatorio: false, config: {} }), false)).toEqual(['No']);
    expect(
      describirValor(campo({ id: 'b', tipo: 'medicion', etiqueta: 'x', obligatorio: false, config: { unidad: '°C', decimales: 1 } }), 6.5),
    ).toEqual(['6,5 °C']);
    expect(
      describirValor(
        campo({ id: 'c', tipo: 'opcion_unica', etiqueta: 'x', obligatorio: false, config: { opciones: [{ id: 'o1', texto: 'Ajuste' }] } }),
        'o1',
      ),
    ).toEqual(['Ajuste']);
  });
  it('lista cada ítem del checklist con su estado y nada si está vacío', () => {
    const c = campo({
      id: 'd', tipo: 'checklist', etiqueta: 'x', obligatorio: false,
      config: { permitir_na: true, items: [{ id: 'i1', texto: 'Burletes' }, { id: 'i2', texto: 'Condensador' }] },
    });
    expect(describirValor(c, { i1: 'no_ok', i2: 'na' })).toEqual(['Burletes: Mal', 'Condensador: No aplica']);
    expect(describirValor(c, {})).toEqual([]);
  });
});

describe('tareas para tildar (ADR 170)', () => {
  const def = (obligatorio: boolean): DefinicionFormulario => ({
    version_esquema: 1,
    secciones: [{ id: 's_1', titulo: 'Limpieza', campos: [{
      id: 'c_t', tipo: 'tareas_hechas', etiqueta: 'Tareas', obligatorio,
      config: { items: [{ id: 'o_1', texto: 'Purgar' }, { id: 'o_2', texto: 'Limpiar' }] },
    }] }],
  });
  it('obligatoria: no se envía hasta tildar todas, pero el borrador se guarda', () => {
    expect(validarRespuesta(def(true), {}, 'enviar').errores).toEqual({ c_t: 'Este dato es obligatorio.' });
    expect(validarRespuesta(def(true), { c_t: ['o_2'] }, 'enviar').errores).toEqual({ c_t: 'Faltan tareas por tildar.' });
    expect(validarRespuesta(def(true), { c_t: ['o_2'] }, 'borrador').ok).toBe(true);
    expect(validarRespuesta(def(true), { c_t: ['o_2', 'o_1'] }, 'enviar').ok).toBe(true);
  });
  it('opcional: se envía con pendientes y se lee cuál faltó, en orden', () => {
    const r = validarRespuesta(def(false), { c_t: ['o_2'] }, 'enviar');
    expect(r.ok).toBe(true);
    expect(r.noConforme).toBe(false);
    expect(describirValor(def(false).secciones[0]!.campos[0]!, r.valores.c_t)).toEqual(['1. Purgar: Sin hacer', '2. Limpiar: Hecha']);
  });
  it('rechaza tareas desconocidas o repetidas, en la respuesta y en la definición', () => {
    expect(validarRespuesta(def(false), { c_t: ['otra'] }, 'borrador').ok).toBe(false);
    expect(validarRespuesta(def(false), { c_t: ['o_1', 'o_1'] }, 'borrador').ok).toBe(false);
    const d = def(false);
    (d.secciones[0]!.campos[0]!.config as { items: { texto: string }[] }).items[1]!.texto = 'purgar';
    expect(validarDefinicion(d).ok).toBe(false);
  });
  it('al duplicar, las tareas llevan identificadores nuevos', () => {
    const c = def(false).secciones[0]!.campos[0]!;
    const copia = duplicarCampo(c);
    expect((copia.config as { items: { id: string }[] }).items[0]!.id).not.toBe('o_1');
  });
});

describe('recorridas: tareas y equipos del local (ADR 114)', () => {
  const def = (): DefinicionFormulario => ({
    version_esquema: 1,
    secciones: [
      {
        id: 's_1',
        titulo: 'Recorrida',
        campos: [
          { id: 'c_tareas', tipo: 'tareas', etiqueta: 'Trabajos a programar', obligatorio: false, config: { max: 2 } },
          {
            id: 'c_eq', tipo: 'equipos_local', etiqueta: 'Equipos fuera de servicio', obligatorio: false,
            config: { crear_tickets: true, marcar_fuera_de_servicio: true },
          },
        ],
      },
    ],
  });
  const uuid = '3f1c2a4e-1b2c-4d3e-8f90-1234567890ab';

  it('la definición con los tipos nuevos es válida', () => {
    expect(validarDefinicion(def()).ok).toBe(true);
    expect(validarDefinicion({ ...def(), secciones: [{ ...def().secciones[0]!, campos: [{ ...def().secciones[0]!.campos[0]!, config: { max: 0 } }] }] }).ok).toBe(false);
  });

  it('acepta tareas y equipos bien cargados', () => {
    const r = validarRespuesta(
      def(),
      {
        c_tareas: [{ id: 't_1', descripcion: 'Pintar la pared del salón', especialidad_id: null, urgencia: 'media' }],
        c_eq: [{ equipo_id: uuid, nombre: 'Freidora', detalle: 'No calienta' }],
      },
      'enviar',
    );
    expect(r.ok).toBe(true);
  });

  it('rechaza más tareas que el máximo, tareas vacías, urgencias inventadas y equipos repetidos', () => {
    const t = (id: string, descripcion = 'Arreglar silla', urgencia = 'baja') => ({ id, descripcion, especialidad_id: null, urgencia });
    expect(validarRespuesta(def(), { c_tareas: [t('t_1'), t('t_2'), t('t_3')] } as never, 'enviar').ok).toBe(false);
    expect(validarRespuesta(def(), { c_tareas: [t('t_1', '  ')] } as never, 'enviar').ok).toBe(false);
    expect(validarRespuesta(def(), { c_tareas: [t('t_1', 'Algo', 'ya')] } as never, 'enviar').ok).toBe(false);
    const e = { equipo_id: uuid, nombre: 'Horno' };
    expect(validarRespuesta(def(), { c_eq: [e, e] } as never, 'enviar').ok).toBe(false);
  });

  it('describe tareas con su urgencia y equipos con lo que les pasa', () => {
    const [ct, ce] = def().secciones[0]!.campos as [Campo, Campo];
    expect(describirValor(ct, [{ id: 't_1', descripcion: 'Pintar', especialidad_id: null, urgencia: 'alta' }])[0]).toContain('Pintar');
    expect(describirValor(ce, [{ equipo_id: uuid, nombre: 'Horno', detalle: 'No prende' }])).toEqual(['Horno: No prende']);
  });
});

describe('mensajes de zod en español (ADR 120)', () => {
  const conCampo = (campo: Record<string, unknown>) => ({
    version_esquema: 1,
    secciones: [{ id: 's1', titulo: 'A', campos: [{ id: 'c1', tipo: 'texto_corto', etiqueta: 'P', config: {}, ...campo }] }],
  });
  it('nunca muestra el texto en inglés que zod pone por defecto', () => {
    const casos = [conCampo({ etiqueta: 'x'.repeat(999) }), conCampo({ tipo: 'nada' }), conCampo({ config: { max_largo: 'a' } })];
    for (const c of casos) {
      const r = validarDefinicion(c);
      expect(r.ok).toBe(false);
      if (!r.ok) for (const p of r.problemas) expect(p.mensaje).not.toMatch(/^(Invalid|Too |Expected|Required|Unrecognized)/);
    }
  });
  it('deja los mensajes propios del esquema', () => {
    const r = validarDefinicion(conCampo({ etiqueta: '' }));
    expect(r.ok ? [] : r.problemas.map((p) => p.mensaje)).toContain('Hay un campo sin pregunta.');
  });
});

describe('editor de formularios (ADR 175)', () => {
  const pregunta = (tipo: TipoCampo, etiqueta: string) => nuevoCampo(tipo, etiqueta);
  const con = (...campos: Campo[]): DefinicionFormulario => ({ version_esquema: 1, secciones: [{ id: 's_1', titulo: 'Uno', campos }] });

  it('cambiar el tipo conserva el texto, Obligatoria y las opciones', () => {
    const c = { ...pregunta('opcion_unica', '¿Cómo está?'), obligatorio: true, ayuda: 'Mirá bien' } as Campo;
    const r = todosLosCampos(cambiarTipoCampo(con(c), c.id, 'checklist'))[0]!;
    expect(r).toMatchObject({ id: c.id, tipo: 'checklist', etiqueta: '¿Cómo está?', obligatorio: true, ayuda: 'Mirá bien' });
    expect(r.tipo === 'checklist' && r.config.items).toEqual(c.tipo === 'opcion_unica' && c.config.opciones);
  });

  it('las opciones vuelven aunque haya pasado por un tipo sin opciones', () => {
    const c = pregunta('lista', 'Color');
    const opciones = [{ id: 'o_a', texto: 'Rojo' }];
    const texto = cambiarTipoCampo(con(c), c.id, 'texto_corto');
    const r = todosLosCampos(cambiarTipoCampo(texto, c.id, 'opcion_multiple', opciones))[0]!;
    expect(r.tipo === 'opcion_multiple' && r.config.opciones).toEqual(opciones);
  });

  it('todos los cambios de tipo dan un formulario válido', () => {
    for (const a of TIPOS_CAMPO) {
      for (const b of TIPOS_CAMPO) {
        const c = pregunta(a, 'X');
        expect(validarDefinicion(cambiarTipoCampo(con(c), c.id, b)).ok, `${a} a ${b}`).toBe(true);
      }
    }
  });

  it('quita solo las condiciones que dejan de tener sentido', () => {
    const c = pregunta('si_no', '¿Anda?');
    const porNo = { ...pregunta('texto_largo', 'Falla'), condicion: { campo: c.id, operador: 'igual', valor: false, accion: 'mostrar' } } as Campo;
    const siempre = { ...pregunta('imagen', 'Foto'), condicion: { campo: c.id, operador: 'tiene_valor', accion: 'mostrar' } } as Campo;
    const [, x, y] = todosLosCampos(cambiarTipoCampo(con(c, porNo, siempre), c.id, 'numero'));
    expect(x!.condicion).toBeUndefined();
    expect(y!.condicion).toBeDefined();
  });

  it('un borrador a medio escribir se puede guardar, y al abrirlo sigue marcando lo que falta', () => {
    const c = pregunta('opcion_unica', ' ');
    if (c.tipo === 'opcion_unica') c.config.opciones = [{ id: 'o_a', texto: 'Opción 2' }, { id: 'o_b', texto: '' }];
    const d = { ...con(c), secciones: [{ id: 's_1', titulo: '', campos: [c] }] };
    expect(validarDefinicion(d).ok).toBe(false);
    const guardado = validarDefinicion(completarBorrador(d));
    expect(guardado.ok).toBe(true);
    if (!guardado.ok) return;
    const abierto = abrirBorrador(guardado.definicion);
    expect(abierto.secciones[0]!.titulo).toBe('');
    expect(todosLosCampos(abierto)[0]!.etiqueta).toBe('');
    expect(validarDefinicion(abierto).ok).toBe(false);
    const listo = todosLosCampos(guardado.definicion)[0]!;
    expect(listo.tipo === 'opcion_unica' && listo.config.opciones.map((o) => o.texto)).toEqual(['Opción 2', 'Opción 3']);
  });
});
