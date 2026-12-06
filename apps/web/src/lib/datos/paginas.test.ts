import { describe, expect, it } from 'vitest';
import { PAGINA, todas } from './paginas';

const pedidoDe = (total: number) => {
  const llamadas: Array<[number, number]> = [];
  const pedir = async (desde: number, hasta: number) => {
    llamadas.push([desde, hasta]);
    const fin = Math.min(hasta + 1, total);
    return { data: Array.from({ length: Math.max(0, fin - desde) }, (_, i) => desde + i), error: null };
  };
  return { llamadas, pedir };
};

describe('todas (de a 1000 filas)', () => {
  it('trae más de 1000 filas pidiendo de a páginas', async () => {
    const { llamadas, pedir } = pedidoDe(2500);
    const filas = await todas(pedir);
    expect(filas).toHaveLength(2500);
    expect(filas[2499]).toBe(2499);
    expect(llamadas).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });

  it('con justo 1000 pide una página más y corta', async () => {
    const { llamadas, pedir } = pedidoDe(PAGINA);
    expect(await todas(pedir)).toHaveLength(PAGINA);
    expect(llamadas).toHaveLength(2);
  });

  it('respeta el tope', async () => {
    const { pedir } = pedidoDe(10_000);
    expect(await todas(pedir, 3000)).toHaveLength(3000);
  });

  it('si la base da error, lo pasa', async () => {
    await expect(todas(async () => ({ data: null, error: new Error('falla') }))).rejects.toThrow('falla');
  });
});
