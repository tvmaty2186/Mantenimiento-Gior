import type { Marca } from '@/lib/datos';

/** Logo y nombre del sistema (ADR 039). Sin logo, solo el nombre (o el ícono que se pase). */
export function LogoMarca({ marca, icono, className }: { marca: Marca; icono?: React.ReactNode; className?: string }) {
  return (
    <span className={className ?? 'inline-flex items-center gap-2'}>
      {marca.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo subido por el superadministrador, tamaño libre
        <img src={marca.logoUrl} alt="" className="h-8 w-auto max-w-32 object-contain" />
      ) : (
        icono ?? null
      )}
      <span>{marca.nombre}</span>
    </span>
  );
}
