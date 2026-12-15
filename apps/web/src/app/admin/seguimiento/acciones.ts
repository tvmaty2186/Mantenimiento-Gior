'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { repositorio, modoDemo } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { erroresPorCampo, leer } from '@/lib/validacion';
import { textos } from '@gior/ui';

export interface EstadoSeguimiento {
  mensaje?: string;
  exito?: string;
  aviso?: string;
  errores?: Record<string, string>;
}

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Poné una hora (HH:MM).');

const esquemaConfig = z.object({
  intervaloSeg: z.coerce.number({ message: 'Poné un número.' }).int('Usá un número entero.').min(30, 'Mínimo 30 s.').max(120, 'Máximo 120 s (2 minutos).'),
  distanciaM: z.coerce.number({ message: 'Poné un número.' }).int('Usá un número entero.').min(10, 'Mínimo 10 m.').max(1000, 'Máximo 1000 m.'),
  distanciaMinimaM: z.coerce.number({ message: 'Poné un número.' }).int('Usá un número entero.').min(10, 'Mínimo 10 m.').max(500, 'Máximo 500 m.'),
  dias: z.array(z.coerce.number().int().min(1).max(7)).min(1, 'Elegí al menos un día.'),
  horaDesde: hora,
  horaHasta: hora,
});

export async function guardarConfigSeguimiento(_previo: EstadoSeguimiento, formulario: FormData): Promise<EstadoSeguimiento> {
  const r = esquemaConfig.safeParse({
    ...leer(formulario, ['intervaloSeg', 'distanciaM', 'distanciaMinimaM', 'horaDesde', 'horaHasta']),
    dias: formulario.getAll('dias').map(String),
  });
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const v = String(formulario.get('version') ?? '');
  const repo = await repositorio();
  const res = await repo.guardarConfigSeguimiento(
    empresa.id,
    { ...r.data, dias: [...new Set(r.data.dias)].sort(), activo: formulario.get('activo') === 'si' },
    v === '' ? null : Number(v),
  );
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/seguimiento');
  redirect('/admin/seguimiento?configurado=1');
}

/** Solo en la demo: hace de cuenta que el celular del técnico llegó a un lugar (para probar los avisos). */
export async function simularLlegada(_previo: EstadoSeguimiento, formulario: FormData): Promise<EstadoSeguimiento> {
  if (!modoDemo()) return { mensaje: 'Solo se puede simular en el modo demo.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const tecnicoId = String(formulario.get('tecnicoId') ?? '');
  const [lat, lng] = String(formulario.get('lugar') ?? '').split(',').map(Number);
  if (!tecnicoId) return { errores: { tecnicoId: 'Elegí el técnico.' } };
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { errores: { lugar: 'Elegí el lugar.' } };
  const repo = await repositorio();
  const res = await repo.registrarPosicion(empresa.id, { lat: lat!, lng: lng!, precisionM: 10, origen: 'accion', simulada: false }, tecnicoId);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin', 'layout');
  const avisos = res.datos.avisos;
  return {
    exito: avisos > 0 ? `Listo. Se avisó de ${avisos} ${avisos === 1 ? 'entrega' : 'entregas'}.` : 'Listo. Se registró la posición.',
  };
}

/** Le pide la ubicación al celular del técnico (ADR 095). */
export async function pedirUbicacion(_previo: EstadoSeguimiento, formulario: FormData): Promise<EstadoSeguimiento> {
  const tecnicoId = String(formulario.get('tecnicoId') ?? '');
  if (!tecnicoId) return { errores: { tecnicoId: textos.mensajes.elegiTecnicoUbicacion } };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const res = await repo.pedirUbicacion(empresa.id, tecnicoId);
  if (!res.ok) return { mensaje: res.mensaje };
  revalidatePath('/admin/seguimiento');
  return res.datos.sinCelular ? { aviso: textos.mensajes.ubicacionSinCelular } : { exito: textos.mensajes.ubicacionPedida };
}
