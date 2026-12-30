'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { BellRing, ChevronDown, CircleHelp, IdCard, LogOut } from 'lucide-react';
import { cx, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';

/**
 * Menú de la persona en la barra de arriba (ADR 183): las iniciales abren Mi legajo, Mis avisos, Ayuda (en el
 * celular) y, al final y sin destacar, **Salir**. Antes "Salir" era el botón más visible de la barra.
 * `extra`: lo que va arriba de las opciones (el selector de empresa, para quien trabaja con varias).
 */
export function MenuUsuario({
  nombre,
  iniciales,
  empresa,
  base,
  salir,
  extra,
}: {
  nombre: string;
  iniciales: string;
  empresa?: string;
  base: '/admin' | '/local';
  salir: () => Promise<void>;
  extra?: ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const ruta = usePathname();
  useEffect(() => setAbierto(false), [ruta]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  const opcion = 'flex h-11 w-full items-center gap-3 whitespace-nowrap rounded px-3 text-left text-base text-texto hover:bg-superficie-2';
  return (
    <div ref={caja} className="relative">
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls="menu-usuario"
        aria-label={`${textos.titulos.menuUsuario}: ${nombre}`}
        title={textos.titulos.menuUsuario}
        onClick={() => setAbierto((a) => !a)}
        className="flex min-h-11 max-w-[240px] items-center gap-2 rounded px-1 text-sobre-marca hover:bg-marca-hover sm:min-h-10"
      >
        <span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-acento text-sm font-bold text-sobre-marca">
          {iniciales}
        </span>
        <span className="hidden min-w-0 flex-col text-left leading-tight 2xl:flex">
          <span className="truncate">{nombre}</span>
          {empresa ? <span className="truncate text-sm opacity-90">{empresa}</span> : null}
        </span>
        <ChevronDown aria-hidden="true" className={cx('size-4 shrink-0 transition-transform', abierto && 'rotate-180')} />
      </button>
      {abierto ? (
        <div id="menu-usuario" className="absolute right-0 top-full z-50 mt-1 flex w-72 max-w-[calc(100vw-1rem)] flex-col gap-1 rounded border border-borde bg-fondo p-2 text-texto shadow-lg">
          <div className="px-3 pb-2 pt-1">
            <p className="truncate font-semibold">{nombre}</p>
            {empresa ? <p className="truncate text-sm text-texto-2">{empresa}</p> : null}
          </div>
          {extra ? <div className="px-3 pb-2">{extra}</div> : null}
          <ul className="flex flex-col gap-0.5 border-t border-borde pt-1">
            <li>
              <Link href={`${base}/mi-legajo`} className={opcion}>
                <IdCard aria-hidden="true" className="size-5 shrink-0" />
                {textos.titulos.miLegajo}
              </Link>
            </li>
            <li>
              <Link href={`${base}/avisos/configurar`} className={opcion}>
                <BellRing aria-hidden="true" className="size-5 shrink-0" />
                {textos.titulos.misAvisos}
              </Link>
            </li>
            <li className="sm:hidden">
              <Link href={`${base}/ayuda`} className={opcion}>
                <CircleHelp aria-hidden="true" className="size-5 shrink-0" />
                {textos.ayuda.titulo}
              </Link>
            </li>
          </ul>
          <form action={salir} className="border-t border-borde pt-1">
            <button type="submit" className={cx(opcion, 'text-texto-2')}>
              <LogOut aria-hidden="true" className="size-5 shrink-0" />
              {textos.botones.salir}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
