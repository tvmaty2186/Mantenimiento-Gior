'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import type { EntidadConFoto } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { leerFoto } from './servidor';

const FICHA: Record<EntidadConFoto, { ficha: string; lista: string }> = {
  articulo: { ficha: '/admin/stock/articulos/', lista: '/admin/stock' },
  herramienta: { ficha: '/admin/herramientas/', lista: '/admin/herramientas' },
};

async function volver(entidad: EntidadConFoto, id: string, aviso: string): Promise<never> {
  revalidatePath(FICHA[entidad].lista);
  const ruta = `${FICHA[entidad].ficha}${encodeURIComponent(id)}`;
  revalidatePath(ruta);
  redirect(`${ruta}?foto=${aviso}`);
}

/** Sube o cambia la foto de un artículo o una herramienta (ADR 163). Quién puede, lo decide la base. */
export async function subirFoto(entidad: EntidadConFoto, id: string, formulario: FormData): Promise<{ mensaje: string }> {
  if (!Object.hasOwn(FICHA, entidad)) return { mensaje: 'No se puede subir acá.' };
  const r = await leerFoto(formulario);
  if ('mensaje' in r) return r;
  if (!r.foto) return { mensaje: textos.mensajes.elegiArchivoSubir };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const s = await (await repositorio()).subirArchivo(empresa.id, entidad, id, r.foto);
  if (!s.ok) return { mensaje: s.mensaje };
  return volver(entidad, id, 'guardada');
}

export async function quitarFoto(entidad: EntidadConFoto, id: string): Promise<{ mensaje: string }> {
  if (!Object.hasOwn(FICHA, entidad)) return { mensaje: 'No se puede quitar acá.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const r = await (await repositorio()).quitarFoto(empresa.id, entidad, id);
  if (!r.ok) return { mensaje: r.mensaje };
  return volver(entidad, id, 'quitada');
}
