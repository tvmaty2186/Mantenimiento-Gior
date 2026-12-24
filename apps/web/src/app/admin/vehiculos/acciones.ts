'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { TIPOS_REGLA, leerKilometros } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { repositorio } from '@/lib/datos';
import type { Resultado, TeniaVehiculo } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { diaDe, esDia } from '@/lib/fechas';
import { erroresPorCampo, fechaOpcional, leer, textoOpcional } from '@/lib/validacion';

export interface EstadoVehiculos {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
}

const t = textos.vehiculos;
const RECARGAR = 'Recargá la página y volvé a intentar.';

function cerrar(r: Resultado, mensaje: string): EstadoVehiculos {
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath('/admin/vehiculos', 'layout');
  revalidatePath('/admin/tecnicos', 'layout');
  return { ok: true, mensaje };
}

const kilometros = z.string().transform((v, ctx) => {
  if (v.trim() === '') return null;
  const n = leerKilometros(v);
  if (n === null) {
    ctx.addIssue({ code: 'custom', message: 'Escribí solo los kilómetros: 99.640.' });
    return z.NEVER;
  }
  return n;
});

const esquemaVehiculo = z.object({
  nombre: z.string().trim().min(1, 'Escribí cómo le dicen.').max(40, 'Usá hasta 40 caracteres.'),
  patente: z
    .string()
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ''))
    .refine((v) => v === '' || (v.length >= 5 && v.length <= 10), 'Revisá la patente: AB123CD o ABC123.'),
  modelo: textoOpcional(60, 'Marca y modelo'),
  kilometros,
});

/** Agrega un vehículo o cambia uno que ya está (con su versión, para no pisar lo que cambió otro). */
export async function guardarVehiculo(_previo: EstadoVehiculos, formulario: FormData): Promise<EstadoVehiculos> {
  const r = esquemaVehiculo.safeParse(leer(formulario, ['nombre', 'patente', 'modelo', 'kilometros']));
  if (!r.success) return { errores: erroresPorCampo(r.error) };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const res = await (await repositorio()).guardarVehiculo(
    empresa.id,
    id,
    { ...r.data, nombre: r.data.nombre.replace(/\s+/g, ' '), patente: r.data.patente || null, activo: id === null || formulario.get('activo') === 'on' },
    id ? Number(formulario.get('version')) : null,
  );
  return cerrar(res, textos.mensajes.vehiculoGuardado);
}

/** Quién lo tenía ese día (y a esa hora), para completar la multa. */
export async function quienTenia(vehiculoId: string, fecha: string, hora: string): Promise<TeniaVehiculo[]> {
  const { empresa } = await contexto();
  if (!empresa || !vehiculoId || !esDia(fecha)) return [];
  return (await repositorio()).quienTeniaVehiculo(empresa.id, vehiculoId, fecha, /^\d{2}:\d{2}$/.test(hora) ? hora : null);
}

/** "185.000", "185.000,50" o "185000.50". */
const importe = z.string().trim().transform((v, ctx) => {
  if (v === '') return null;
  const limpio = v.replace(/^\$\s*/, '');
  const n = Number(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(limpio) ? limpio.replace(/\./g, '').replace(',', '.') : limpio.replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 999_999_999) {
    ctx.addIssue({ code: 'custom', message: 'Revisá el importe: 185.000.' });
    return z.NEVER;
  }
  return n;
});

const esquemaMulta = z.object({
  vehiculoId: z.string().min(1, 'Elegí el vehículo.'),
  fecha: z.string().refine(esDia, 'Escribí el día de la multa.').refine((v) => v <= diaDe(new Date()), 'Ese día todavía no llegó.'),
  hora: z.string().refine((v) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), 'Revisá la hora.').transform((v) => v || null),
  usuarioId: z.string().transform((v) => v || null),
  motivo: z.string().trim().min(1, 'Escribí el motivo.').max(120, 'Usá hasta 120 caracteres.'),
  lugar: textoOpcional(120, 'Lugar'),
  acta: textoOpcional(40, 'Número de acta'),
  importe,
  venceEl: fechaOpcional,
  pagadaEn: fechaOpcional,
});

export async function guardarMulta(_previo: EstadoVehiculos, formulario: FormData): Promise<EstadoVehiculos> {
  const r = esquemaMulta.safeParse(leer(formulario, Object.keys(esquemaMulta.shape)));
  if (!r.success) return { errores: erroresPorCampo(r.error) };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const res = await (await repositorio()).guardarMultaVehiculo(
    empresa.id, id, { ...r.data, anulada: formulario.get('anulada') === 'on' }, id ? Number(formulario.get('version')) : null,
  );
  return cerrar(res, t.multaGuardada);
}

export async function crearEvento(_previo: EstadoVehiculos, formulario: FormData): Promise<EstadoVehiculos> {
  const r = z
    .object({ titulo: z.string().trim().min(1, 'Escribí qué hay que hacer.').max(60, 'Usá hasta 60 caracteres.'), detalle: textoOpcional(300, 'Detalle'), venceEl: fechaOpcional })
    .safeParse(leer(formulario, ['titulo', 'detalle', 'venceEl']));
  if (!r.success) return { errores: erroresPorCampo(r.error) };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  return cerrar(await (await repositorio()).crearEventoVehiculo(empresa.id, String(formulario.get('vehiculoId') ?? ''), r.data), t.eventoCreado);
}

export async function cerrarEvento(eventoId: string, hecho: boolean): Promise<EstadoVehiculos> {
  if (!eventoId) return { mensaje: RECARGAR };
  return cerrar(await (await repositorio()).cerrarEventoVehiculo(eventoId, hecho === true), t.hecho);
}

const esquemaRegla = z
  .object({
    titulo: z.string().trim().min(1, 'Escribí qué hay que hacer.').max(60, 'Usá hasta 60 caracteres.'),
    tipo: z.enum(TIPOS_REGLA, 'Elegí cuándo toca.'),
    valor: z.string(),
    avisoAntes: z.string(),
    vehiculoId: z.string().transform((v) => v || null),
  })
  .transform((d, ctx) => {
    const meses = d.tipo === 'cada_meses';
    const valor = leerKilometros(d.valor);
    const avisoAntes = d.avisoAntes.trim() === '' ? 0 : leerKilometros(d.avisoAntes);
    if (valor === null || (meses ? valor < 1 || valor > 120 : valor < 100)) {
      ctx.addIssue({ code: 'custom', path: ['valor'], message: meses ? 'Escribí de 1 a 120 meses.' : 'Escribí los kilómetros: 10.000.' });
    }
    if (avisoAntes === null || (meses ? avisoAntes > 180 : valor !== null && avisoAntes >= valor)) {
      ctx.addIssue({ code: 'custom', path: ['avisoAntes'], message: meses ? 'Hasta 180 días antes.' : 'Tiene que ser menos que los kilómetros.' });
    }
    return { ...d, valor: valor ?? 0, avisoAntes: avisoAntes ?? 0 };
  });

export async function guardarRegla(_previo: EstadoVehiculos, formulario: FormData): Promise<EstadoVehiculos> {
  const r = esquemaRegla.safeParse(leer(formulario, ['titulo', 'tipo', 'valor', 'avisoAntes', 'vehiculoId']));
  if (!r.success) return { errores: erroresPorCampo(r.error) };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const res = await (await repositorio()).guardarReglaVehiculo(
    empresa.id, id, { ...r.data, activo: id === null || formulario.get('activo') === 'on' }, id ? Number(formulario.get('version')) : null,
  );
  return cerrar(res, t.eventoGuardado);
}
