import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ClipboardList, Plus } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { BotonExportar } from '@/componentes/BotonExportar';
import Link from '@/componentes/Enlace';
import { ESTADO_ORDEN } from '@/componentes/estados';
import type { EstadoOrden, OrdenResumen } from '@/lib/datos';
import { TablaOrdenes } from './TablaOrdenes';

export const metadata: Metadata = { title: 'Órdenes de trabajo' };

const CLAVE_PREFERENCIAS = 'tabla:ordenes';

const ABIERTAS: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];

/**
 * Filtros que llegan desde el Tablero: antes "Para validar" abría la lista entera (informe de prueba del 15/12).
 * `estado` = un estado; `abiertas=1`; `vencidas=1` (abiertas con fecha límite pasada).
 */
function filtrar(ordenes: OrdenResumen[], q: { estado?: string; abiertas?: string; vencidas?: string }) {
  const ahora = Date.now();
  if (q.vencidas === '1') {
    return { filas: ordenes.filter((o) => ABIERTAS.includes(o.estado) && o.venceEn && new Date(o.venceEn).getTime() < ahora), nombre: textos.titulos.otVencidas };
  }
  if (q.abiertas === '1') return { filas: ordenes.filter((o) => ABIERTAS.includes(o.estado)), nombre: textos.etiquetas.otAbiertas };
  if (q.estado && q.estado in ESTADO_ORDEN) {
    const estado = q.estado as EstadoOrden;
    return { filas: ordenes.filter((o) => o.estado === estado), nombre: ESTADO_ORDEN[estado].texto };
  }
  return { filas: ordenes, nombre: null };
}

export default async function PaginaOrdenes({ searchParams }: { searchParams: Promise<{ estado?: string; abiertas?: string; vencidas?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'ordenes.ver')) notFound();
  const repo = await repositorio();
  const [todas, preferencias] = await Promise.all([
    repo.ordenes(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const { filas: ordenes, nombre: filtro } = filtrar(todas, await searchParams);
  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.ordenes}
        ayuda={textos.ayudas.ordenes}
        acciones={
          <>
            {puede(permisos, 'ordenes.crear', 'locales_asignados') ? (
              <BotonEnlace href="/admin/ordenes/nueva" icono={<Plus className="size-5" />}>
                {textos.botones.nuevaOrden}
              </BotonEnlace>
            ) : null}
            {puede(permisos, 'recorridas.iniciar', 'locales_asignados') ? (
              <BotonEnlace href="/admin/recorridas/nueva" variante="secundario" icono={<ClipboardList className="size-5" />}>
                {textos.botones.nuevaRecorrida}
              </BotonEnlace>
            ) : null}
            <BotonExportar que="ordenes" permisos={permisos} />
          </>
        }
      />
      {filtro ? (
        <Alerta tono="info">
          {`Solo: ${filtro} (${ordenes.length}).`}{' '}
          <Link href="/admin/ordenes" className="font-semibold text-marca underline underline-offset-4">
            {textos.botones.verTodas}
          </Link>
        </Alerta>
      ) : null}
      {ordenes.length === 0 ? (
        <Alerta tono="info">{filtro ? textos.mensajes.sinResultados : textos.mensajes.sinOrdenes}</Alerta>
      ) : (
        <TablaOrdenes
          ordenes={ordenes}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
