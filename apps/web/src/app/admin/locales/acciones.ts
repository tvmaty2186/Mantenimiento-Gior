'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { conParametros, volverSeguro } from '@/lib/volver';
import { z } from 'zod';
import { cuitValido, limpiarCuit } from '@gior/shared';
import { modoDemo, repositorio, type Resultado } from '@/lib/datos';
import { ubicarDireccion } from '@/lib/ubicar';
import { contexto } from '@/lib/contexto';
import { decimalOpcional, erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

const esquema = z
  .object({
    nombre: z.string().trim().min(1, 'Ingresá el nombre del local.').max(120, 'Usá hasta 120 caracteres.'),
    codigo: textoOpcional(30, 'Código'),
    direccion: textoOpcional(250, 'Dirección'),
    telefono: textoOpcional(40, 'Teléfono'),
    horario: textoOpcional(120, 'Horario'),
    lat: decimalOpcional(-90, 90, 'La latitud va de -90 a 90 (por ejemplo, -34.6037).'),
    lng: decimalOpcional(-180, 180, 'La longitud va de -180 a 180 (por ejemplo, -58.3816).'),
    radioM: z.coerce
      .number({ invalid_type_error: 'Ingresá un número de metros.' })
      .int('Ingresá un número entero de metros.')
      .min(20, 'El radio mínimo es 20 m.')
      .max(2000, 'El radio máximo es 2000 m.'),
    activo: z.boolean(),
    marca: textoOpcional(60, 'Marca'),
    localidad: textoOpcional(80, 'Localidad'),
    razonSocial: textoOpcional(120, 'Razón social'),
    cuit: z
      .string()
      .transform((t) => limpiarCuit(t) || null)
      .refine((c) => c === null || cuitValido(c), 'El CUIT no es válido: son 11 números y el último es el verificador.'),
  })
  .superRefine((d, ctx) => {
    if ((d.lat === null) !== (d.lng === null)) {
      ctx.addIssue({ code: 'custom', path: [d.lat === null ? 'lat' : 'lng'], message: 'Completá latitud y longitud, o dejá las dos vacías.' });
    }
  });

export interface EstadoFormularioLocal {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
}

export async function guardarLocal(_previo: EstadoFormularioLocal, formulario: FormData): Promise<EstadoFormularioLocal> {
  const r = esquema.safeParse({
    ...leer(formulario, ['nombre', 'codigo', 'direccion', 'telefono', 'horario', 'lat', 'lng', 'radioM', 'marca', 'localidad', 'razonSocial', 'cuit']),
    activo: formulario.get('activo') === 'on',
  });
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };

  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const version = id ? Number(formulario.get('version')) : null;
  const datos = { ...r.data };
  // Sin coordenadas y con dirección: se buscan por la dirección y quedan provisorias (ADR 087).
  if (datos.lat === null && datos.direccion && !modoDemo()) {
    const p = await ubicarDireccion(datos.direccion, datos.localidad);
    if (p) Object.assign(datos, p);
  }
  const repo = await repositorio();
  const resultado = await repo.guardarLocal(empresa.id, id, datos, version);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath('/admin/locales');
  // Creado desde la lista de otra planilla (ADR 058): vuelve ahí con el local ya elegido.
  const volver = id ? null : volverSeguro(formulario.get('volver'));
  if (volver) redirect(conParametros(volver, { local: resultado.datos.id }));
  if (!id) redirect(`/admin/locales/${resultado.datos.id}?creado=1`);
  revalidatePath(`/admin/locales/${id}`);
  return { ok: true };
}

export async function validarUbicacion(id: string, version: number): Promise<Resultado> {
  const { empresa } = await contexto();
  if (!empresa) return { ok: false, codigo: 'error', mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const r = await repo.validarUbicacion(empresa.id, id, version);
  if (r.ok) revalidatePath(`/admin/locales/${id}`);
  return r;
}

/** Suma o quita este local de los que una persona tiene a cargo (encargado, supervisor regional…; ADR 088). */
export async function cambiarPersonalLocal(localId: string, membresiaId: string, asignar: boolean): Promise<Resultado> {
  const { empresa } = await contexto();
  if (!empresa) return { ok: false, codigo: 'error', mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const persona = (await repo.usuariosEmpresa(empresa.id)).find((u) => u.membresiaId === membresiaId);
  if (!persona) return { ok: false, codigo: 'error', mensaje: 'No encontramos a esa persona.' };
  const locales = asignar ? [...new Set([...persona.locales, localId])] : persona.locales.filter((l) => l !== localId);
  const r = await repo.guardarMembresia(empresa.id, membresiaId, { rolId: persona.rolId, locales, activo: persona.activo }, persona.version);
  if (r.ok) {
    revalidatePath(`/admin/locales/${localId}`);
    revalidatePath('/admin/personal');
  }
  return r.ok ? { ok: true } : r;
}
