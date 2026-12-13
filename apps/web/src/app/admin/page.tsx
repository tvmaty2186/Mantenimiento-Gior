import type { Metadata } from 'next';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { appsInicio, menuVisible } from '@/componentes/menu';
import { GrillaApps } from '@/componentes/GrillaApps';
import { Encabezado } from '@/componentes/Encabezado';

export const metadata: Metadata = { title: 'Inicio' };

/** Inicio: lo de todos los días y, al final, Configuración (ADR 059). */
export default async function PaginaInicio() {
  const { sesion, empresa, permisos } = await contexto();
  const apps = appsInicio(menuVisible(permisos, sesion.esSuperadmin, { usaStock: empresa?.usaStock ?? true }));
  return (
    <div className="flex w-full flex-col gap-8">
      <Encabezado
        titulo={textos.titulos.inicio}
        ayuda={
          <>
            Hola, {sesion.nombre}. Estás trabajando en <strong className="text-texto">{empresa?.nombre.replace(/\.$/, '')}</strong>.
          </>
        }
      />
      <nav aria-label="Aplicaciones">
        <GrillaApps apps={apps} />
      </nav>
    </div>
  );
}
