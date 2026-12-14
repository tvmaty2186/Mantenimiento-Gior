'use server';

import { redirect } from 'next/navigation';
import { textos } from '@gior/ui/textos';
import { repositorio } from '@/lib/datos';

export interface EstadoBienvenida {
  mensaje?: string;
  errores?: { contrasena?: string; repetir?: string };
}

export async function definirContrasena(_previo: EstadoBienvenida, datos: FormData): Promise<EstadoBienvenida> {
  const contrasena = String(datos.get('contrasena') ?? '');
  const repetir = String(datos.get('repetir') ?? '');
  if (contrasena.length < 8 || contrasena.length > 72) return { errores: { contrasena: 'Usá entre 8 y 72 caracteres.' } };
  if (contrasena !== repetir) return { errores: { repetir: textos.mensajes.contrasenasDistintas } };
  const res = await (await repositorio()).definirContrasena(String(datos.get('access') ?? ''), String(datos.get('refresh') ?? ''), contrasena);
  if (!res.ok) return { mensaje: res.mensaje };
  redirect('/admin/mi-legajo?bienvenida=1');
}
