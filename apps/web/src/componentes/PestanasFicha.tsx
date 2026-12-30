import type { ReactNode } from 'react';
import { cx } from '@gior/ui';
import Link from '@/componentes/Enlace';

export interface Pestana {
  id: string;
  titulo: string;
  icono?: ReactNode;
  /** Cantidad para mostrar al lado ("Equipos 12"). */
  cantidad?: number;
}

/**
 * Pestañas de una ficha (ADR 184): una fila de enlaces (`?ver=<id>`) y, abajo, solo la parte elegida con su único
 * botón. Así lo que más se busca queda arriba (en el local, los equipos) y no se apilan formularios con botones que
 * no se sabe qué guardan. Son enlaces: la pestaña queda en la dirección y "Atrás" vuelve a la anterior.
 */
export function PestanasFicha({
  etiqueta,
  ruta,
  pestanas,
  actual,
  children,
}: {
  etiqueta: string;
  ruta: string;
  pestanas: Pestana[];
  actual: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label={etiqueta} className="-mx-1 overflow-x-auto px-1">
        <ul className="flex min-w-max gap-1 border-b border-borde">
          {pestanas.map((p) => {
            const activa = p.id === actual;
            return (
              <li key={p.id}>
                <Link
                  href={`${ruta}?ver=${p.id}`}
                  scroll={false}
                  aria-current={activa ? 'page' : undefined}
                  className={cx(
                    '-mb-px inline-flex min-h-11 items-center gap-2 whitespace-nowrap border-b-4 px-4 font-semibold',
                    activa ? 'border-marca text-marca' : 'border-transparent text-texto-2 hover:border-borde-campo hover:text-texto',
                  )}
                >
                  {p.icono}
                  {p.titulo}
                  {p.cantidad !== undefined ? (
                    <span className="numeros rounded-full bg-superficie-2 px-2 text-sm text-texto">{p.cantidad.toLocaleString('es-AR')}</span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {children}
    </div>
  );
}
