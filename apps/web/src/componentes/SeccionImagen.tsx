import { textos } from '@gior/ui';
import { FormularioImagen, type EstadoImagen } from './FormularioImagen';

/** Imagen actual (logo de empresa o imagen de local) y, si puede, el formulario para cambiarla (ADR 040). */
export function SeccionImagen({
  titulo,
  ayuda,
  url,
  alt,
  accion,
}: {
  titulo: string;
  ayuda: string;
  url: string | null;
  alt: string;
  accion: ((previo: EstadoImagen, datos: FormData) => Promise<EstadoImagen>) | null;
}) {
  if (!url && !accion) return null;
  return (
    <section aria-label={titulo} className="hoja flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold">{titulo}</h2>
        <p className="text-sm text-texto-2">{ayuda}</p>
      </div>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- imagen subida por la empresa, tamaño libre
        <img src={url} alt={alt} className="h-auto max-h-40 w-auto max-w-full self-start rounded-lg border border-borde object-contain" />
      ) : (
        <p className="text-texto-2">{textos.estados.sinImagen}</p>
      )}
      {accion ? <FormularioImagen accion={accion} conImagen={!!url} /> : null}
    </section>
  );
}
