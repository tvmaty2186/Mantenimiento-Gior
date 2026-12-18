import { inicialesMarca } from '@/lib/datos/marcas';

/**
 * Logo de la marca de un local (ADR 113). Sin logo cargado, un recuadro con sus iniciales, para que la lista se
 * lea igual. Tamaño fijo: no corre las filas de la tabla.
 */
export function LogoMarcaLocal({ nombre, url, tamano = 'chico' }: { nombre: string; url: string | null; tamano?: 'chico' | 'grande' }) {
  const medida = tamano === 'grande' ? 'size-24 text-2xl' : 'size-8 text-xs';
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- logo subido por la empresa, tamaño libre
      <img src={url} alt={`Logo de ${nombre}`} className={`${medida} shrink-0 rounded border border-borde bg-white object-contain p-0.5`} />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${medida} inline-flex shrink-0 items-center justify-center rounded border border-borde bg-marca-suave font-bold text-marca`}
    >
      {inicialesMarca(nombre)}
    </span>
  );
}
