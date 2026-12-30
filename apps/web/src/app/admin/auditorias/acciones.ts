'use server';

import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { detectarTipoArchivo, TAMANO_MAXIMO_ARCHIVO } from '@gior/shared';
import { textos } from '@gior/ui';
import { ESTADOS_HERR_AUDITADA, SITUACIONES_AUDITADA, repositorio, type EstadoHerrAuditada, type SituacionAuditada } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { desdeEntradaFechaHora } from '@/lib/fechas';

/** Acciones de las auditorías de herramientas (ADR 041). Las reglas de verdad están en la base. */
export interface EstadoAuditoriaForm {
  mensaje?: string;
  errores?: Record<string, string>;
  ok?: boolean;
}

const REVISA = 'Revisá los campos marcados.';

async function empresaId() {
  const { empresa } = await contexto();
  return empresa?.id ?? null;
}

const numero = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? ''));
  return String(v ?? '') !== '' && Number.isFinite(n) ? n : null;
};

export async function crearAuditoria(_previo: EstadoAuditoriaForm, formulario: FormData): Promise<EstadoAuditoriaForm> {
  const errores: Record<string, string> = {};
  const tecnicos = formulario.getAll('tecnicos').map(String).filter(Boolean);
  const vence = desdeEntradaFechaHora(String(formulario.get('vence') ?? ''));
  const mensaje = String(formulario.get('mensaje') ?? '').trim();
  if (tecnicos.length === 0) errores.tecnicos = textos.mensajes.elegiTecnicos;
  if (!vence) errores.vence = 'Ingresá una fecha y hora válidas.';
  else if (new Date(vence).getTime() < Date.now() + 24 * 3600_000) errores.vence = textos.mensajes.plazoMinimo;
  if (mensaje.length > 300) errores.mensaje = 'Usá hasta 300 caracteres.';
  if (Object.keys(errores).length > 0) return { errores, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const r = await (await repositorio()).crearAuditoria(emp, {
    tecnicos,
    venceEn: vence!,
    mensaje: mensaje || null,
  });
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath('/admin/auditorias');
  redirect(`/admin/auditorias/${encodeURIComponent(r.datos.id)}?creada=1`);
}

/** Guarda una herramienta de la auditoría. Si viene una foto, primero la sube (una por vez, para no pasar el límite). */
export async function responderItem(
  respuestaId: string,
  itemId: string,
  _previo: EstadoAuditoriaForm,
  formulario: FormData,
): Promise<EstadoAuditoriaForm> {
  const version = Number(formulario.get('version'));
  const errores: Record<string, string> = {};
  const estado = String(formulario.get('estado') ?? '');
  const situacion = String(formulario.get('situacion') ?? '');
  const prestadaA = String(formulario.get('prestadaA') ?? '') || null;
  if (!(ESTADOS_HERR_AUDITADA as readonly string[]).includes(estado)) errores.estado = 'Elegí cómo está la herramienta.';
  if (!(SITUACIONES_AUDITADA as readonly string[]).includes(situacion)) errores.situacion = 'Elegí si la tenés, la perdiste o la prestaste.';
  if (situacion === 'prestada' && !prestadaA) errores.prestadaA = 'Elegí a qué técnico se la prestaste.';
  const foto = formulario.get('foto');
  const hayFoto = foto instanceof File && foto.size > 0;
  if (hayFoto && foto.size > TAMANO_MAXIMO_ARCHIVO) errores.foto = textos.mensajes.fotoPesada;
  if (!hayFoto && situacion !== 'perdida' && formulario.get('tieneFoto') !== 'si') errores.foto = 'Sacale una foto a la herramienta.';
  if (Object.keys(errores).length > 0) return { errores, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  let fotoId: string | null = null;
  if (hayFoto) {
    const bytes = new Uint8Array(await foto.arrayBuffer());
    const tipoMime = detectarTipoArchivo(bytes, foto.name);
    if (!tipoMime?.startsWith('image/')) return { errores: { foto: textos.mensajes.fotoNoImagen }, mensaje: REVISA };
    const ext = tipoMime === 'image/png' ? 'png' : tipoMime === 'image/webp' ? 'webp' : 'jpg';
    const subida = await repo.subirArchivo(emp, 'auditoria_item', itemId, {
      nombre: `foto-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${ext}`,
      tipoMime,
      bytes,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    });
    if (!subida.ok) return { mensaje: subida.mensaje };
    fotoId = subida.datos.id;
  }
  const r = await repo.responderItemAuditoria(
    emp,
    itemId,
    {
      estado: estado as EstadoHerrAuditada,
      situacion: situacion as SituacionAuditada,
      prestadaA: situacion === 'prestada' ? prestadaA : null,
      fotoId,
      lat: numero(formulario.get('lat')),
      lng: numero(formulario.get('lng')),
    },
    version,
  );
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath(`/admin/auditorias/respuesta/${respuestaId}`);
  return { ok: true };
}

export async function agregarItem(respuestaId: string, _previo: EstadoAuditoriaForm, formulario: FormData): Promise<EstadoAuditoriaForm> {
  const descripcion = String(formulario.get('descripcion') ?? '').trim();
  const modalidad = String(formulario.get('modalidad') ?? '');
  const errores: Record<string, string> = {};
  if (descripcion.length < 2) errores.descripcion = 'Escribí qué herramienta es.';
  if (descripcion.length > 120) errores.descripcion = 'Usá hasta 120 caracteres.';
  if (modalidad !== 'asignacion' && modalidad !== 'prestamo') errores.modalidad = 'Elegí si es asignada o prestada.';
  if (Object.keys(errores).length > 0) return { errores, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const r = await (await repositorio()).agregarItemAuditoria(emp, respuestaId, descripcion, modalidad as 'asignacion' | 'prestamo');
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath(`/admin/auditorias/respuesta/${respuestaId}`);
  redirect(`/admin/auditorias/respuesta/${encodeURIComponent(respuestaId)}#item-${encodeURIComponent(r.datos.id)}`);
}

export async function quitarItem(respuestaId: string, itemId: string): Promise<EstadoAuditoriaForm> {
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const r = await (await repositorio()).quitarItemAuditoria(emp, itemId);
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath(`/admin/auditorias/respuesta/${respuestaId}`);
  return { ok: true };
}

export async function enviarAuditoria(respuestaId: string, _previo: EstadoAuditoriaForm, formulario: FormData): Promise<EstadoAuditoriaForm> {
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const lat = numero(formulario.get('lat'));
  const lng = numero(formulario.get('lng'));
  const ubicacion = lat !== null && lng !== null ? { lat, lng, precision: numero(formulario.get('precision')) } : null;
  const r = await (await repositorio()).enviarAuditoria(emp, respuestaId, ubicacion);
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath('/admin/auditorias');
  redirect(`/admin/auditorias/respuesta/${encodeURIComponent(respuestaId)}?enviada=1`);
}

export async function confirmarPrestamo(itemId: string, laTengo: boolean): Promise<EstadoAuditoriaForm> {
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const r = await (await repositorio()).confirmarPrestamoAuditoria(emp, itemId, laTengo);
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath('/admin/auditorias');
  return { ok: true };
}

export async function revisarItem(
  respuestaId: string,
  itemId: string,
  _previo: EstadoAuditoriaForm,
  formulario: FormData,
): Promise<EstadoAuditoriaForm> {
  const version = Number(formulario.get('version'));
  const resultado = String(formulario.get('resultado') ?? '');
  const nota = String(formulario.get('nota') ?? '').trim();
  if (resultado !== 'aceptada' && resultado !== 'observada') return { mensaje: 'Elegí aceptar u observar.' };
  if (resultado === 'observada' && !nota) return { errores: { nota: 'Escribí qué hay que corregir.' }, mensaje: REVISA };
  if (nota.length > 300) return { errores: { nota: 'Usá hasta 300 caracteres.' }, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const r = await (await repositorio()).revisarItemAuditoria(emp, itemId, resultado, nota || null, version);
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath(`/admin/auditorias/respuesta/${respuestaId}`);
  return { ok: true };
}

/**
 * "Aceptar las N que están bien" (ADR 184): acepta de una vez las herramientas que el técnico tiene y están bien,
 * sin nota. Las demás se revisan una por una.
 */
export async function aceptarLasBien(respuestaId: string, _previo: EstadoAuditoriaForm, formulario: FormData): Promise<EstadoAuditoriaForm> {
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const repo = await repositorio();
  for (const valor of formulario.getAll('item').map(String)) {
    const [itemId, version] = valor.split(':');
    if (!itemId) continue;
    const r = await repo.revisarItemAuditoria(emp, itemId, 'aceptada', null, Number(version));
    if (!r.ok) {
      revalidatePath(`/admin/auditorias/respuesta/${respuestaId}`);
      return { mensaje: r.mensaje };
    }
  }
  revalidatePath(`/admin/auditorias/respuesta/${respuestaId}`);
  return { ok: true };
}

export async function guardarPrograma(_previo: EstadoAuditoriaForm, formulario: FormData): Promise<EstadoAuditoriaForm> {
  const errores: Record<string, string> = {};
  const nombre = String(formulario.get('nombre') ?? '').trim();
  const porMes = numero(formulario.get('porMes'));
  const horaDesde = numero(formulario.get('horaDesde'));
  const horaHasta = numero(formulario.get('horaHasta'));
  const plazoHoras = numero(formulario.get('plazoHoras'));
  if (nombre.length < 2 || nombre.length > 80) errores.nombre = 'Escribí un nombre de 2 a 80 letras.';
  if (porMes === null || !Number.isInteger(porMes) || porMes < 1 || porMes > 8) errores.porMes = 'Elegí de 1 a 8.';
  if (horaDesde === null || !Number.isInteger(horaDesde) || horaDesde < 0 || horaDesde > 23) errores.horaDesde = 'Elegí una hora de 0 a 23.';
  if (horaHasta === null || !Number.isInteger(horaHasta) || horaHasta < 1 || horaHasta > 24) errores.horaHasta = 'Elegí una hora de 1 a 24.';
  else if (horaDesde !== null && horaHasta <= horaDesde) errores.horaHasta = 'Tiene que ser después de la hora de inicio.';
  if (plazoHoras === null || !Number.isInteger(plazoHoras) || plazoHoras < 24 || plazoHoras > 168) errores.plazoHoras = 'De 24 a 168 horas.';
  if (Object.keys(errores).length > 0) return { errores, mensaje: REVISA };
  const emp = await empresaId();
  if (!emp) return { mensaje: 'Elegí una empresa.' };
  const id = String(formulario.get('id') ?? '') || null;
  const version = id ? Number(formulario.get('version')) : null;
  const r = await (await repositorio()).guardarProgramaAuditoria(
    emp,
    id,
    {
      nombre,
      tecnicos: formulario.getAll('tecnicos').map(String).filter(Boolean),
      porMes: porMes!,
      horaDesde: horaDesde!,
      horaHasta: horaHasta!,
      plazoHoras: plazoHoras!,
      activo: formulario.get('activo') === 'si',
    },
    version,
  );
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath('/admin/auditorias/programadas');
  redirect('/admin/auditorias/programadas?guardado=1');
}
