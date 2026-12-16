'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { EntidadArchivo, TipoEliminable } from '@/lib/datos/tipos';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

/** Lista a la que vuelve después de eliminar (ADR 105). */
const LISTA: Record<TipoEliminable, string> = {
  plan: '/admin/planes',
  equipo: '/admin/equipos',
  articulo: '/admin/stock',
  documento: '/admin/documentos',
  formulario: '/admin/formularios',
};

/** Borra de verdad algo que nunca se usó. Si ya se usó, la base lo impide y vuelve el aviso. */
export async function eliminarSinUso(tipo: TipoEliminable, id: string): Promise<{ mensaje: string } | void> {
  if (!(tipo in LISTA)) return { mensaje: 'No se puede eliminar eso.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const r = await (await repositorio()).eliminarSinUso(empresa.id, tipo, id);
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath(LISTA[tipo]);
  redirect(`${LISTA[tipo]}?eliminado=1`);
}

const FICHA: Partial<Record<EntidadArchivo, string>> = {
  documento: '/admin/documentos/',
  ticket: '/admin/tickets/',
  orden: '/admin/ordenes/',
  solicitud: '/admin/solicitudes/',
};

/** Saca un archivo subido por error y vuelve a la ficha. */
export async function quitarArchivo(entidad: EntidadArchivo, entidadId: string, archivoId: string, portal = false): Promise<{ mensaje: string } | void> {
  const base = entidad === 'ticket' && portal ? '/local/tickets/' : FICHA[entidad];
  if (!base) return { mensaje: 'No se puede quitar acá.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const r = await (await repositorio()).quitarArchivo(empresa.id, archivoId);
  if (!r.ok) return { mensaje: r.mensaje };
  const ruta = `${base}${encodeURIComponent(entidadId)}`;
  revalidatePath(ruta);
  redirect(`${ruta}?quitado=1#archivos`);
}
