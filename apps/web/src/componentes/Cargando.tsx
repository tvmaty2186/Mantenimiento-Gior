import { textos } from '@gior/ui';

/**
 * Lo que se ve apenas se toca un botón o enlace, mientras llega la pantalla (ADR 100).
 * Sin esto la pantalla anterior quedaba quieta y parecía que el toque no había andado.
 */
export function Cargando() {
  return (
    <div role="status" aria-live="polite" className="flex w-full flex-col gap-6">
      <span className="sr-only">{textos.estados.cargando}</span>
      <div aria-hidden="true" className="h-9 w-56 max-w-full animate-pulse rounded-md bg-borde motion-reduce:animate-none" />
      <div aria-hidden="true" className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-lg bg-borde motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}
