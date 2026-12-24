'use server';

import { revalidatePath } from 'next/cache';
import { textos } from '@gior/ui/textos';
import { repositorio } from '@/lib/datos';
import type { Resultado } from '@/lib/datos/tipos';
import { contexto } from '@/lib/contexto';
import { esDia } from '@/lib/fechas';

export interface EstadoCuadrillas {
  ok?: boolean;
  mensaje?: string;
}

const RECARGAR = 'Recargá la página y volvé a intentar.';

function cerrar(r: Resultado, mensaje: string): EstadoCuadrillas {
  if (!r.ok) return { mensaje: r.mensaje };
  revalidatePath('/admin/tecnicos', 'layout');
  return { ok: true, mensaje };
}

export async function armarCuadrilla(tecnicos: string[], fecha: string): Promise<EstadoCuadrillas> {
  const { empresa } = await contexto();
  if (!empresa || !esDia(fecha) || !Array.isArray(tecnicos)) return { mensaje: RECARGAR };
  if (tecnicos.length < 2) return { mensaje: textos.mensajes.elegiDosTecnicos };
  return cerrar(await (await repositorio()).armarCuadrilla(empresa.id, tecnicos.map(String), fecha), textos.mensajes.cuadrillaArmada);
}

export async function sumarACuadrilla(cuadrillaId: string, tecnicos: string[]): Promise<EstadoCuadrillas> {
  if (!cuadrillaId || !Array.isArray(tecnicos) || tecnicos.length === 0) return { mensaje: RECARGAR };
  return cerrar(await (await repositorio()).sumarACuadrilla(cuadrillaId, tecnicos.map(String)), textos.mensajes.cuadrillaCambiada);
}

export async function sacarDeCuadrilla(integranteId: string): Promise<EstadoCuadrillas> {
  if (!integranteId) return { mensaje: RECARGAR };
  return cerrar(await (await repositorio()).sacarDeCuadrilla(integranteId), textos.mensajes.cuadrillaCambiada);
}

/** Le da el vehículo a esa persona: pasa a su nombre cuando lo recibe en la app (ADR 156). */
export async function darVehiculo(vehiculoId: string, usuarioId: string): Promise<EstadoCuadrillas> {
  const { empresa } = await contexto();
  if (!empresa || !vehiculoId) return { mensaje: RECARGAR };
  if (!usuarioId) return { mensaje: textos.vehiculos.elegiQuien };
  return cerrar(await (await repositorio()).entregarVehiculo(empresa.id, vehiculoId, usuarioId), textos.vehiculos.dado);
}

/** Deja libre el que tiene o, si todavía no lo recibió, cancela la entrega. */
export async function dejarVehiculo(vehiculoId: string, entregaPendienteId: string | null): Promise<EstadoCuadrillas> {
  const { empresa } = await contexto();
  if (!empresa || !vehiculoId) return { mensaje: RECARGAR };
  const repo = await repositorio();
  return cerrar(
    entregaPendienteId ? await repo.cancelarEntregaVehiculo(entregaPendienteId) : await repo.entregarVehiculo(empresa.id, vehiculoId, null),
    textos.vehiculos.quedoLibre,
  );
}

export async function terminarCuadrilla(cuadrillaId: string): Promise<EstadoCuadrillas> {
  if (!cuadrillaId) return { mensaje: RECARGAR };
  return cerrar(await (await repositorio()).terminarCuadrilla(cuadrillaId), textos.mensajes.cuadrillaCambiada);
}
