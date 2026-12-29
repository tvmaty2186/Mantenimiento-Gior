'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { Pedido } from '@/lib/datos/tipos';
import { ESTADO_SOLICITUD, cantidadConUnidad, codigoEntrega, codigoSolicitud } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';

const codigo = (p: Pedido) => (p.clase === 'pedido' ? codigoSolicitud(p.numero) : codigoEntrega(p.numero));
const enlace = (p: Pedido) => `/admin/${p.clase === 'pedido' ? 'solicitudes' : 'entregas'}/${encodeURIComponent(p.id)}`;

/** Lo entregado, rechazado o cancelado: para buscar, en tabla (ADR 169). */
export function TablaCerrados({ pedidos, preferencias, clavePreferencias }: {
  pedidos: Pedido[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<Pedido>[]>(
    () => [
      {
        id: 'numero',
        titulo: textos.etiquetas.numero,
        fija: true,
        valor: codigo,
        celda: (p) => (
          <Link href={enlace(p)} className="numeros font-semibold text-marca underline underline-offset-4">
            {codigo(p)}
          </Link>
        ),
        anchoContenido: 130,
      },
      { id: 'para', titulo: textos.etiquetas.paraQuien, valor: (p) => p.paraNombre },
      { id: 'que', titulo: textos.etiquetas.queSePide, valor: (p) => p.items.map((i) => `${cantidadConUnidad(i.cantidad, i.unidad)} ${i.descripcion}`).join(', '), anchoMin: 220, anchoMax: 420 },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (p) => ESTADO_SOLICITUD[p.estado].texto,
        celda: (p) => <Insignia tono={ESTADO_SOLICITUD[p.estado].tono}>{ESTADO_SOLICITUD[p.estado].texto}</Insignia>,
        anchoContenido: 150,
      },
      { id: 'tipo', secundaria: true, titulo: textos.etiquetas.tipo, tipo: 'estado', valor: (p) => p.tipoNombre ?? textos.pedidos.sinPedido },
      { id: 'local', secundaria: true, titulo: textos.etiquetas.local, valor: (p) => p.localNombre ?? '' },
      { id: 'fecha', titulo: textos.etiquetas.fecha, tipo: 'fecha', valor: (p) => p.creadoEn, celda: (p) => <span className="numeros">{fechaHora(p.creadoEn)}</span> },
    ],
    [],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return <TablaDatos etiqueta={textos.pedidos.cerrados} columnas={columnas} filas={pedidos} idFila={(p) => p.id} preferencias={preferencias} alCambiarPreferencias={guardar} />;
}
