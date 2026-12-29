import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HandHelping, PackagePlus, Settings2 } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import type { Pedido } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { Submenu } from '@/componentes/indicadores/Submenu';
import { ListaPedidos } from './ListaPedidos';
import { TablaCerrados } from './TablaCerrados';

export const metadata: Metadata = { title: 'Pedidos y entregas' };

const CLAVE_PREFERENCIAS = 'tabla:pedidos-cerrados';

const VISTAS = ['resolver', 'compras', 'firmar', 'cerrados'] as const;
type Vista = (typeof VISTAS)[number];

const vistaDe = (p: Pedido): Vista => (p.estado === 'en_compras' ? 'compras' : p.estado === 'para_retirar' ? 'firmar' : 'resolver');

/** Pedidos y entregas en una sola pantalla: todo se resuelve desde la tarjeta (ADR 169). */
export default async function PaginaPedidos({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !(['solicitudes.ver', 'solicitudes.crear', 'entregas.ver', 'entregas.registrar'] as const).some((x) => puede(permisos, x))) notFound();
  const u = {
    yo: sesion.usuarioId,
    panol: puede(permisos, 'entregas.registrar'),
    compras: puede(permisos, 'solicitudes.gestionar_area'),
    aprueba: puede(permisos, 'solicitudes.aprobar'),
    herramientas: puede(permisos, 'herramientas.administrar'),
  };
  const { ver } = await searchParams;
  const repo = await repositorio();
  const abiertos = await repo.pedidos(empresa.id, false);
  const de = { resolver: [], compras: [], firmar: [] } as Record<Exclude<Vista, 'cerrados'>, Pedido[]>;
  for (const p of abiertos) de[vistaDe(p) as keyof typeof de].push(p);
  // Sin elegir, la primera que tiene algo.
  const vista = VISTAS.find((v) => v === ver) ?? (['resolver', 'compras', 'firmar'] as const).find((v) => de[v].length > 0) ?? 'resolver';
  const [cerrados, preferencias, sitios, depositos] = await Promise.all([
    vista === 'cerrados' ? repo.pedidos(empresa.id, true) : Promise.resolve([]),
    vista === 'cerrados' ? repo.preferencia(CLAVE_PREFERENCIAS, empresa.id) : Promise.resolve(null),
    u.panol && vista !== 'cerrados' ? repo.sitios(empresa.id) : Promise.resolve([]),
    u.panol && empresa.usaStock && vista !== 'cerrados' ? repo.depositos(empresa.id) : Promise.resolve([]),
  ]);
  const t = textos.pedidos;
  const titulo: Record<Vista, string> = { resolver: t.porResolver, compras: t.enCompras, firmar: t.faltaFirmar, cerrados: t.cerrados };
  const vacio = { resolver: t.nadaPorResolver, compras: t.nadaEnCompras, firmar: t.nadaPorFirmar, cerrados: t.nadaCerrado };
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.solicitudes}
        ayuda={u.panol ? textos.ayudas.solicitudes : undefined}
        acciones={
          <>
            {u.panol ? (
              <BotonEnlace href="/admin/entregas/nueva" variante="secundario" icono={<HandHelping className="size-5" />}>
                {textos.botones.nuevaEntrega}
              </BotonEnlace>
            ) : null}
            {puede(permisos, 'solicitudes.crear') ? (
              <BotonEnlace href="/admin/solicitudes/nueva" icono={<PackagePlus className="size-5" />}>
                {textos.botones.nuevaSolicitud}
              </BotonEnlace>
            ) : null}
            {puede(permisos, 'configuracion.administrar') ? (
              <BotonEnlace href="/admin/solicitudes/configuracion" variante="terciario" icono={<Settings2 className="size-5" />}>
                {textos.botones.tiposYAreas}
              </BotonEnlace>
            ) : null}
          </>
        }
      />
      <Submenu
        etiqueta={textos.titulos.solicitudes}
        items={VISTAS.map((v) => ({
          href: `/admin/solicitudes?ver=${v}`,
          texto: v !== 'cerrados' && de[v].length > 0 ? `${titulo[v]} (${de[v].length})` : titulo[v],
          activo: v === vista,
        }))}
      />
      {vista !== 'cerrados' ? (
        <ListaPedidos
          pedidos={de[vista]}
          permisos={u}
          sitios={sitios.filter((s) => s.activo).map((s) => ({ id: s.id, nombre: s.nombre }))}
          depositos={depositos.filter((d) => d.activo && d.tipo !== 'movil_tecnico').map((d) => ({ id: d.id, nombre: d.nombre }))}
          vacio={vacio[vista]}
        />
      ) : cerrados.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{vacio.cerrados}</p>
      ) : (
        <TablaCerrados pedidos={cerrados} preferencias={(preferencias as PreferenciasTabla | null) ?? undefined} clavePreferencias={CLAVE_PREFERENCIAS} />
      )}
    </div>
  );
}
