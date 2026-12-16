import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Building2 } from 'lucide-react';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { TablaEmpresas } from './TablaEmpresas';

export const metadata: Metadata = { title: 'Empresas' };

const CLAVE_PREFERENCIAS = 'tabla:empresas';

/** Todas las empresas (clientes). Solo el superadministrador (ADR 034). */
export default async function PaginaEmpresas({ searchParams }: { searchParams: Promise<{ guardada?: string }> }) {
  const { sesion, empresa } = await contexto();
  if (!sesion.esSuperadmin) notFound();
  const q = await searchParams;
  const repo = await repositorio();
  const [empresas, preferencias] = await Promise.all([repo.empresasGior(), repo.preferencia(CLAVE_PREFERENCIAS, null)]);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.empresas}
        ayuda={textos.ayudas.empresas}
        acciones={
          <BotonEnlace href="/admin/empresas/nueva" icono={<Building2 className="size-5" />}>
            {textos.botones.nuevaEmpresa}
          </BotonEnlace>
        }
      />
      {q.guardada ? <Alerta tono="exito">{textos.mensajes.empresaGuardada}</Alerta> : null}
      {empresas.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinEmpresas}</p>
      ) : (
        <TablaEmpresas empresas={empresas} actualId={empresa?.id} preferencias={(preferencias as PreferenciasTabla | null) ?? undefined} clavePreferencias={CLAVE_PREFERENCIAS} />
      )}
    </div>
  );
}
