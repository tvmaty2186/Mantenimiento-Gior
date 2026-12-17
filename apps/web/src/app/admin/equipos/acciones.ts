'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { normalizarCodigoQr } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { repositorio, ESTADOS_EQUIPO, type EstadoEquipo } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { conParametros, volverSeguro } from '@/lib/volver';
import { erroresPorCampo, fechaOpcional, leer, textoOpcional } from '@/lib/validacion';

const esquema = z
  .object({
    localId: z.string().min(1, 'Elegí el local donde está el equipo.'),
    areaId: z.string().transform((v) => v || null),
    codigo: textoOpcional(30, 'Código'),
    nombre: z.string().trim().min(1, 'Ingresá el nombre del equipo.').max(120, 'Usá hasta 120 caracteres.'),
    tipoId: z.string().transform((v) => v || null),
    marca: textoOpcional(60, 'Marca'),
    modelo: textoOpcional(60, 'Modelo'),
    nroSerie: textoOpcional(80, 'Número de serie'),
    fechaInstalacion: fechaOpcional,
    garantiaHasta: fechaOpcional,
    ubicacionInterna: textoOpcional(120, 'Ubicación'),
    estado: z.enum(ESTADOS_EQUIPO as [EstadoEquipo, ...EstadoEquipo[]], { message: 'Elegí un estado.' }),
    notas: textoOpcional(2000, 'Notas'),
    activo: z.boolean(),
  })
  .superRefine((d, ctx) => {
    if (d.fechaInstalacion && d.garantiaHasta && d.garantiaHasta < d.fechaInstalacion) {
      ctx.addIssue({ code: 'custom', path: ['garantiaHasta'], message: 'La garantía no puede vencer antes de la instalación.' });
    }
  });

const CAMPOS = [
  'localId', 'areaId', 'codigo', 'nombre', 'tipoId', 'marca', 'modelo', 'nroSerie',
  'fechaInstalacion', 'garantiaHasta', 'ubicacionInterna', 'estado', 'notas',
] as const;

export interface EstadoFormulario {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
}

export async function guardarEquipo(_previo: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const r = esquema.safeParse({ ...leer(formulario, CAMPOS), activo: formulario.get('activo') === 'on' });
  if (!r.success) return { errores: erroresPorCampo(r.error), mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const version = id ? Number(formulario.get('version')) : null;
  const repo = await repositorio();
  const textoEtiqueta = id ? '' : String(formulario.get('etiqueta') ?? '').trim();
  const etiqueta = textoEtiqueta ? normalizarCodigoQr(textoEtiqueta) : null;
  if (textoEtiqueta && !etiqueta) return { errores: { etiqueta: textos.mensajes.etiquetaInvalida }, mensaje: 'Revisá los campos marcados.' };
  // Tipo de la lista (ADR 111): el equipo guarda su nombre.
  const { tipoId, ...resto } = r.data;
  const tipo = tipoId ? (await repo.tiposEquipo(empresa.id)).find((t) => t.id === tipoId)?.nombre : null;
  if (tipoId && !tipo) return { errores: { tipoId: 'Elegí un tipo de equipo de la lista.' }, mensaje: 'Revisá los campos marcados.' };
  const resultado = await repo.guardarEquipo(empresa.id, id, { ...resto, tipo: tipo ?? null }, version);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  if (!id && etiqueta) {
    const asignada = await repo.asignarQrEquipo(empresa.id, resultado.datos.id, etiqueta, 1);
    if (!asignada.ok) {
      revalidatePath('/admin/equipos');
      redirect(`/admin/equipos/${resultado.datos.id}?creado=1&etiqueta=error`);
    }
  }
  revalidatePath('/admin/equipos');
  revalidatePath('/admin/locales', 'layout');
  // Creado desde la lista de otra planilla (ADR 058): vuelve ahí con el equipo ya elegido.
  const volver = id ? null : volverSeguro(formulario.get('volver'));
  if (volver) redirect(conParametros(volver, { local: r.data.localId, equipoNuevo: resultado.datos.id }));
  if (!id) redirect(`/admin/equipos/${resultado.datos.id}?creado=1`);
  revalidatePath(`/admin/equipos/${id}`);
  return { ok: true };
}

const esquemaTraslado = z.object({
  localDestino: z.string().min(1, 'Elegí el local de destino.'),
  motivo: z.string().trim().min(3, 'Contá brevemente el motivo del traslado.').max(250, 'Usá hasta 250 caracteres.'),
});

export async function trasladarEquipo(_previo: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const r = esquemaTraslado.safeParse(leer(formulario, ['localDestino', 'motivo']));
  if (!r.success) return { errores: erroresPorCampo(r.error) };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const resultado = await repo.trasladarEquipo(empresa.id, id, r.data.localDestino, r.data.motivo, Number(formulario.get('version')));
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath(`/admin/equipos/${id}`);
  revalidatePath('/admin/equipos');
  revalidatePath('/admin/locales', 'layout');
  return { ok: true };
}

export async function asignarEtiqueta(_previo: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const generar = formulario.get('accion') === 'generar';
  const codigo = generar ? null : normalizarCodigoQr(String(formulario.get('codigo') ?? ''));
  if (!generar && !codigo) return { errores: { codigo: textos.mensajes.etiquetaInvalida } };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const resultado = await repo.asignarQrEquipo(empresa.id, id, codigo, Number(formulario.get('version')));
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  revalidatePath(`/admin/equipos/${id}`);
  redirect(`/admin/equipos/${id}?etiqueta=${generar ? 'generada' : 'asignada'}`);
}
