import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { GRUPOS_CONFIGURACION, menuVisible } from '@/componentes/menu';
import { Encabezado } from '@/componentes/Encabezado';
import { GrillaApps } from '@/componentes/GrillaApps';

export const metadata: Metadata = { title: 'Configuración' };

/** Lo que se arma una vez, agrupado (ADR 059). Cada grupo muestra solo lo que el usuario puede ver. */
export default async function PaginaConfiguracion() {
  const { sesion, empresa, permisos } = await contexto();
  const visibles = menuVisible(permisos, sesion.esSuperadmin, { usaStock: empresa?.usaStock ?? true });
  const grupos = GRUPOS_CONFIGURACION.map((g) => ({
    titulo: g.titulo,
    apps: g.hrefs.map((h) => visibles.find((i) => i.href === h)).filter((i) => i !== undefined),
  })).filter((g) => g.apps.length > 0);
  if (grupos.length === 0) notFound();
  return (
    <div className="flex w-full flex-col gap-8">
      <Encabezado titulo={textos.titulos.configuracion} ayuda={textos.ayudas.configuracion} />
      {/* Grupos uno al lado del otro en pantallas anchas (todo el ancho, ADR 026). */}
      <div className="flex flex-wrap gap-x-16 gap-y-8">
        {grupos.map((g) => (
          <section key={g.titulo} aria-label={g.titulo} className="flex w-full flex-col gap-3 sm:w-auto">
            <h2 className="border-b border-borde pb-2 text-xl font-semibold">{g.titulo}</h2>
            <GrillaApps apps={g.apps} fila />
          </section>
        ))}
      </div>
    </div>
  );
}
