import type { Marca } from '@/lib/datos';

/**
 * Logo y nombre del sistema (ADR 039). Sin logo, solo el nombre (o el ícono que se pase).
 * `soloLogoEnCelular`: en el celular el nombre queda para lectores de pantalla y la barra entra en un renglón (ADR 158).
 */
export function LogoMarca({
  marca,
  icono,
  className,
  soloLogoEnCelular = false,
}: {
  marca: Marca;
  icono?: React.ReactNode;
  className?: string;
  soloLogoEnCelular?: boolean;
}) {
  return (
    <span className={className ?? 'inline-flex items-center gap-2'}>
      {marca.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo subido por el superadministrador, tamaño libre
        <img src={marca.logoUrl} alt="" className="h-8 w-auto max-w-32 object-contain" />
      ) : (
        icono ?? null
      )}
      <span className={soloLogoEnCelular ? 'sr-only sm:not-sr-only' : undefined}>{marca.nombre}</span>
    </span>
  );
}
