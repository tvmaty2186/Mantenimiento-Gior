import Link from '@/componentes/Enlace';

/** Número grande con su etiqueta (doc dataviz: un valor suelto es un número, no un gráfico). */
export function Indicador({ etiqueta, valor, href, children }: { etiqueta: string; valor: string; href?: string; children?: React.ReactNode }) {
  const contenido = (
    <>
      <span className="text-base font-semibold text-texto-2">{etiqueta}</span>
      <span className={/^[\d.,\s%—-]+$/.test(valor) ? 'numeros text-4xl font-semibold leading-none' : 'text-2xl font-semibold leading-tight'}>{valor}</span>
      {children}
    </>
  );
  // Mismo alto y orden en todos: antes "OT vencidas" quedaba más arriba (informe de prueba del 15/12).
  const clases = 'hoja flex min-h-32 flex-col justify-start gap-3 p-5';
  return href ? (
    <Link href={href} className={`${clases} hover:border-marca`}>
      {contenido}
    </Link>
  ) : (
    <div className={clases}>{contenido}</div>
  );
}

/** Grilla de indicadores: se acomoda sola al ancho. */
export function GrillaIndicadores({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <section aria-label={etiqueta} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-4">
      {children}
    </section>
  );
}
