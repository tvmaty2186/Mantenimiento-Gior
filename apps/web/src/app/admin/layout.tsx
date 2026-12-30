import Link from '@/componentes/Enlace';
import { Bell, LayoutGrid } from 'lucide-react';
import { Alerta, textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { CABECERA_RUTA, rutaDelPortal, usaPortalLocal } from '@/lib/portal';
import { soloDesdeLaApp } from '@/lib/solo-app';
import { repositorio } from '@/lib/datos';
import { NavegacionBarra } from '@/componentes/Navegacion';
import { menuVisible } from '@/componentes/menu';
import { SelectorEmpresa } from '@/componentes/SelectorEmpresa';
import { MenuMovil } from '@/componentes/MenuMovil';
import { salir } from './acciones';
import { marcaActual } from '@/lib/marca';
import { LogoMarca } from '@/componentes/LogoMarca';
import { Actualizaciones } from '@/componentes/Actualizaciones';
import { BotonVolver } from '@/componentes/BotonVolver';
import { PermisosCliente } from '@/componentes/crear/PermisosCliente';
import { IndicadorNavegacion } from '@/componentes/IndicadorNavegacion';
import { BotonAyuda } from '@/componentes/ayuda/BotonAyuda';
import { MenuUsuario } from '@/componentes/MenuUsuario';

/** Iniciales para el avatar de la barra (como en Odoo). */
function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const { sesion, empresas, empresa, permisos, modo } = await contexto();
  // El encargado de local solo entra al portal, nunca al sistema de gestión (ADR 134).
  if (!sesion.esSuperadmin && usaPortalLocal(permisos)) redirect(rutaDelPortal((await headers()).get(CABECERA_RUTA)));
  // Los técnicos trabajan desde la app (ADR 136).
  await soloDesdeLaApp(permisos, sesion.esSuperadmin);
  const items = menuVisible(permisos, sesion.esSuperadmin, { usaStock: empresa?.usaStock ?? true });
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
        <div className="border-b border-info bg-info-suave px-4 py-1.5 text-sm text-texto print:hidden" role="status">
          <strong>{textos.titulos.modoDemo}.</strong> <span className="hidden sm:inline">{textos.ayudas.modoDemo}</span>
        </div>
      ) : null}

      {/* Barra superior al estilo Odoo (ADR 018): marca, menús desplegables y usuario. */}
      <header data-barra-fija className="z-40 bg-marca text-sobre-marca shadow-sm md:sticky md:top-0 print:hidden">
        <div className="flex min-h-14 flex-wrap items-center gap-x-1 gap-y-2 px-2 py-1.5 sm:gap-x-3 sm:px-4">
          <MenuMovil items={items} />
          <Link href={usaPortalLocal(permisos) ? '/local' : '/admin'} className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded px-2 text-lg font-bold sm:h-10 hover:bg-marca-hover">
            <LogoMarca marca={marca} icono={<LayoutGrid aria-hidden="true" className="size-5" />} soloLogoEnCelular />
          </Link>
          <div className="hidden lg:block">
            <NavegacionBarra items={items} />
          </div>
          <div className="ml-auto flex min-w-0 items-center justify-end gap-1 sm:gap-2">
            {empresa?.logoUrl ? (
              // Logo de la empresa sobre una placa blanca: sobre el color de la barra no se veía (ADR 183).
              // eslint-disable-next-line @next/next/no-img-element -- logo de la empresa (ADR 040)
              <img src={empresa.logoUrl} alt={`${textos.titulos.logoEmpresa}: ${empresa.nombre}`} className="hidden h-9 w-auto max-w-28 rounded bg-white object-contain p-1 shadow-sm sm:block" />
            ) : null}
            {empresa ? (
              <span className="hidden sm:inline-flex">
                <BotonAyuda base="/admin" />
              </span>
            ) : null}
            {empresa ? (
              <Link
                href="/admin/avisos"
                aria-label={sinLeer > 0 ? `${textos.titulos.avisos}: ${sinLeer} ${textos.estados.sinLeer.toLowerCase()}` : textos.titulos.avisos}
                title={textos.titulos.avisos}
                className="relative inline-flex size-11 items-center justify-center rounded hover:bg-marca-hover sm:size-10"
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
            {/* Mi legajo, Mis avisos, la empresa y Salir van en el menú de la persona (ADR 183). */}
            <MenuUsuario
              nombre={sesion.nombre}
              iniciales={iniciales(sesion.nombre)}
              empresa={empresa?.nombre.replace(/\.$/, '')}
              base="/admin"
              salir={salir}
              extra={empresa && empresas.length > 1 ? <SelectorEmpresa empresas={empresas} actual={empresa.id} /> : undefined}
            />
          </div>
        </div>
      </header>

      <main id="contenido" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <BotonVolver ocultarEn={[...items.map((i) => i.href), '/admin/configuracion']} />
        <PermisosCliente permisos={[...permisos.entries()]}>
          {empresa ? children : <Alerta tono="alerta">{textos.mensajes.sinEmpresa}</Alerta>}
        </PermisosCliente>
      </main>
      <Actualizaciones />
    </div>
  );
}
