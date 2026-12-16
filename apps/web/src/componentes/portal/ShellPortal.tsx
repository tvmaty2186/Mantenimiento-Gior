import Link from '@/componentes/Enlace';
import { Bell, LayoutGrid, LogOut, UserRound } from 'lucide-react';
import { Boton, textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { repositorio } from '@/lib/datos';
import { marcaActual } from '@/lib/marca';
import { LogoMarca } from '@/componentes/LogoMarca';
import { salir } from '@/app/admin/acciones';
import { BotonVolver } from '@/componentes/BotonVolver';
import { IndicadorNavegacion } from '@/componentes/IndicadorNavegacion';
import { Actualizaciones } from '@/componentes/Actualizaciones';
import { PermisosCliente } from '@/componentes/crear/PermisosCliente';

/**
 * Marco del portal del encargado (ADR 068 y 110): barra corta en una sola línea también en el celular
 * (Mi local, avisos, legajo y Salir) y el contenido ancho en la compu, donde las pantallas se abren a dos columnas.
 */
export async function ShellPortal({ children }: { children: React.ReactNode }) {
  const { empresa, modo, permisos, sesion } = await contexto();
  const [marca, sinLeer] = await Promise.all([
    marcaActual(),
    empresa ? repositorio().then((r) => r.avisosSinLeer(empresa.id)) : Promise.resolve(0),
  ]);
  return (
    <div className="flex min-h-dvh flex-col">
      <IndicadorNavegacion />
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-marca focus:px-4 focus:py-3 focus:text-sobre-marca"
      >
        Saltar al contenido
      </a>
      {modo === 'demo' ? (
        <div className="border-b border-info bg-info-suave px-4 py-2 text-sm text-texto print:hidden" role="status">
          <strong>{textos.titulos.modoDemo}.</strong> {textos.ayudas.modoDemo}
        </div>
      ) : null}
      <header data-barra-fija className="sticky top-0 z-40 bg-marca text-sobre-marca shadow-sm print:hidden">
        <div className="mx-auto flex min-h-14 w-full max-w-6xl flex-wrap items-center gap-1 px-2 py-1.5 sm:gap-2 sm:px-4">
          <Link
            href="/local"
            className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded px-2 text-lg font-bold hover:bg-marca-hover"
          >
            <LogoMarca marca={marca} icono={<LayoutGrid aria-hidden="true" className="size-5" />} />
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            {empresa ? (
              <Link
                href="/admin/avisos"
                aria-label={sinLeer > 0 ? `${textos.titulos.avisos}: ${sinLeer} ${textos.estados.sinLeer.toLowerCase()}` : textos.titulos.avisos}
                title={textos.titulos.avisos}
                className="relative inline-flex size-11 items-center justify-center rounded hover:bg-marca-hover"
              >
                <Bell aria-hidden="true" className="size-5" />
                {sinLeer > 0 ? (
                  <span
                    aria-hidden="true"
                    className="numeros absolute right-0.5 top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-peligro px-1 text-xs font-bold leading-5 text-white"
                  >
                    {sinLeer > 9 ? '9+' : sinLeer}
                  </span>
                ) : null}
              </Link>
            ) : null}
            <Link
              href="/admin/mi-legajo"
              aria-label={`${textos.titulos.miLegajo}: ${sesion.nombre}`}
              title={textos.titulos.miLegajo}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded px-2 hover:bg-marca-hover"
            >
              <UserRound aria-hidden="true" className="size-5 shrink-0" />
              <span className="hidden max-w-48 truncate md:inline">{sesion.nombre}</span>
            </Link>
            <form action={salir}>
              <Boton type="submit" variante="barra" icono={<LogOut className="size-5" />} aria-label={textos.botones.salir} title={textos.botones.salir}>
                {/* En el celular, Salir queda solo con el ícono: la barra entra en una línea. */}
                <span className="sr-only sm:not-sr-only">{textos.botones.salir}</span>
              </Boton>
            </form>
          </div>
        </div>
      </header>
      <main id="contenido" className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 lg:px-8">
        <BotonVolver />
        <PermisosCliente permisos={[...permisos.entries()]}>{children}</PermisosCliente>
      </main>
      <Actualizaciones />
    </div>
  );
}
