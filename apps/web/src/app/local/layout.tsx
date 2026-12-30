import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { Bell, LayoutGrid } from 'lucide-react';
import { textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { soloDesdeLaApp } from '@/lib/solo-app';
import { repositorio } from '@/lib/datos';
import { marcaActual } from '@/lib/marca';
import { LogoMarca } from '@/componentes/LogoMarca';
import { salir } from '../admin/acciones';
import { BotonVolver } from '@/componentes/BotonVolver';
import { Actualizaciones } from '@/componentes/Actualizaciones';
import { IndicadorNavegacion } from '@/componentes/IndicadorNavegacion';
import { BotonAyuda } from '@/componentes/ayuda/BotonAyuda';
import { MenuUsuario } from '@/componentes/MenuUsuario';

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

export const metadata: Metadata = { title: { template: '%s · Mi local', default: 'Mi local' }, manifest: '/manifest.webmanifest' };

/**
 * Portal del encargado (ADR 068): pensado para el celular, con lo justo para reportar y seguir sus pedidos.
 * Avisos y Mi legajo se abren dentro del portal; al pie, Buscar actualizaciones (ADR 125).
 */
export default async function LayoutLocal({ children }: { children: React.ReactNode }) {
  const { empresa, modo, permisos, sesion } = await contexto();
  // Los técnicos trabajan desde la app, no desde el portal (ADR 136).
  await soloDesdeLaApp(permisos, sesion.esSuperadmin);
  const [marca, sinLeer] = await Promise.all([
    marcaActual(),
    empresa ? repositorio().then((r) => r.avisosSinLeer(empresa.id)) : Promise.resolve(0),
  ]);
  return (
    <div className="flex min-h-dvh flex-col">
      <IndicadorNavegacion />
      {modo === 'demo' ? (
        <div className="border-b border-info bg-info-suave px-4 py-1.5 text-sm text-texto" role="status">
          <strong>{textos.titulos.modoDemo}.</strong> <span className="hidden sm:inline">{textos.ayudas.modoDemo}</span>
        </div>
      ) : null}
      <header className="z-40 bg-marca text-sobre-marca shadow-sm">
        <div className="mx-auto flex min-h-14 w-full max-w-2xl items-center gap-x-2 px-2 py-1.5 sm:px-4">
          <Link href="/local" className="inline-flex h-11 min-w-0 items-center gap-2 whitespace-nowrap rounded px-2 text-lg font-bold hover:bg-marca-hover">
            <LogoMarca marca={marca} icono={<LayoutGrid aria-hidden="true" className="size-5" />} className="inline-flex min-w-0 items-center gap-2 truncate" />
          </Link>
          <div className="ml-auto flex min-w-0 items-center justify-end gap-1">
            {empresa ? (
              <span className="hidden sm:inline-flex">
                <BotonAyuda base="/local" />
              </span>
            ) : null}
            {empresa ? (
              <Link
                href="/local/avisos"
                aria-label={sinLeer > 0 ? `${textos.titulos.avisos}: ${sinLeer} ${textos.estados.sinLeer.toLowerCase()}` : textos.titulos.avisos}
                title={textos.titulos.avisos}
                className="relative inline-flex size-11 items-center justify-center rounded hover:bg-marca-hover"
              >
                <Bell aria-hidden="true" className="size-5" />
                {sinLeer > 0 ? (
                  <span aria-hidden="true" className="numeros absolute right-1 top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-acento px-1 text-xs font-bold">
                    {sinLeer}
                  </span>
                ) : null}
              </Link>
            ) : null}
            {/* Mi legajo, Mis avisos, Ayuda (en el celular) y Salir, en el menú de la persona (ADR 183). */}
            <MenuUsuario nombre={sesion.nombre} iniciales={iniciales(sesion.nombre)} empresa={empresa?.nombre.replace(/\.$/, '')} base="/local" salir={salir} />
          </div>
        </div>
      </header>
      {/*
        Columna centrada pensada para el celular (ADR 068, excepción al ADR 026 documentada en el ADR 181). La
        pantalla que marca data-ancho="amplio" (el pedido) usa más ancho en computadora para ir en dos columnas.
      */}
      <main
        id="contenido"
        className="gior-portal mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-6 lg:has-[[data-ancho=amplio]]:max-w-6xl"
      >
        <BotonVolver />
        {children}
      </main>
      <Actualizaciones />
    </div>
  );
}
