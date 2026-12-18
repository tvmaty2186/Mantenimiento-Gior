'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { detectarTipoArchivo } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio, type DatosMarca, type DestinoImagen } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import type { EstadoImagen } from '@/componentes/FormularioImagen';

const MAXIMO = 1024 * 1024;

/** Lee y valida la imagen del formulario (tipo real por contenido, hasta 1 MB). */
async function leerImagen(formulario: FormData): Promise<{ imagen: DatosMarca['logo'] } | { mensaje: string }> {
  const archivo = formulario.get('imagen');
  if (!(archivo instanceof File) || archivo.size === 0) {
    return formulario.get('quitar') === 'si' ? { imagen: null } : { mensaje: textos.mensajes.elegiImagen };
  }
  if (archivo.size > MAXIMO) return { mensaje: textos.mensajes.imagenPesada };
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const tipo = detectarTipoArchivo(bytes, archivo.name);
  if (tipo !== 'image/png' && tipo !== 'image/jpeg' && tipo !== 'image/webp') return { mensaje: textos.mensajes.imagenNoPermitida };
  return { imagen: { tipoMime: tipo, bytes } };
}

async function guardar(destino: DestinoImagen, formulario: FormData, volver: string): Promise<EstadoImagen> {
  const leida = await leerImagen(formulario);
  if ('mensaje' in leida) return { mensaje: leida.mensaje };
  const r = await (await repositorio()).guardarImagen(destino, leida.imagen);
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath('/admin', 'layout');
  redirect(`${volver}?imagen=1`);
}

/** Logo de la empresa: superadministrador o configuracion.administrar (lo controla la base). */
export async function guardarLogoEmpresa(empresaId: string, _previo: EstadoImagen, formulario: FormData): Promise<EstadoImagen> {
  return guardar({ tipo: 'empresa', empresaId }, formulario, `/admin/empresas/${empresaId}`);
}

/** Logo de la empresa activa desde "Mi empresa" (administrador de la empresa, ADR 044). */
export async function guardarLogoMiEmpresa(_previo: EstadoImagen, formulario: FormData): Promise<EstadoImagen> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  return guardar({ tipo: 'empresa', empresaId: empresa.id }, formulario, '/admin/mi-empresa');
}

/** Imagen del local de la empresa activa: locales.editar (lo controla la base). */
export async function guardarImagenLocal(localId: string, _previo: EstadoImagen, formulario: FormData): Promise<EstadoImagen> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  return guardar({ tipo: 'local', empresaId: empresa.id, localId }, formulario, `/admin/locales/${localId}`);
}

/** Logo de una marca de locales (ADR 113): locales.editar (lo controla la base). */
export async function guardarLogoMarcaLocal(marca: string, _previo: EstadoImagen, formulario: FormData): Promise<EstadoImagen> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  return guardar({ tipo: 'marca_local', empresaId: empresa.id, marca }, formulario, '/admin/locales/marcas');
}
