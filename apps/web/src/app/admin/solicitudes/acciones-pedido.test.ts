import { describe, expect, it } from 'vitest';
import { accionesDePedido, type PermisosPedido } from './acciones-pedido';

const nadie: PermisosPedido = { yo: 'yo', panol: false, compras: false, aprueba: false, herramientas: false };
const base = { clase: 'pedido' as const, estado: 'en_panol' as const, categoria: 'epp', paraId: 'tec', solicitanteId: 'tec', puedoAprobar: false, falta: true, pendientes: [] };

describe('accionesDePedido', () => {
  it('quien entrega resuelve sin que nadie autorice', () => {
    const a = accionesDePedido(base, { ...nadie, panol: true });
    expect(a).toMatchObject({ entregar: true, aCompras: true, rechazar: true, cancelar: true, aprobar: false, elegirHerramienta: false });
  });
  it('desde compras también se entrega; compras sola avisa que llegó', () => {
    expect(accionesDePedido({ ...base, estado: 'en_compras' }, { ...nadie, panol: true })).toMatchObject({ entregar: true, llego: false, aCompras: false });
    expect(accionesDePedido({ ...base, estado: 'en_compras' }, { ...nadie, compras: true })).toMatchObject({ entregar: false, llego: true, rechazar: true });
  });
  it('el técnico solo cancela lo suyo, mientras no esté en camino', () => {
    expect(accionesDePedido(base, { ...nadie, yo: 'tec' })).toMatchObject({ cancelar: true, rechazar: false, entregar: false });
    expect(accionesDePedido({ ...base, estado: 'para_retirar' }, { ...nadie, yo: 'tec' }).cancelar).toBe(false);
    expect(accionesDePedido(base, nadie).cancelar).toBe(false);
  });
  it('lo que falta firmar se deshace; lo cerrado no se toca', () => {
    expect(accionesDePedido({ ...base, clase: 'entrega', estado: 'para_retirar', falta: false, pendientes: [1] }, { ...nadie, panol: true })).toMatchObject({ deshacer: true, entregar: false, cancelar: false });
    expect(Object.values(accionesDePedido({ ...base, estado: 'entregada', falta: false }, { yo: 'tec', panol: true, compras: true, aprueba: true, herramientas: true })).some(Boolean)).toBe(false);
  });
  it('una herramienta con código se elige', () => {
    expect(accionesDePedido({ ...base, categoria: 'herramienta' }, { ...nadie, panol: true, herramientas: true }).elegirHerramienta).toBe(true);
  });
});
