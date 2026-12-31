'use client';

import { columnaAcciones } from '@/componentes/crear/AccionesFila';
import { usePuede } from '@/componentes/crear/PermisosCliente';
import Link from '@/componentes/Enlace';
import { useCallback, useMemo } from 'react';
import { Insignia, TablaDatos, textos, type Columna, type PreferenciasTabla } from '@gior/ui';
import type { HerramientaResumen } from '@/lib/datos/tipos';
import { NombreConFoto } from '@/componentes/foto/Miniatura';
import { ESTADO_HERRAMIENTA } from '@/componentes/estados';
import { fechaHora } from '@/lib/fechas';
import { guardarPreferencia } from '../acciones';

/** Se la dieron y todavía no la firmó en su app (ADR 159). */
const faltaFirma = (h: HerramientaResumen) => !!h.tenencia && !h.tenencia.confirmada;
const vencido = (h: HerramientaResumen, ahora: number) => !!h.tenencia?.vence && new Date(h.tenencia.vence).getTime() <= ahora;

export function TablaHerramientas({
  herramientas,
  ahora,
  preferencias,
  clavePreferencias,
}: {
  herramientas: HerramientaResumen[];
  /** Hora del servidor al armar la página (para marcar préstamos vencidos igual en servidor y navegador). */
  ahora: number;
  preferencias: PreferenciasTabla | undefined;
  clavePreferencias: string;
}) {
  const puedeEditar = usePuede('herramientas.administrar');
  const conFotos = herramientas.some((h) => h.fotoId);
  const columnas = useMemo<Columna<HerramientaResumen>[]>(
    () => [
      {
        id: 'codigo',
        titulo: textos.etiquetas.codigo,
        fija: true,
        valor: (h) => h.codigo,
        celda: (h) => (
          <Link href={`/admin/herramientas/${encodeURIComponent(h.id)}`} className="numeros font-semibold text-marca underline underline-offset-4">
            {h.codigo}
          </Link>
        ),
        anchoContenido: 110,
      },
      { id: 'nombre', titulo: textos.etiquetas.nombre, valor: (h) => h.nombre, celda: (h) => <NombreConFoto fotoId={h.fotoId} conFotos={conFotos}>{h.nombre}</NombreConFoto>, anchoMin: conFotos ? 260 : 200 },
      {
        id: 'estado',
        titulo: textos.etiquetas.estado,
        tipo: 'estado',
        valor: (h) => (h.tenencia?.pide ? textos.estados.pideMasDias : vencido(h, ahora) ? textos.estados.prestamoVencido : faltaFirma(h) ? textos.estados.porConfirmar : ESTADO_HERRAMIENTA[h.estado].texto),
        celda: (h) =>
          h.tenencia?.pide ? (
            <Insignia tono="alerta">{textos.estados.pideMasDias}</Insignia>
          ) : vencido(h, ahora) ? (
            <Insignia tono="peligro">{textos.estados.prestamoVencido}</Insignia>
          ) : faltaFirma(h) ? (
            <Insignia tono="alerta">{textos.estados.porConfirmar}</Insignia>
          ) : (
            <Insignia tono={ESTADO_HERRAMIENTA[h.estado].tono}>{ESTADO_HERRAMIENTA[h.estado].texto}</Insignia>
          ),
        anchoContenido: 170,
      },
      {
        id: 'donde',
        titulo: textos.etiquetas.dondeEsta,
        valor: (h) => h.tenencia?.tecnicoNombre ?? h.depositoNombre ?? '',
        anchoMin: 180,
      },
      {
        id: 'vence',
        titulo: textos.etiquetas.devolverAntes,
        tipo: 'fecha',
        valor: (h) => h.tenencia?.vence ?? '',
        celda: (h) => <span className="numeros">{fechaHora(h.tenencia?.vence ?? null)}</span>,
      },
      { id: 'marca', titulo: textos.etiquetas.marca, valor: (h) => h.marca ?? '', secundaria: true },
      { id: 'serie', titulo: textos.etiquetas.nroSerie, valor: (h) => h.nroSerie ?? '', celda: (h) => <span className="numeros">{h.nroSerie ?? ''}</span>, secundaria: true },
      { id: 'lugar', titulo: textos.etiquetas.lugarHerramienta, valor: (h) => h.depositoNombre ?? '', secundaria: true },
      ...(puedeEditar ? [columnaAcciones<HerramientaResumen>('herramienta', (h) => ({ id: h.id, nombre: `${h.codigo} ${h.nombre}`, editar: `/admin/herramientas/${encodeURIComponent(h.id)}`, activo: h.estado !== 'baja' }))] : []),
    ],
    [ahora, puedeEditar, conFotos],
  );
  const guardar = useCallback((p: PreferenciasTabla) => void guardarPreferencia(clavePreferencias, p), [clavePreferencias]);
  return (
    <TablaDatos
      etiqueta={textos.titulos.herramientas}
      columnas={columnas}
      filas={herramientas}
      idFila={(h) => h.id}
      inactiva={(h) => h.estado === 'baja'}
      preferencias={preferencias}
      alCambiarPreferencias={guardar}
    />
  );
}
