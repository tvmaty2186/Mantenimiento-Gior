import { describe, expect, it } from 'vitest';
import type { Valores } from '@gior/shared';
import { MAXIMO_FALLAS, agregarACola, conFalla, estadoConCola, operacionDePedido, pedidosEnColaDeOt, pendientes, problemasEnCola, rechazadas, reintentada, pendientesDeOrden, reemplazarAdjuntosLocales, respuestaConCola, type ItemCola, type PedidoGuardado } from './cola';

const pos = { lat: -34.6, lng: -58.4, precisionM: 8, simulada: false };
const accion = (id: string, estado: 'en_curso' | 'pausada' | 'finalizada', extra: Partial<ItemCola> = {}): ItemCola =>
  ({
    id,
    tipo: 'estado',
    otId: 'ot1',
    codigo: 'OT-000001',
    estado,
    estadoAnterior: 'asignada',
    posicion: pos,
    hora: '2026-12-06T10:00:00Z',
    ...extra,
  }) as ItemCola;
const respuesta = (id: string, enviar: boolean, valores: Valores = {}): ItemCola => ({
  id,
  tipo: 'respuesta',
  otId: 'ot1',
  otFormularioId: 'f1',
  nombre: 'Check',
  valores,
  noConforme: false,
  camposNoConformes: [],
  enviar,
  hora: '2026-12-06T10:05:00Z',
});

describe('problema reportado sin señal (ADR 202)', () => {
  const problema = { id: 'p1', tipo: 'problema', operacion: 'op', localId: 'l', localNombre: 'Abasto', equipoId: null, otId: 'ot1', titulo: 'Pierde gas',
    descripcion: 'Pierde gas', urgencia: 'alta', haceFalta: 'proveedor', fotos: [], hora: '2026-12-31T10:00:00Z' } as ItemCola;
  it('se ve en el informe mientras espera y no traba la OT', () => {
    expect(problemasEnCola([problema, accion('a', 'en_curso')])).toHaveLength(1);
    expect(problemasEnCola([{ ...problema, rechazo: 'No' }])).toHaveLength(0);
    expect(pendientesDeOrden('ot1', [problema])).toBe(0);
  });
  it('al reintentar conserva su número: la base no lo crea dos veces', () => {
    expect(reintentada([{ ...problema, rechazo: 'No' }], 'p1', 'nuevo')[0]).toMatchObject({ id: 'nuevo', operacion: 'op' });
  });
});

describe('cola sin señal', () => {
  it('el estado que se ve suma lo pendiente, no lo rechazado', () => {
    const cola = [accion('a', 'en_curso'), accion('b', 'pausada', { rechazo: 'No se puede' })];
    expect(estadoConCola('ot1', 'asignada', cola)).toBe('en_curso');
    expect(estadoConCola('otra', 'asignada', cola)).toBe('asignada');
    expect(pendientesDeOrden('ot1', cola)).toBe(1);
  });

  it('un borrador nuevo reemplaza al anterior en su lugar; al enviar, el borrador viejo se saca', () => {
    let cola = agregarACola([], respuesta('r1', false, { p: 'a' }));
    cola = agregarACola(cola, accion('a', 'en_curso'));
    cola = agregarACola(cola, respuesta('r2', false, { p: 'b' }));
    expect(cola.map((i) => i.id)).toEqual(['r2', 'a']);
    cola = agregarACola(cola, respuesta('r3', true, { p: 'c' }));
    expect(cola.map((i) => i.id)).toEqual(['a', 'r3']);
    expect(respuestaConCola('f1', null, cola)).toEqual({ estado: 'enviada', valores: { p: 'c' }, version: 0 });
  });

  it('sube solo los adjuntos locales y deja los demás', async () => {
    const valores: Valores = {
      fotos: [{ adjunto_id: 'ya-subida' }, { adjunto_id: 'local:1', nombre: 'f.jpg', uri_local: 'file:///f.jpg' } as never],
      firma: { adjunto_id: 'local:2', nombre: 'firma.png', uri_local: 'file:///firma.png' } as never,
      texto: 'hola',
    };
    const subidas: string[] = [];
    const r = await reemplazarAdjuntosLocales(valores, async (a) => {
      subidas.push(a.uri_local);
      return { adjunto_id: `nuevo-${subidas.length}`, nombre: a.nombre };
    });
    expect(subidas).toEqual(['file:///f.jpg', 'file:///firma.png']);
    expect(r).toEqual({
      fotos: [{ adjunto_id: 'ya-subida' }, { adjunto_id: 'nuevo-1', nombre: 'f.jpg' }],
      firma: { adjunto_id: 'nuevo-2', nombre: 'firma.png' },
      texto: 'hola',
    });
  });
});

describe('volver a mandar lo que no se pudo enviar (ADR 177)', () => {
  it('una falla del servidor no rechaza ni cambia el orden; recién a las muchas queda a la vista', () => {
    let cola = [accion('a', 'en_curso'), accion('b', 'finalizada')];
    for (let n = 1; n < MAXIMO_FALLAS; n++) cola = conFalla(cola, 'a', 'No respondió');
    expect(pendientes(cola).map((i) => i.id)).toEqual(['a', 'b']);
    cola = conFalla(cola, 'a', 'No respondió');
    expect(rechazadas(cola).map((i) => [i.id, i.rechazo])).toEqual([['a', 'No respondió']]);
  });

  it('se reintenta en su lugar, con un id nuevo y con lo mismo que se había hecho', () => {
    const cola = [accion('a', 'en_curso', { rechazo: 'No se puede', fallas: 3 }), accion('b', 'finalizada')];
    const nueva = reintentada(cola, 'a', 'z');
    expect(nueva).toEqual([accion('z', 'en_curso'), accion('b', 'finalizada')]);
  });

  it('un pedido de materiales conserva su número al reintentarlo: la base no lo carga dos veces', () => {
    const pedido: PedidoGuardado = {
      tipo: 'pedido', id: 'p', hora: '2026-12-31T12:00:00Z', operacion: 'op', categoria: 'insumo', otId: null, tareaId: null,
      urgente: false, motivo: null, items: [], fotos: [], rechazo: 'No respondió',
    };
    const [otra] = reintentada([pedido], 'p', 'z') as PedidoGuardado[];
    expect([otra!.id, operacionDePedido(otra!), otra!.rechazo]).toEqual(['z', 'op', undefined]);
    // Guardado por una versión anterior de la app: vale el número que tenía en la cola.
    const { operacion: _o, ...viejo } = pedido;
    expect(operacionDePedido(reintentada([viejo], 'p', 'z')[0] as PedidoGuardado)).toBe('p');
  });

  it('guardar de nuevo un formulario saca lo rechazado de ese formulario, no lo demás', () => {
    const cola = [{ ...respuesta('r1', true, { p: 'viejo' }), rechazo: 'No' }, accion('a', 'en_curso', { rechazo: 'No' })];
    expect(agregarACola(cola, respuesta('r2', true, { p: 'nuevo' })).map((i) => i.id)).toEqual(['a', 'r2']);
  });

  it('en la OT se ven los pedidos sin enviar de esa OT, no los de otra ni los rechazados (ADR 200)', () => {
    const pedido = (id: string, otId: string | null, rechazo?: string): PedidoGuardado => ({
      tipo: 'pedido', id, hora: '2026-12-31T12:00:00Z', categoria: 'insumo', otId, tareaId: null, urgente: false, motivo: null,
      items: [], renglones: ['2 u · Cinta'], fotos: [], ...(rechazo ? { rechazo } : {}),
    });
    const cola: ItemCola[] = [pedido('a', 'ot-1'), pedido('b', 'ot-2'), pedido('c', null), pedido('d', 'ot-1', 'No')];
    expect(pedidosEnColaDeOt('ot-1', cola).map((p) => p.id)).toEqual(['a']);
  });
});
