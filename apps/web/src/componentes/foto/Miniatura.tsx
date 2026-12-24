import { ImageOff } from 'lucide-react';

/** Dirección para ver un archivo guardado (quién lo ve lo decide la base). */
export const urlFoto = (id: string) => `/admin/archivos/${encodeURIComponent(id)}`;

/** Foto chica al lado del nombre, en tablas y listas (ADR 163). Decorativa: el nombre va escrito al lado. */
export function Miniatura({ fotoId, className = 'size-11' }: { fotoId: string | null; className?: string }) {
  return fotoId ? (
    // eslint-disable-next-line @next/next/no-img-element -- sirve la ruta /admin/archivos, con permiso
    <img src={urlFoto(fotoId)} alt="" loading="lazy" className={`${className} shrink-0 rounded border border-borde bg-superficie object-cover`} />
  ) : (
    <span aria-hidden="true" className={`${className} inline-flex shrink-0 items-center justify-center rounded border border-borde bg-superficie`}>
      <ImageOff className="size-5 text-texto-2" />
    </span>
  );
}

/**
 * Nombre con su foto. `conFotos` en falso (nadie tiene foto): solo el nombre, sin huecos.
 * `apilada`: en el celular la foto va arriba, para columnas angostas.
 */
export function NombreConFoto({
  fotoId,
  conFotos,
  apilada = false,
  children,
}: {
  fotoId: string | null;
  conFotos: boolean;
  apilada?: boolean;
  children: React.ReactNode;
}) {
  if (!conFotos) return children;
  return (
    <span className={apilada ? 'flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3' : 'flex min-w-0 items-center gap-3'}>
      <Miniatura fotoId={fotoId} />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </span>
  );
}
