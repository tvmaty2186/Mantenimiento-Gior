'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Check, HandHelping } from 'lucide-react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { PedidoParaEntregar } from '@/lib/datos/tipos';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { ESTADO_SOLICITUD, cantidadConUnidad, codigoSolicitud, fechaCorta } from '@/componentes/estados';
import { guardarPreferencia } from '../acciones';

type Renglon = PedidoParaEntregar['items'][number];
const falta = (i: Renglon) => Math.max(0, Math.round((i.cantidad - i.entregada - i.enCamino) * 100) / 100);
const lista = (items: Renglon[], cuanto: (i: Renglon) => number) =>
  items
    .filter((i) => cuanto(i) > 0)
    .map((i) => `${cantidadConUnidad(cuanto(i), i.unidad)} ${i.descripcion}${i.talle ? ` (${textos.etiquetas.talle} ${i.talle})` : ''}${i.observaciones ? ` (${i.observaciones})` : ''}`)
    .join(', ');

/** Solicitudes con algo por entregar (ADR 129): quién, qué falta y Entregar (lleva a la solicitud); lo ya dado al lado.
 * Las "Nueva" también aparecen, con Aprobar si quien mira puede (ADR 141). */
export function TablaPedidosEntregar({
  filas,
  preferencias,
  clavePreferencias,
}: {
  filas: PedidoParaEntregar[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  // Primero lo que importa: quién, qué falta y el botón. Las columnas que no tienen nada en ninguna fila no se muestran
  // (pedido del dueño del 21/12: "esta pantalla no está de fácil interpretación").
  const columnas = useMemo<Columna<PedidoParaEntregar>[]>(() => {
    const hay = (cuanto: (i: Renglon) => number) => filas.some((x) => x.items.some((i) => cuanto(i) > 0));
    const todas: Array<Columna<PedidoParaEntregar> | null> = [
      {
        id: 'numero',
        titulo: textos.etiquetas.numero,
        fija: true,
        valor: (x) => codigoSolicitud(x.numero),
        celda: (x) => (
          <Link href={`/admin/solicitudes/${x.id}`} className="numeros font-semibold text-marca underline underline-offset-4">
            {codigoSolicitud(x.numero)}
          </Link>
        ),
        anchoContenido: 130,
      },
      { id: 'para', titulo: textos.etiquetas.paraQuien, valor: (x) => x.paraNombre, anchoMin: 160 },
      { id: 'falta', titulo: textos.etiquetas.faltaEntregar, valor: (x) => lista(x.items, falta), anchoMin: 260, anchoMax: 420 },
      {
        id: 'entregar',
        titulo: textos.botones.entregar,
        // Con texto, para que también salga en las tarjetas del celular.
        valor: (x) =>
          x.estado === 'nueva'
            ? x.puedoAprobar
              ? textos.botones.aprobar
              : textos.etiquetas.esperaAprobacion
            : x.items.some((i) => falta(i) > 0)
              ? textos.botones.entregar
              : '',
        ordenable: false,
        filtrable: false,
        celda: (x) =>
          x.estado === 'nueva' ? (
            x.puedoAprobar ? (
              <BotonEnlace
                href={`/admin/solicitudes/${x.id}#acciones`}
                icono={<Check className="size-5" />}
                etiquetaAccesible={`${textos.botones.aprobar} ${codigoSolicitud(x.numero)}`}
              >
                {textos.botones.aprobar}
              </BotonEnlace>
            ) : (
              <span className="text-sm text-texto-2">{textos.etiquetas.esperaAprobacion}</span>
            )
          ) : x.items.some((i) => falta(i) > 0) ? (
            <BotonEnlace
              href={`/admin/solicitudes/${x.id}#preparar`}
              icono={<HandHelping className="size-5" />}
              etiquetaAccesible={`${textos.botones.entregar} ${codigoSolicitud(x.numero)}`}
            >
              {textos.botones.entregar}
            </BotonEnlace>
          ) : null,
        anchoContenido: 150,
      },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (x) => ESTADO_SOLICITUD[x.estado].texto,
        celda: (x) => <Insignia tono={ESTADO_SOLICITUD[x.estado].tono}>{ESTADO_SOLICITUD[x.estado].texto}</Insignia>,
        anchoContenido: 150,
      },
      hay((i) => i.entregada)
        ? { id: 'entregado', titulo: textos.etiquetas.yaEntregado, valor: (x) => lista(x.items, (i) => i.entregada), anchoMin: 180 }
        : null,
      hay((i) => i.enCamino)
        ? { id: 'camino', titulo: textos.etiquetas.enCamino, valor: (x) => lista(x.items, (i) => i.enCamino), anchoMin: 180 }
        : null,
      filas.some((x) => x.localNombre)
        ? { id: 'local', titulo: textos.etiquetas.local, valor: (x) => x.localNombre ?? '', anchoMin: 140 }
        : null,
      { id: 'creada', titulo: textos.etiquetas.creada, valor: (x) => fechaCorta(x.creadoEn) },
    ];
    return todas.filter((c): c is Columna<PedidoParaEntregar> => c !== null);
  }, [filas]);
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.pedidosParaEntregar}
      columnas={columnas}
      filas={filas}
      idFila={(x) => x.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
