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
import { FiltroPeriodo } from '@/componentes/indicadores/FiltroPeriodo';
import { leerPeriodo } from '@/lib/periodo';
import { OT_ABIERTAS as ABIERTAS, OT_VIVAS, juntar } from '@/lib/pedir';

export const metadata: Metadata = { title: 'Órdenes de trabajo' };

const CLAVE_PREFERENCIAS = 'tabla:ordenes';

/** Lo cerrado se pide por fechas (ADR 186): sin elegir, los últimos 90 días. */
const DIAS_CERRADAS = 90;

/**
 * Vistas de la lista (ADR 183, auditoría de diseño hallazgo 8): pestañas con contador, como en Pedidos, y
 * "Pendientes" de entrada (todo menos validadas y canceladas). Los enlaces del Inicio y del Tablero llegan con
 * `estado` (un estado), `abiertas=1`, `vencidas=1` o `hoy=1`; `local` y `tecnico` (ADR 117) filtran además por
 * local o técnico.
 */
type Filtro = { estado?: string; abiertas?: string; vencidas?: string; hoy?: string; cerradas?: string; todas?: string; local?: string; tecnico?: string; desde?: string; hasta?: string };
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
/** De quién es la lista (ADR 117). El nombre se busca aparte: puede no tener ninguna OT en lo que se trajo. */
async function nombresDe(repo: Awaited<ReturnType<typeof repositorio>>, empresaId: string, q: Filtro) {
  const [local, tecnico] = await Promise.all([
    q.local ? repo.local(empresaId, q.local).then((l) => l?.nombre) : null,
    q.tecnico ? repo.tecnicos(empresaId).then((l) => l.find((t) => t.id === q.tecnico)?.nombre) : null,
  ]);
  return [local, tecnico].filter((x): x is string => !!x);
}
const conQuien = (param: string, q: Filtro) =>
  [param, q.local ? `local=${encodeURIComponent(q.local)}` : '', q.tecnico ? `tecnico=${encodeURIComponent(q.tecnico)}` : ''].filter(Boolean).join('&');

export default async function PaginaOrdenes({ searchParams }: { searchParams: Promise<Filtro> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'ordenes.ver')) notFound();
  const repo = await repositorio();
  const q = await searchParams;
  const v = vistaDe(q);
  // Lo vivo alcanza para las pestañas y sus números; la historia se trae solo si se la mira, y por fechas (ADR 186).
  const conHistoria = v.vista === 'cerradas' || v.vista === 'todas' || (!!v.estado && CERRADAS.includes(v.estado));
  const periodo = leerPeriodo(q, DIAS_CERRADAS);
  const donde = q.local ? { localId: q.local } : {};
  const [vivas, historia, quien, preferencias] = await Promise.all([
    repo.ordenes(empresa.id, { ...donde, estados: OT_VIVAS }),
    conHistoria ? repo.ordenes(empresa.id, { ...donde, creadasDesde: periodo.desdeIso, creadasHasta: periodo.hastaIso }) : Promise.resolve([]),
    nombresDe(repo, empresa.id, q),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const todas = juntar(vivas, historia);
  const ahora = Date.now();
  const hoy = diaDe(new Date());
  const base = q.tecnico ? todas.filter((o) => o.tecnicoIds.includes(q.tecnico!)) : todas;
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
          puede(permisos, 'ordenes.crear', 'locales_asignados') ? (
            <BotonEnlace href="/admin/ordenes/nueva" icono={<Plus className="size-5" />}>
              {textos.botones.nuevaOrden}
            </BotonEnlace>
          ) : null
        }
        // En el celular, lo demás va en "Más ▾" (ADR 187).
        mas={
          puede(permisos, 'recorridas.iniciar', 'locales_asignados') || puede(permisos, 'reportes.exportar') ? (
            <>
              {puede(permisos, 'recorridas.iniciar', 'locales_asignados') ? (
                <BotonEnlace href="/admin/recorridas/nueva" variante="secundario" icono={<ClipboardList className="size-5" />}>
                  {textos.botones.nuevaRecorrida}
                </BotonEnlace>
              ) : null}
              <BotonExportar que="ordenes" permisos={permisos} />
            </>
          ) : null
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
      <Submenu
          etiqueta={textos.titulos.ordenes}
          items={VISTAS.map((x) => {
            const n = x.id === 'todas' || x.id === 'cerradas' ? 0 : base.filter((o) => x.filtra(o, ahora, hoy)).length;
            const p = conQuien(x.param, q);
            return { href: p ? `/admin/ordenes?${p}` : '/admin/ordenes', texto: n > 0 ? `${x.texto} (${n})` : x.texto, activo: x.id === v.vista };
          })}
      />
      {conHistoria ? (
        <FiltroPeriodo
          ruta="/admin/ordenes"
          periodo={periodo}
          boton={textos.botones.verEsasFechas}
          ayuda={textos.mensajes.cerradasPorFecha}
          fijos={Object.fromEntries(Object.entries({ estado: q.estado, cerradas: q.cerradas, todas: q.todas, local: q.local, tecnico: q.tecnico }).filter((x): x is [string, string] => !!x[1]))}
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
        <Alerta tono="info">{v.vista === 'pendientes' && !quien.length ? textos.mensajes.sinPendientesOt : textos.mensajes.sinResultados}</Alerta>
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
