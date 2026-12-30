'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { AlertCircle } from 'lucide-react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { OrdenResumen } from '@/lib/datos/tipos';
import { ATENCION, ESTADO_ORDEN, PRIORIDAD_ORDEN, codigoOrden } from '@/componentes/estados';
import { fechaHora, fechaProgramada } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';

const ABIERTAS = new Set(['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta']);
const vencida = (o: OrdenResumen) => ABIERTAS.has(o.estado) && !!o.venceEn && Date.parse(o.venceEn) < Date.now();

const quienVa = (o: OrdenResumen) =>
  [...o.tecnicos, ...(o.proveedor ? [textos.proveedores.enLista.replace('{nombre}', o.proveedor)] : [])].join(', ');

export function TablaOrdenes({
  ordenes,
  preferencias,
  clavePreferencias,
  mostrarLocal = true,
}: {
  ordenes: OrdenResumen[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
  mostrarLocal?: boolean;
}) {
  const columnas = useMemo<Columna<OrdenResumen>[]>(() => {
    const lista: Array<Columna<OrdenResumen> | false> = [
      {
        id: 'numero',
        titulo: textos.etiquetas.numero,
        fija: true,
        valor: (o) => codigoOrden(o.numero),
        celda: (o) => (
          <Link href={`/admin/ordenes/${o.id}`} className="font-semibold text-marca underline underline-offset-4">
            {codigoOrden(o.numero)}
          </Link>
        ),
        anchoMin: 120,
      },
      { id: 'titulo', anchoMax: 240, titulo: textos.etiquetas.titulo, valor: (o) => o.titulo },
      mostrarLocal && { id: 'local', titulo: textos.etiquetas.local, valor: (o) => o.localNombre, anchoMax: 220 },
      {
        id: 'prioridad',
        titulo: textos.etiquetas.prioridad,
        tipo: 'estado',
        valor: (o) => PRIORIDAD_ORDEN[o.prioridad].texto,
        celda: (o) => <Insignia tono={PRIORIDAD_ORDEN[o.prioridad].tono}>{PRIORIDAD_ORDEN[o.prioridad].texto}</Insignia>,
        anchoContenido: 110,
      },
      {
        id: 'atencion',
        secundaria: true,
        titulo: textos.etiquetas.atencion,
        tipo: 'estado',
        valor: (o) => ATENCION[o.atencion].texto,
        celda: (o) => <Insignia tono={ATENCION[o.atencion].tono}>{ATENCION[o.atencion].texto}</Insignia>,
        anchoContenido: 110,
      },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (o) => ESTADO_ORDEN[o.estado].texto,
        celda: (o) => <Insignia tono={ESTADO_ORDEN[o.estado].tono}>{ESTADO_ORDEN[o.estado].texto}</Insignia>,
        anchoContenido: 120,
      },
      {
        id: 'tecnicos',
        titulo: textos.etiquetas.tecnicos,
        // Quién va: técnicos y proveedor (ADR 164); si no tiene a nadie, se ve que hay que asignarla (ADR 165).
        valor: (o) => quienVa(o) || (o.estado === 'nueva' ? textos.etiquetas.sinAsignar : ''),
        celda: (o) => quienVa(o) || (o.estado === 'nueva' ? <Insignia tono="alerta">{textos.etiquetas.sinAsignar}</Insignia> : '—'),
        anchoMax: 200,
      },
      { id: 'programada', secundaria: true, titulo: textos.etiquetas.programadaPara, valor: (o) => fechaProgramada(o.programadaPara) },
      {
        id: 'vence',
        titulo: textos.etiquetas.venceEn,
        valor: (o) => fechaHora(o.venceEn),
        // Vencida y sin terminar: en rojo y con el dibujo, como en el Tablero (ADR 182).
        celda: (o) =>
          vencida(o) ? (
            <span className="inline-flex items-center gap-1 font-semibold text-peligro" title={textos.estados.vencida}>
              <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
              <span className="sr-only">{`${textos.estados.vencida}:`}</span>
              <span className="numeros">{fechaHora(o.venceEn)}</span>
            </span>
          ) : (
            <span className="numeros">{fechaHora(o.venceEn)}</span>
          ),
      },
      { id: 'area', secundaria: true, titulo: textos.etiquetas.area, valor: (o) => o.areaNombre },
    ];
    return lista.filter((c): c is Columna<OrdenResumen> => c !== false);
  }, [mostrarLocal]);
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.ordenes}
      columnas={columnas}
      filas={ordenes}
      idFila={(o) => o.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
