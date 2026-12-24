'use client';

import { columnaAcciones } from '@/componentes/crear/AccionesFila';
import { usePuede } from '@/componentes/crear/PermisosCliente';
import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { Articulo } from '@/lib/datos/tipos';
import { NombreConFoto } from '@/componentes/foto/Miniatura';
import { CATEGORIA_ARTICULO, estadoStock } from '@/componentes/estados';
import { guardarPreferencia } from '../acciones';

type Fila = Articulo & { porDeposito: Record<string, number> };

const numero = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 });

/** Artículos con su estado frente al mínimo y una columna por depósito (doc 11: tabla estilo Excel). */
export function TablaStock({
  filas,
  depositos,
  preferencias,
  clavePreferencias,
  usaStock = true,
}: {
  filas: Fila[];
  depositos: Array<{ id: string; nombre: string }>;
  /** Sin control de stock: sin estado ni cantidades (ADR 083). */
  usaStock?: boolean;
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const puedeEditar = usePuede('articulos.administrar');
  const conFotos = filas.some((a) => a.fotoId);
  const columnas = useMemo<Columna<Fila>[]>(
    () => [
      { id: 'codigo', titulo: textos.etiquetas.codigo, fija: true, valor: (a) => a.codigo, anchoContenido: 110 },
      {
        id: 'nombre',
        titulo: textos.etiquetas.nombre,
        valor: (a) => a.nombre,
        celda: (a) => (
          <NombreConFoto fotoId={a.fotoId} conFotos={conFotos}>
            <Link href={`/admin/stock/articulos/${a.id}`} className="font-semibold text-marca underline underline-offset-4">
              {a.nombre}
            </Link>
          </NombreConFoto>
        ),
        anchoMin: conFotos ? 260 : 200,
      },
      ...(usaStock
        ? ([
          {
            id: 'estado',
            titulo: textos.etiquetas.estado,
            tipo: 'estado',
            valor: (a) => (a.activo ? estadoStock(a.stockTotal, a.stockMinimo).texto : textos.estados.inactivo),
            celda: (a) => {
              const e = a.activo ? estadoStock(a.stockTotal, a.stockMinimo) : { tono: 'neutro' as const, texto: textos.estados.inactivo };
              return <Insignia tono={e.tono}>{e.texto}</Insignia>;
            },
            anchoContenido: 140,
          },
          {
            id: 'total',
            titulo: textos.etiquetas.stockTotal,
            tipo: 'numero',
            valor: (a) => a.stockTotal,
            celda: (a) => <span className="numeros">{numero(a.stockTotal)}</span>,
          },
          {
            id: 'minimo',
            titulo: textos.etiquetas.stockMinimo,
            tipo: 'numero',
            valor: (a) => a.stockMinimo,
            celda: (a) => <span className="numeros">{numero(a.stockMinimo)}</span>,
          },
          ] as Columna<Fila>[])
        : []),
      { id: 'unidad', titulo: textos.etiquetas.unidad, valor: (a) => a.unidad, anchoContenido: 80 },
      { id: 'categoria', titulo: textos.etiquetas.categoria, valor: (a) => CATEGORIA_ARTICULO[a.categoria] },
      ...depositos.map(
        (d): Columna<Fila> => ({
          id: `dep-${d.id}`,
          titulo: d.nombre,
          tipo: 'numero',
          valor: (a) => a.porDeposito[d.id] ?? 0,
          celda: (a) => <span className="numeros">{numero(a.porDeposito[d.id] ?? 0)}</span>,
        }),
      ),
      { id: 'marca', titulo: textos.etiquetas.marca, valor: (a) => a.marca },
      ...(puedeEditar ? [columnaAcciones<Fila>('articulo', (a) => ({ id: a.id, nombre: a.nombre, editar: `/admin/stock/articulos/${a.id}`, activo: a.activo }))] : []),
    ],
    [depositos, usaStock, puedeEditar, conFotos],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.stock}
      columnas={columnas}
      filas={filas}
      idFila={(a) => a.id}
      inactiva={(a) => !a.activo}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
