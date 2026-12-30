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
import { Submenu } from '@/componentes/indicadores/Submenu';
import { diaDe } from '@/lib/fechas';

export const metadata: Metadata = { title: 'Órdenes de trabajo' };

const CLAVE_PREFERENCIAS = 'tabla:ordenes';

const ABIERTAS: EstadoOrden[] = ['nueva', 'asignada', 'en_curso', 'pausada', 'devuelta'];

/**
 * Vistas de la lista (ADR 183, auditoría de diseño hallazgo 8): pestañas con contador, como en Pedidos, y
 * "Pendientes" de entrada (todo menos validadas y canceladas). Los enlaces del Inicio y del Tablero llegan con
 * `estado` (un estado), `abiertas=1`, `vencidas=1` o `hoy=1`; `local` y `tecnico` (ADR 117) filtran además por
 * local o técnico.
 */
type Filtro = { estado?: string; abiertas?: string; vencidas?: string; hoy?: string; cerradas?: string; todas?: string; local?: string; tecnico?: string };
const CERRADAS: EstadoOrden[] = ['validada', 'cancelada'];
type Vista = 'pendientes' | 'sin_asignar' | 'hoy' | 'vencidas' | 'para_validar' | 'cerradas' | 'todas';
const VISTAS: Array<{ id: Vista; texto: string; param: string; filtra: (o: OrdenResumen, ahora: number, hoy: string) => boolean }> = [
  { id: 'pendientes', texto: textos.etiquetas.filtroPendientes, param: '', filtra: (o) => !CERRADAS.includes(o.estado) },
  { id: 'sin_asignar', texto: textos.etiquetas.filtroSinAsignar, param: 'estado=nueva', filtra: (o) => o.estado === 'nueva' },
  { id: 'hoy', texto: textos.etiquetas.filtroDeHoy, param: 'hoy=1', filtra: (o, _a, hoy) => ABIERTAS.includes(o.estado) && !!o.programadaPara && diaDe(o.programadaPara) === hoy },
  { id: 'vencidas', texto: textos.etiquetas.filtroVencidas, param: 'vencidas=1', filtra: (o, ahora) => ABIERTAS.includes(o.estado) && !!o.venceEn && new Date(o.venceEn).getTime() < ahora },
  { id: 'para_validar', texto: textos.etiquetas.filtroParaValidar, param: 'estado=finalizada', filtra: (o) => o.estado === 'finalizada' },
  { id: 'cerradas', texto: textos.etiquetas.filtroCerradas, param: 'cerradas=1', filtra: (o) => CERRADAS.includes(o.estado) },
  { id: 'todas', texto: textos.etiquetas.filtroTodas, param: 'todas=1', filtra: () => true },
];
function vistaDe(q: Filtro): { vista: Vista | null; estado: EstadoOrden | null; abiertas: boolean } {
  if (q.vencidas === '1') return { vista: 'vencidas', estado: null, abiertas: false };
  if (q.hoy === '1') return { vista: 'hoy', estado: null, abiertas: false };
  if (q.cerradas === '1') return { vista: 'cerradas', estado: null, abiertas: false };
  if (q.todas === '1') return { vista: 'todas', estado: null, abiertas: false };
  if (q.abiertas === '1') return { vista: null, estado: null, abiertas: true };
  if (q.estado === 'nueva') return { vista: 'sin_asignar', estado: null, abiertas: false };
  if (q.estado === 'finalizada') return { vista: 'para_validar', estado: null, abiertas: false };
  if (q.estado && q.estado in ESTADO_ORDEN) return { vista: null, estado: q.estado as EstadoOrden, abiertas: false };
  return { vista: 'pendientes', estado: null, abiertas: false };
}
function filtrarQuien(ordenes: OrdenResumen[], q: Filtro) {
  let base = ordenes;
  const quien: string[] = [];
  if (q.local) {
    base = base.filter((o) => o.localId === q.local);
    quien.push(ordenes.find((o) => o.localId === q.local)?.localNombre ?? '');
  }
  if (q.tecnico) {
    const t = q.tecnico;
    base = base.filter((o) => o.tecnicoIds.includes(t));
    const o = ordenes.find((x) => x.tecnicoIds.includes(t));
    quien.push(o ? (o.tecnicos[o.tecnicoIds.indexOf(t)] ?? '') : '');
  }
  return { base, quien: quien.filter(Boolean) };
}
const conQuien = (param: string, q: Filtro) =>
  [param, q.local ? `local=${encodeURIComponent(q.local)}` : '', q.tecnico ? `tecnico=${encodeURIComponent(q.tecnico)}` : ''].filter(Boolean).join('&');

export default async function PaginaOrdenes({ searchParams }: { searchParams: Promise<Filtro> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'ordenes.ver')) notFound();
  const repo = await repositorio();
  const [todas, preferencias] = await Promise.all([
    repo.ordenes(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const q = await searchParams;
  const ahora = Date.now();
  const hoy = diaDe(new Date());
  const { base, quien } = filtrarQuien(todas, q);
  const v = vistaDe(q);
  const ordenes = v.vista
    ? base.filter((o) => VISTAS.find((x) => x.id === v.vista)!.filtra(o, ahora, hoy))
    : v.abiertas
      ? base.filter((o) => ABIERTAS.includes(o.estado))
      : base.filter((o) => o.estado === v.estado);
  // Un estado suelto (pausada, en curso…) o "abiertas" no tiene pestaña: se avisa arriba, con "Ver todas".
  const otro = v.vista ? null : v.abiertas ? textos.etiquetas.otAbiertas : v.estado ? ESTADO_ORDEN[v.estado].texto : null;
  const filtro = [...quien, ...(otro ? [otro] : [])].join(' · ') || null;
  // ADR 165: lo que falta asignar, a la vista de quien asigna.
  const paraAsignar = v.vista === 'pendientes' && !quien.length && puede(permisos, 'ordenes.asignar', 'locales_asignados') ? todas.filter((o) => o.estado === 'nueva').length : 0;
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
      {paraAsignar > 0 ? (
        <Alerta tono="alerta">
          {paraAsignar === 1 ? textos.proveedores.paraAsignar1 : textos.proveedores.paraAsignar.replace('{n}', String(paraAsignar))}{' '}
          <span className="inline-flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/admin/ordenes?estado=nueva" className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0">
              {textos.proveedores.verlas}
            </Link>
            {puede(permisos, 'configuracion.administrar') ? (
              // Por qué hay OT sin asignar: el despacho (auditoría de diseño, hallazgo 23).
              <Link href="/admin/despacho" className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0">
                {textos.etiquetas.comoSeAsignan}
              </Link>
            ) : null}
          </span>
        </Alerta>
      ) : null}
      {todas.length > 0 ? (
        <Submenu
          etiqueta={textos.titulos.ordenes}
          items={VISTAS.map((x) => {
            const n = x.id === 'todas' || x.id === 'cerradas' ? 0 : base.filter((o) => x.filtra(o, ahora, hoy)).length;
            const p = conQuien(x.param, q);
            return { href: p ? `/admin/ordenes?${p}` : '/admin/ordenes', texto: n > 0 ? `${x.texto} (${n})` : x.texto, activo: x.id === v.vista };
          })}
        />
      ) : null}
      {filtro ? (
        <Alerta tono="info">
          {`Solo: ${filtro} (${ordenes.length}).`}{' '}
          <Link href="/admin/ordenes" className="font-semibold text-marca underline underline-offset-4">
            {textos.botones.verTodas}
          </Link>
        </Alerta>
      ) : null}
      {ordenes.length === 0 ? (
        <Alerta tono="info">{todas.length > 0 ? textos.mensajes.sinResultados : textos.mensajes.sinOrdenes}</Alerta>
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
