import type { Metadata } from 'next';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { appsInicio, menuVisible } from '@/componentes/menu';
import { GrillaApps } from '@/componentes/GrillaApps';

export const metadata: Metadata = { title: 'Inicio' };

/** Inicio: lo de todos los días y, al final, Configuración (ADR 059). */
export default async function PaginaInicio() {
  const { sesion, empresa, permisos } = await contexto();
  const apps = appsInicio(menuVisible(permisos, sesion.esSuperadmin));
  return (
    <div className="flex w-full flex-col gap-8">
      <div className="text-center">
        <h1 className="text-xl font-semibold sm:text-2xl">{textos.titulos.inicio}</h1>
        <p className="mt-1 text-texto-2">
          Hola, {sesion.nombre}. Estás trabajando en <strong className="text-texto">{empresa?.nombre}</strong>.
        </p>
      </div>
      <nav aria-label="Aplicaciones">
        <GrillaApps apps={apps} />
      </nav>
    </div>
  );
}
