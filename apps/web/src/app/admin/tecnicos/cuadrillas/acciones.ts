'use server';

import { revalidatePath } from 'next/cache';
import { textos } from '@gior/ui/textos';
import { repositorio } from '@/lib/datos';
import type { ParaVehiculo, Resultado } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { esDia, inicioDia, sumarDias } from '@/lib/fechas';
import { tocaDia } from '@/lib/turnos';
import { TIPO_TURNO } from '@/componentes/estados';

export interface EstadoCuadrillas {
  ok?: boolean;
  mensaje?: string;
  /** Se guardó, pero alguno tiene franco, vacaciones o licencia ese día (ADR 158). */
  ojo?: boolean;
}

const RECARGAR = 'Recargá la página y volvé a intentar.';

function cerrar(r: Resultado, mensaje: string): EstadoCuadrillas {
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath('/admin/tecnicos', 'layout');
  return { ok: true, mensaje };
}

/** Quiénes de los elegidos no trabajan ese día según Turnos: avisa, no frena (ADR 158). */
async function conAusentes(r: EstadoCuadrillas, tecnicos: string[], fecha: string): Promise<EstadoCuadrillas> {
  const { empresa } = await contexto();
  if (!r.ok || !empresa || !esDia(fecha)) return r;
  const turnos = await (await repositorio()).turnos(empresa.id, inicioDia(fecha), inicioDia(sumarDias(fecha, 1)));
  const ausentes = turnos.filter((t) => tecnicos.includes(t.usuarioId) && ['franco', 'vacaciones', 'licencia'].includes(t.tipo) && tocaDia(t, fecha));
  if (ausentes.length === 0) return r;
  const quienes = ausentes.map((t) => `${t.usuarioNombre} (${TIPO_TURNO[t.tipo].texto.toLowerCase()})`).join(', ');
  return { ok: true, ojo: true, mensaje: `${r.mensaje} ${textos.mensajes.ausentesEseDia} ${quienes}.` };
}

export async function armarCuadrilla(tecnicos: string[], fecha: string): Promise<EstadoCuadrillas> {
  const { empresa } = await contexto();
  if (!empresa || !esDia(fecha) || !Array.isArray(tecnicos)) return { mensaje: RECARGAR };
  if (tecnicos.length < 2) return { mensaje: textos.mensajes.elegiDosTecnicos };
  const r = cerrar(await (await repositorio()).armarCuadrilla(empresa.id, tecnicos.map(String), fecha), textos.mensajes.cuadrillaArmada);
  return conAusentes(r, tecnicos, fecha);
}

export async function sumarACuadrilla(cuadrillaId: string, tecnicos: string[], fecha = ''): Promise<EstadoCuadrillas> {
  if (!cuadrillaId || !Array.isArray(tecnicos) || tecnicos.length === 0) return { mensaje: RECARGAR };
  const r = cerrar(await (await repositorio()).sumarACuadrilla(cuadrillaId, tecnicos.map(String)), textos.mensajes.cuadrillaCambiada);
  return conAusentes(r, tecnicos, fecha);
}

export async function sacarDeCuadrilla(integranteId: string): Promise<EstadoCuadrillas> {
  if (!integranteId) return { mensaje: RECARGAR };
  return cerrar(await (await repositorio()).sacarDeCuadrilla(integranteId), textos.mensajes.cuadrillaCambiada);
}

/** Da, cambia o quita (null) el vehículo del día (ADR 155). */
export async function asignarVehiculo(vehiculoId: string | null, para: ParaVehiculo): Promise<EstadoCuadrillas> {
  const { empresa } = await contexto();
  if (!empresa || !para || ('usuarioId' in para ? !esDia(para.fecha) : !para.cuadrillaId)) return { mensaje: RECARGAR };
  return cerrar(await (await repositorio()).asignarVehiculo(empresa.id, vehiculoId, para), textos.mensajes.vehiculoCambiado);
}

export async function terminarCuadrilla(cuadrillaId: string): Promise<EstadoCuadrillas> {
  if (!cuadrillaId) return { mensaje: RECARGAR };
  return cerrar(await (await repositorio()).terminarCuadrilla(cuadrillaId), textos.mensajes.cuadrillaCambiada);
}
