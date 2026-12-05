'use server';

import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { detectarTipoArchivo } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio, type DatosMarca } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo } from '@/lib/validacion';

const TAMANO_MAXIMO_LOGO = 1024 * 1024;

export interface EstadoMarca {
  mensaje?: string;
  errores?: Record<string, string>;
}

const esquema = z.object({
  nombre: z.string().trim().min(2, 'Escribí el nombre (2 letras o más).').max(40, 'Usá hasta 40 caracteres.'),
});

/** Solo el superadministrador (ADR 039). El logo se valida por su contenido y su tamaño. */
export async function guardarMarca(version: number, _previo: EstadoMarca, formulario: FormData): Promise<EstadoMarca> {
  const { sesion } = await contexto();
  if (!sesion.esSuperadmin) notFound();
  const r = esquema.safeParse({ nombre: formulario.get('nombre') ?? '' });
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  let logo: DatosMarca['logo'] = null;
  const archivo = formulario.get('logo');
  if (archivo instanceof File && archivo.size > 0) {
    if (archivo.size > TAMANO_MAXIMO_LOGO) return { errores: { logo: textos.mensajes.logoPesado } };
    const bytes = new Uint8Array(await archivo.arrayBuffer());
    const tipo = detectarTipoArchivo(bytes, archivo.name);
    if (tipo !== 'image/png' && tipo !== 'image/jpeg' && tipo !== 'image/webp') return { errores: { logo: textos.mensajes.logoNoPermitido } };
    logo = { tipoMime: tipo, bytes };
  }
  const res = await (await repositorio()).guardarMarca({ nombre: r.data.nombre, logo, quitarLogo: formulario.get('quitarLogo') === 'si' }, version);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/', 'layout');
  redirect('/admin/marca?guardada=1');
}
