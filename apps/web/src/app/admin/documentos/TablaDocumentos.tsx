'use client';

import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { estadoDocumento } from '@gior/shared';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { Documento } from '@/lib/datos/tipos';
import { CATEGORIA_DOCUMENTO, ESTADO_DOCUMENTO, fechaCorta } from '@/componentes/estados';
import { guardarPreferencia } from '../acciones';

export function TablaDocumentos({
  documentos,
  hoy,
  preferencias,
  clavePreferencias,
}: {
  documentos: Documento[];
  hoy: string;
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const columnas = useMemo<Columna<Documento>[]>(
    () => [
      {
        id: 'nombre',
        titulo: textos.etiquetas.nombre,
        fija: true,
        valor: (d) => d.nombre,
        celda: (d) => (
          <Link href={`/admin/documentos/${d.id}`} className="font-semibold text-marca underline underline-offset-4">
            {d.nombre}
          </Link>
        ),
        anchoMin: 200,
      },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        // Lo que no está en uso no avisa de vencimientos (informe de prueba del 15/12).
        valor: (d) => (d.activo ? ESTADO_DOCUMENTO[estadoDocumento(d.venceEn, d.avisoDias, hoy)].texto : textos.estados.noEnUso),
        celda: (d) => {
          const e = d.activo ? ESTADO_DOCUMENTO[estadoDocumento(d.venceEn, d.avisoDias, hoy)] : { tono: 'neutro' as const, texto: textos.estados.noEnUso };
          return <Insignia tono={e.tono}>{e.texto}</Insignia>;
        },
        anchoContenido: 120,
      },
      {
        id: 'vence',
        titulo: textos.etiquetas.venceEn,
        tipo: 'fecha',
        valor: (d) => d.venceEn,
        celda: (d) => <span className="numeros">{fechaCorta(d.venceEn)}</span>,
      },
      { id: 'categoria', titulo: textos.etiquetas.categoria, valor: (d) => CATEGORIA_DOCUMENTO[d.categoria] },
      { id: 'local', titulo: textos.etiquetas.localOVehiculo, valor: (d) => d.vehiculoNombre ?? d.localNombre ?? textos.etiquetas.todaLaEmpresa },
      { id: 'equipo', titulo: textos.etiquetas.equipo, valor: (d) => d.equipoNombre },
      { id: 'numero', titulo: textos.etiquetas.numeroDocumento, valor: (d) => d.numero },
    ],
    [hoy],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.documentos}
      columnas={columnas}
      filas={documentos}
      idFila={(d) => d.id}
      inactiva={(d) => !d.activo}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
