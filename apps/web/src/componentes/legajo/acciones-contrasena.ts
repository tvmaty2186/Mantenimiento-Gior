'use server';

import { errorContrasena } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { contexto } from '@/lib/contexto';
import { repositorio } from '@/lib/datos';

export interface EstadoContrasena {
  ok?: boolean;
  mensaje?: string;
  errores?: { actual?: string; contrasena?: string; repetir?: string };
}

/** Cambiar la contraseña desde Mi legajo, confirmando la actual (informe de prueba 15/12). */
export async function cambiarContrasena(_previo: EstadoContrasena, datos: FormData): Promise<EstadoContrasena> {
  const actual = String(datos.get('actual') ?? '');
  const contrasena = String(datos.get('contrasena') ?? '');
  const repetir = String(datos.get('repetir') ?? '');
  if (!actual) return { errores: { actual: 'Escribí tu contraseña actual.' } };
  const { sesion } = await contexto();
  const falta = errorContrasena(contrasena, [sesion.nombre, sesion.email]);
  if (falta) return { errores: { contrasena: falta } };
  if (contrasena !== repetir) return { errores: { repetir: textos.mensajes.contrasenasDistintas } };
  const res = await (await repositorio()).cambiarContrasena(actual, contrasena);
  if (!res.ok) return res.mensaje === textos.mensajes.contrasenaActualMal ? { errores: { actual: res.mensaje } } : { mensaje: res.mensaje };
  return { ok: true };
}
