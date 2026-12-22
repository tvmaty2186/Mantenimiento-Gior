/** Solo en el navegador: achica una foto (JPG, lado mayor 1280 px, ADR 153) antes de subirla. Si no se puede, devuelve la original. */
export async function achicarFoto(archivo: File, ladoMaximo = 1280): Promise<File> {
  if (!archivo.type.startsWith('image/')) return archivo;
  try {
    const imagen = await createImageBitmap(archivo);
    const escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    lienzo.getContext('2d')?.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.7));
    if (!blob || blob.size >= archivo.size) return archivo;
    const nombre = archivo.name.replace(/\.[^.]+$/, '') || 'foto';
    return new File([blob], `${nombre}.jpg`, { type: 'image/jpeg' });
  } catch {
    return archivo;
  }
}

/** Cambia el archivo elegido en un campo por otro (la foto achicada). Navegadores viejos: deja el original. */
export function reemplazarArchivo(campo: HTMLInputElement, archivo: File) {
  try {
    const dt = new DataTransfer();
    dt.items.add(archivo);
    campo.files = dt.files;
  } catch {
    // Se sube el original; el servidor revisa el tamaño.
  }
}

/** Solo en el navegador: convierte la foto a JPG cuadrado-chico (lado mayor 600 px) para la foto del legajo (ADR 093). */
export async function fotoCarnet(archivo: File, ladoMaximo = 600): Promise<File | null> {
  if (!archivo.type.startsWith('image/')) return null;
  try {
    const imagen = await createImageBitmap(archivo);
    const escala = Math.min(1, ladoMaximo / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    lienzo.getContext('2d')?.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'foto.jpg', { type: 'image/jpeg' }) : null;
  } catch {
    return null;
  }
}
