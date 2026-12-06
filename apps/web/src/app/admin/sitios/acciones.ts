'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { TIPOS_SITIO, type TipoSitio } from '@gior/shared';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

export interface EstadoSitio {
  mensaje?: string;
  /** Alta desde la lista de otra planilla (ventana "Nuevo sitio"): se queda ahí con el sitio elegido. */
  creado?: { id: string; nombre: string };
  errores?: Record<string, string>;
}

const coordenada = (min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = Number(v.replace(',', '.'));
      if (v === '' || !Number.isFinite(n) || n < min || n > max) {
        ctx.addIssue({ code: 'custom', message: `Poné un número entre ${min} y ${max}.` });
        return z.NEVER;
      }
      return Math.round(n * 1e6) / 1e6;
    });

const esquema = z.object({
  nombre: z.string().trim().min(1, 'Poné el nombre del sitio.').max(80, 'Usá hasta 80 caracteres.'),
  tipos: z.array(z.enum(TIPOS_SITIO as unknown as [TipoSitio, ...TipoSitio[]])).min(1, 'Elegí al menos un tipo.'),
  direccion: textoOpcional(200, 'Dirección'),
  lat: coordenada(-90, 90),
  lng: coordenada(-180, 180),
  radioM: z.coerce.number({ message: 'Poné un número.' }).int('Usá un número entero.').min(20, 'Mínimo 20 m.').max(2000, 'Máximo 2000 m.'),
});

export async function guardarSitio(_previo: EstadoSitio, formulario: FormData): Promise<EstadoSitio> {
  const r = esquema.safeParse({
    ...leer(formulario, ['nombre', 'direccion', 'lat', 'lng', 'radioM']),
    tipos: formulario.getAll('tipos').map(String),
  });
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const version = id ? Number(formulario.get('version')) : null;
  const repo = await repositorio();
  const res = await repo.guardarSitio(empresa.id, id, { ...r.data, activo: formulario.get('activo') === 'si' }, version);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/sitios');
  if (!id && formulario.get('enVentana') === 'si') return { creado: { id: res.datos.id, nombre: r.data.nombre } };
  redirect('/admin/sitios?guardado=1');
}
