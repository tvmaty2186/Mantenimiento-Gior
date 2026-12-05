import { LogOut } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';
import { puede } from '@gior/shared';
import { contexto } from '@/lib/contexto';
import { Navegacion } from '@/componentes/Navegacion';
import { MENU } from '@/componentes/menu';
import { SelectorEmpresa } from '@/componentes/SelectorEmpresa';
import { MenuMovil } from '@/componentes/MenuMovil';
import { salir } from './acciones';

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const { sesion, empresas, empresa, permisos, modo } = await contexto();
  const items = MENU.filter((i) => !i.permiso || puede(permisos, i.permiso));

  return (
    <div className="flex min-h-dvh flex-col">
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

      <header className="z-40 border-b border-borde bg-fondo md:sticky md:top-0 print:hidden">
        <div className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
          <MenuMovil items={items} />
          <p className="whitespace-nowrap text-lg font-bold text-marca">Mantenimiento Gior</p>
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-3">
            {empresa && empresas.length > 1 ? <SelectorEmpresa empresas={empresas} actual={empresa.id} /> : null}
            {empresa && empresas.length === 1 ? (
              <p className="truncate text-base text-texto-2">{empresa.nombre}</p>
            ) : null}
            <p className="hidden max-w-[220px] truncate text-base sm:block" title={sesion.email}>
              {sesion.nombre}
            </p>
            <form action={salir}>
              <Boton type="submit" variante="secundario" icono={<LogOut className="size-5" />}>
                {textos.botones.salir}
              </Boton>
            </form>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <aside className="hidden w-64 shrink-0 border-r border-borde bg-superficie p-4 lg:block print:hidden">
          <div className="sticky top-20">
            <Navegacion items={items} />
          </div>
        </aside>
        <main id="contenido" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {empresa ? children : <Alerta tono="alerta">{textos.mensajes.sinEmpresa}</Alerta>}
        </main>
      </div>
    </div>
  );
}
