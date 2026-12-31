'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { TicketResumen } from '@/lib/datos/tipos';
import { ESTADO_TICKET, PRIORIDAD_ORDEN, TIPO_TICKET, codigoTicket } from '@/componentes/estados';
import { EtiquetaTipo } from '@/componentes/tickets/TipoTicket';
import { fechaHora } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';

export function TablaTickets({
  tickets,
  preferencias,
  clavePreferencias,
}: {
  tickets: TicketResumen[];
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<TicketResumen>[]>(
    () => [
      {
        id: 'numero',
        titulo: textos.etiquetas.numero,
        fija: true,
        valor: (t) => codigoTicket(t.numero),
        celda: (t) => (
          <Link href={`/admin/tickets/${t.id}`} className="font-semibold text-marca underline underline-offset-4">
            {codigoTicket(t.numero)}
          </Link>
        ),
        anchoMin: 120,
      },
      { id: 'titulo', titulo: textos.etiquetas.quePasa, valor: (t) => t.titulo },
      {
        id: 'tipo',
        titulo: textos.problemas.tipo,
        tipo: 'estado',
        valor: (t) => TIPO_TICKET[t.tipo],
        celda: (t) => <EtiquetaTipo tipo={t.tipo} />,
        anchoContenido: 100,
      },
      { id: 'local', titulo: textos.etiquetas.local, valor: (t) => t.localNombre },
      { id: 'especialidad', secundaria: true, titulo: textos.etiquetas.especialidad, valor: (t) => t.areaNombre },
      {
        id: 'urgencia',
        titulo: textos.etiquetas.urgencia,
        tipo: 'estado',
        valor: (t) => PRIORIDAD_ORDEN[t.urgencia].texto,
        celda: (t) => <Insignia tono={PRIORIDAD_ORDEN[t.urgencia].tono}>{PRIORIDAD_ORDEN[t.urgencia].texto}</Insignia>,
        anchoContenido: 110,
      },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (t) => ESTADO_TICKET[t.estado].texto,
        celda: (t) => <Insignia tono={ESTADO_TICKET[t.estado].tono}>{ESTADO_TICKET[t.estado].texto}</Insignia>,
        anchoContenido: 130,
      },
      { id: 'equipo', secundaria: true, titulo: textos.etiquetas.equipo, valor: (t) => t.equipoNombre },
      { id: 'creado', titulo: textos.etiquetas.creada, valor: (t) => fechaHora(t.creadoEn) },
      { id: 'por', secundaria: true, titulo: textos.etiquetas.creadoPor, valor: (t) => t.creadoPorNombre },
    ],
    [],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.tickets}
      columnas={columnas}
      filas={tickets}
      idFila={(t) => t.id}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
