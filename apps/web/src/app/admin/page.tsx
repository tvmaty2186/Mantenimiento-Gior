import type { Metadata } from 'next';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { appsInicio, menuVisible } from '@/componentes/menu';
import { GrillaApps } from '@/componentes/GrillaApps';
import { Encabezado } from '@/componentes/Encabezado';
import { ParaHacerHoy } from '@/componentes/inicio/ParaHacerHoy';

export const metadata: Metadata = { title: 'Inicio' };

/**
 * Inicio: arriba, lo que hay que hacer hoy, con números que llevan a la lista ya filtrada (ADR 183);
 * abajo, las pantallas de todos los días y, al final, Configuración (ADR 059).
 */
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
      {empresa ? <ParaHacerHoy empresaId={empresa.id} permisos={permisos} usuarioId={sesion.usuarioId} /> : null}
      <nav aria-labelledby="titulo-aplicaciones" className="flex flex-col gap-4">
        <h2 id="titulo-aplicaciones" className="text-xl font-semibold">{textos.titulos.aplicaciones}</h2>
        <GrillaApps apps={apps} />
      </nav>
    </div>
  );
}
