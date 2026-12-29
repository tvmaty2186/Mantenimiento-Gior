'use server';

import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import {
  TAMANO_MAXIMO_ARCHIVO,
  TIPOS_ARCHIVO,
  TIPOS_ATENCION,
  detectarTipoArchivo,
  nombreArchivoSeguro,
  puede,
  unirFechaHora,
  validarRespuesta,
  type Valores,
} from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { repositorio, PRIORIDADES_ORDEN, type EstadoOrden, type PrioridadOrden } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { desdeEntradaFechaHora, diaDe } from '@/lib/fechas';
import { erroresPorCampo, leer, textoOpcional } from '@/lib/validacion';

const fechaHoraOpcional = z.string().transform((v, ctx) => {
  const r = desdeEntradaFechaHora(v);
  if (r === undefined) {
    ctx.addIssue({ code: 'custom', message: 'Ingresá una fecha y hora válidas.' });
    return z.NEVER;
  }
  return r;
});

const esquemaDatos = z
  .object({
    titulo: z.string().trim().min(1, 'Contá en pocas palabras qué hay que hacer.').max(120, 'Usá hasta 120 caracteres.'),
    descripcion: textoOpcional(4000, 'Descripción'),
    prioridad: z.enum(PRIORIDADES_ORDEN as [PrioridadOrden, ...PrioridadOrden[]], { message: 'Elegí la prioridad.' }),
    areaId: z.string().transform((v) => v || null),
    atencion: z.enum(TIPOS_ATENCION).catch('programada'),
    programadaPara: fechaHoraOpcional,
    venceEn: fechaHoraOpcional,
  })
  .superRefine((d, ctx) => {
    if (d.programadaPara && d.venceEn && d.venceEn < d.programadaPara) {
      ctx.addIssue({ code: 'custom', path: ['venceEn'], message: 'El vencimiento no puede ser antes de la fecha programada.' });
    }
    // A la guardia es para ahora: con otra fecha se contradice (ADR 158).
    if (d.atencion === 'inmediata' && d.programadaPara && diaDe(d.programadaPara) > diaDe(new Date())) {
      ctx.addIssue({ code: 'custom', path: ['programadaPara'], message: textos.mensajes.guardiaEsHoy });
    }
  });

const CAMPOS = ['titulo', 'descripcion', 'prioridad', 'areaId', 'atencion', 'venceEn'] as const;

/**
 * Datos de la OT del formulario. La fecha y la hora programadas vienen en dos campos (ADR 133):
 * sin hora, la OT queda a las 00:00 de ese día ("sin hora"). Hora sin fecha: error en la hora.
 */
function leerDatos(formulario: FormData) {
  const dia = String(formulario.get('programadaFecha') ?? '');
  const hora = String(formulario.get('programadaHora') ?? '');
  const unido = unirFechaHora(dia, hora);
  const errores: Record<string, string> = {};
  if (unido === undefined) {
    if (!dia.trim()) errores.programadaHora = 'Para poner hora, elegí también la fecha.';
    else errores.programadaPara = 'Ingresá una fecha válida.';
  }
  const r = esquemaDatos.safeParse({ ...leer(formulario, CAMPOS), programadaPara: unido ?? '' });
  return { r, errores: { ...(r.success ? {} : erroresPorCampo(r.error)), ...errores }, conFecha: !!unido };
}

export interface EstadoAccion {
  ok?: boolean;
  mensaje?: string;
  errores?: Record<string, string>;
}

const rutas = (id?: string) => {
  revalidatePath('/admin/ordenes');
  if (id) revalidatePath(`/admin/ordenes/${id}`);
};

export async function crearOrden(_previo: EstadoAccion, formulario: FormData): Promise<EstadoAccion> {
  const localId = String(formulario.get('localId') ?? '');
  const { r, errores, conFecha } = leerDatos(formulario);
  const { empresa, permisos } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const equipos = formulario.getAll('equipos').map(String).filter(Boolean);
  const formularios = formulario.getAll('formularios').map(String).filter(Boolean);
  const tecnicos = formulario.getAll('tecnicos').map(String).filter(Boolean);
  // Obligatorios en Nueva OT (ADR 133): local, formulario y fecha. El técnico puede quedar para después (ADR 165).
  if (!localId) errores.localId = 'Elegí el local.';
  if (formularios.length === 0) errores.formularios = 'Elegí al menos un formulario.';
  if (!conFecha && !errores.programadaPara && !errores.programadaHora) errores.programadaPara = 'Elegí la fecha.';
  const repo = await repositorio();
  if (!r.success || Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const resultado = await repo.crearOrden(empresa.id, localId, r.data, equipos, formularios);
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  const id = resultado.datos.id;
  // Técnicos elegidos al crear (el primero queda como principal). Si no se puede, la OT queda creada igual.
  let creada = '1';
  const nueva = puede(permisos, 'ordenes.asignar', 'locales_asignados') ? await repo.orden(empresa.id, id) : null;
  if (tecnicos.length && nueva) {
    const a = await repo.asignarTecnicos(empresa.id, id, tecnicos, tecnicos[0]!, nueva.version);
    if (!a.ok) creada = 'sin-asignar';
  } else if (nueva?.estado === 'nueva') {
    // En despacho automático ya la asignó el sistema; si no, queda para asignar (ADR 165).
    creada = 'para-asignar';
  }
  rutas();
  redirect(`/admin/ordenes/${id}?creada=${creada}`);
}

export async function guardarOrden(_previo: EstadoAccion, formulario: FormData): Promise<EstadoAccion> {
  const { r, errores } = leerDatos(formulario);
  if (!r.success || Object.keys(errores).length > 0) return { errores, mensaje: 'Revisá los campos marcados.' };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const resultado = await repo.guardarOrden(empresa.id, id, r.data, Number(formulario.get('version')));
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  rutas(id);
  return { ok: true };
}

export async function asignarTecnicos(_previo: EstadoAccion, formulario: FormData): Promise<EstadoAccion> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const tecnicos = formulario.getAll('tecnicos').map(String).filter(Boolean);
  const principal = String(formulario.get('principal') ?? '') || null;
  const repo = await repositorio();
  const resultado = await repo.asignarTecnicos(
    empresa.id,
    id,
    tecnicos,
    principal && tecnicos.includes(principal) ? principal : null,
    Number(formulario.get('version')),
  );
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  rutas(id);
  return { ok: true };
}

/** Asigna, cambia o quita (sin proveedor elegido) el proveedor de la OT (ADR 164). */
export async function asignarProveedor(_previo: EstadoAccion, formulario: FormData): Promise<EstadoAccion> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const quitar = formulario.get('quitar') === '1';
  const proveedor = quitar ? null : String(formulario.get('proveedor') ?? '') || null;
  if (!quitar && !proveedor) return { errores: { proveedor: 'Elegí el proveedor.' } };
  const motivo = quitar ? '' : String(formulario.get('motivo') ?? '').trim();
  if (motivo.length > 300) return { errores: { motivo: 'Usá hasta 300 caracteres.' } };
  const repo = await repositorio();
  const r = await repo.asignarProveedor(empresa.id, id, proveedor, motivo || null, Number(formulario.get('version')));
  if (!r.ok) return { mensaje: r.mensaje };
  rutas(id);
  return { ok: true, mensaje: proveedor ? textos.proveedores.asignado : textos.proveedores.quitado };
}

/** El proveedor terminó (ADR 164): la OT queda finalizada, para validar. */
export async function terminarProveedor(_previo: EstadoAccion, formulario: FormData): Promise<EstadoAccion> {
  const comentario = String(formulario.get('comentario') ?? '').trim();
  if (comentario.length < 3) return { errores: { comentario: 'Contá qué se hizo (al menos 3 letras).' } };
  if (comentario.length > 400) return { errores: { comentario: 'Usá hasta 400 caracteres.' } };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const r = await repo.terminarProveedor(empresa.id, id, comentario, Number(formulario.get('version')));
  if (!r.ok) return { mensaje: r.mensaje };
  rutas(id);
  redirect(`/admin/ordenes/${id}?estado=finalizada`);
}

const ESTADOS_PANEL: EstadoOrden[] = ['validada', 'devuelta', 'cancelada'];

/** Desde el panel solo se valida, se devuelve o se cancela; ejecutar es de la app (con ubicación). */
export async function cambiarEstado(_previo: EstadoAccion, formulario: FormData): Promise<EstadoAccion> {
  const estado = String(formulario.get('estado')) as EstadoOrden;
  if (!ESTADOS_PANEL.includes(estado)) return { mensaje: 'Este cambio de estado no está permitido.' };
  const motivo = String(formulario.get('motivo') ?? '').trim();
  if (estado !== 'validada' && motivo.length < 3) return { errores: { motivo: 'Contá el motivo (al menos 3 letras).' } };
  if (motivo.length > 500) return { errores: { motivo: 'Usá hasta 500 caracteres.' } };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const resultado = await repo.cambiarEstadoOrden(empresa.id, id, estado, motivo || null, Number(formulario.get('version')));
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  rutas(id);
  // Las acciones cambian según el estado: el aviso se muestra arriba de la página.
  redirect(`/admin/ordenes/${id}?estado=${estado}`);
}

export async function comentar(_previo: EstadoAccion, formulario: FormData): Promise<EstadoAccion> {
  const texto = String(formulario.get('texto') ?? '').trim();
  if (texto.length === 0) return { errores: { texto: 'Escribí el comentario.' } };
  if (texto.length > 2000) return { errores: { texto: 'Usá hasta 2000 caracteres.' } };
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  const resultado = await repo.comentarOrden(empresa.id, id, texto, formulario.get('interno') === 'on');
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  rutas(id);
  return { ok: true };
}

/**
 * Guarda el borrador o envía la respuesta de un formulario de la OT.
 * Se valida con @gior/shared (misma regla que la app, ADR 013) contra la versión fijada en la OT.
 */
export async function guardarRespuesta(
  ordenId: string,
  otFormularioId: string,
  valores: Valores,
  enviar: boolean,
  version: number | null,
): Promise<EstadoAccion> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  const formulario = (await repo.formulariosOrden(empresa.id, ordenId)).find((f) => f.id === otFormularioId);
  if (!formulario) return { mensaje: 'No tenés permiso para completar este formulario.' };
  const r = validarRespuesta(formulario.definicion, valores ?? {}, enviar ? 'enviar' : 'borrador');
  if (!r.ok) return { errores: r.errores, mensaje: textos.mensajes.corregirRespuesta };
  const resultado = await repo.guardarRespuesta(
    empresa.id,
    otFormularioId,
    { valores: r.valores, noConforme: r.noConforme, camposNoConformes: r.camposNoConformes },
    enviar,
    version,
  );
  if (!resultado.ok) return { mensaje: resultado.mensaje };
  if (enviar) {
    // La recorrida se hace entera desde el panel: con todo enviado se termina sola (ADR 158). Si no se puede,
    // queda en curso y la ficha muestra "Terminar recorrida".
    const orden = await repo.orden(empresa.id, ordenId);
    const formularios = orden?.origen === 'recorrida' ? await repo.formulariosOrden(empresa.id, ordenId) : [];
    if (orden && orden.origen === 'recorrida' && orden.estado === 'en_curso' && formularios.every((f) => f.respuesta?.estado === 'enviada')) {
      const t = await repo.cambiarEstadoOrden(empresa.id, ordenId, 'finalizada', null, orden.version);
      if (t.ok) {
        rutas(ordenId);
        redirect(`/admin/ordenes/${ordenId}?recorrida=1`);
      }
    }
  }
  rutas(ordenId);
  if (enviar) redirect(`/admin/ordenes/${ordenId}?formulario=1`);
  redirect(`/admin/ordenes/${ordenId}/formularios/${encodeURIComponent(otFormularioId)}?guardado=1`);
}

/**
 * Foto, archivo o firma de un formulario completado desde el panel (ADR 098): se sube a Storage como archivo de
 * la OT (mismo camino que la app, ADR 055) y vuelve el adjunto para guardarlo en la respuesta.
 */
export async function subirAdjuntoFormulario(
  ordenId: string,
  formulario: FormData,
): Promise<{ adjunto_id: string; nombre: string } | { mensaje: string }> {
  const archivo = formulario.get('archivo');
  if (!(archivo instanceof File) || archivo.size === 0) return { mensaje: textos.mensajes.elegiArchivoSubir };
  if (archivo.size > TAMANO_MAXIMO_ARCHIVO) return { mensaje: textos.mensajes.archivoMuyGrande };
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const nombre = nombreArchivoSeguro(archivo.name);
  const tipoMime = detectarTipoArchivo(bytes, nombre);
  if (!tipoMime) return { mensaje: textos.mensajes.archivoNoPermitido };
  const soloImagen = formulario.get('soloImagen') === 'si';
  if (soloImagen && !tipoMime.startsWith('image/')) return { mensaje: textos.mensajes.fotoNoImagen };
  const extensiones = String(formulario.get('extensiones') ?? '').split(',').filter(Boolean);
  if (extensiones.length > 0) {
    const ext = TIPOS_ARCHIVO[tipoMime];
    const vale = ext === 'webp' ? extensiones.includes('jpg') || extensiones.includes('png') : extensiones.includes(ext);
    if (!vale) return { mensaje: textos.mensajes.archivoTipoCampo };
  }
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const r = await (await repositorio()).subirArchivo(empresa.id, 'orden', ordenId, {
    nombre,
    tipoMime,
    bytes,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
  if (!r.ok) return { mensaje: r.mensaje };
  return { adjunto_id: r.datos.id, nombre };
}

/**
 * Carga un equipo en el local de la OT desde la pregunta "Equipos del local" de una recorrida (ADR 114),
 * para elegirlo enseguida como fuera de servicio. El permiso equipos.crear lo controla la base.
 */
export async function cargarEquipoRecorrida(
  ordenId: string,
  nombre: string,
  tipo: string | null,
): Promise<{ id: string; codigo: string } | { error: string }> {
  const { empresa } = await contexto();
  if (!empresa) return { error: 'Elegí una empresa.' };
  const limpio = (nombre ?? '').trim().slice(0, 120);
  if (limpio.length < 2) return { error: textos.mensajes.escribiNombreEquipo };
  const repo = await repositorio();
  const orden = await repo.orden(empresa.id, ordenId);
  if (!orden) return { error: 'No tenés permiso para cargar equipos en este local.' };
  const r = await repo.guardarEquipo(
    empresa.id,
    null,
    {
      localId: orden.localId,
      areaId: null,
      codigo: null,
      nombre: limpio,
      tipo: tipo?.trim() || null,
      marca: null,
      modelo: null,
      nroSerie: null,
      fechaInstalacion: null,
      garantiaHasta: null,
      ubicacionInterna: null,
      estado: 'operativo',
      notas: null,
      activo: true,
    },
    null,
  );
  if (!r.ok) return { error: r.mensaje };
  const equipo = await repo.equipo(empresa.id, r.datos.id);
  revalidatePath('/admin/equipos');
  return { id: r.datos.id, codigo: equipo?.codigo ?? '' };
}

/** Quien empezó una recorrida sin terminar la elimina: queda cancelada y se descarta el borrador (ADR 115). */
export async function eliminarRecorrida(ordenId: string, version: number): Promise<{ mensaje: string } | undefined> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const r = await (await repositorio()).eliminarRecorrida(empresa.id, ordenId, version);
  if (!r.ok) return { mensaje: r.mensaje };
  rutas(ordenId);
  redirect(`/admin/ordenes/${ordenId}?recorridaEliminada=1`);
}

/** Termina una recorrida que quedó en curso con todo enviado (ADR 158). La base controla que sea de quien la hizo. */
export async function terminarRecorrida(_previo: EstadoAccion, formulario: FormData): Promise<EstadoAccion> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const repo = await repositorio();
  if ((await repo.orden(empresa.id, id))?.origen !== 'recorrida') return { mensaje: 'Este cambio de estado no está permitido.' };
  const r = await repo.cambiarEstadoOrden(empresa.id, id, 'finalizada', null, Number(formulario.get('version')));
  if (!r.ok) return { mensaje: r.mensaje };
  rutas(id);
  redirect(`/admin/ordenes/${id}?recorrida=1`);
}

/** Suma tickets abiertos del local a una OT que todavía no empezó (ADR 118). */
export async function sumarTicketsAOrden(_previo: EstadoAccion, formulario: FormData): Promise<EstadoAccion> {
  const { empresa } = await contexto();
  if (!empresa) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id'));
  const tickets = formulario.getAll('tickets').map(String).filter(Boolean);
  if (tickets.length === 0) return { errores: { tickets: 'Elegí al menos un ticket.' } };
  const r = await (await repositorio()).sumarTicketsAOt(empresa.id, tickets, id);
  if (!r.ok) return { mensaje: r.mensaje };
  rutas(id);
  revalidatePath('/admin/tickets');
  for (const t of tickets) revalidatePath(`/admin/tickets/${t}`);
  redirect(`/admin/ordenes/${id}?sumados=1`);
}
