import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { TablaErrores } from './TablaErrores';

export const metadata: Metadata = { title: 'Errores del sistema' };

const CLAVE_PREFERENCIAS = 'tabla:errores';

/** Errores de panel, app y servidor agrupados (ADR 064). Solo el superadministrador. */
export default async function PaginaErrores() {
  const { sesion } = await contexto();
  if (!sesion.esSuperadmin) notFound();
  const repo = await repositorio();
  const [grupos, preferencias] = await Promise.all([repo.gruposErrores(), repo.preferencia(CLAVE_PREFERENCIAS, null)]);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.errores} ayuda={textos.ayudas.errores} />
      {grupos.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinErrores}</p>
      ) : (
        <TablaErrores filas={grupos} preferencias={(preferencias as PreferenciasTabla | null) ?? undefined} clavePreferencias={CLAVE_PREFERENCIAS} />
      )}
    </div>
  );
}
