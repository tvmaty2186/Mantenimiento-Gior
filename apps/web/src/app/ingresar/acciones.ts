'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { repositorio } from '@/lib/datos';

const esquema = z.object({
  // Nombre de usuario (lo más común) o mail (ADR 093).
  email: z
    .string()
    .trim()
    .min(1, 'Escribí tu usuario o tu mail.')
    .refine((v) => !v.includes('@') || z.string().email().safeParse(v).success, 'Revisá el mail: tiene que ser como nombre@empresa.com.')
    .refine((v) => v.includes('@') || /^[a-zA-Z0-9._-]{3,30}$/.test(v), 'Revisá el usuario: solo letras, números, punto o guion.'),
  contrasena: z.string().min(1, 'Ingresá tu contraseña.'),
});

export interface EstadoIngreso {
  errores?: { email?: string | undefined; contrasena?: string | undefined };
  mensaje?: string;
  email?: string;
}

export async function ingresar(_previo: EstadoIngreso, datos: FormData): Promise<EstadoIngreso> {
  const email = String(datos.get('email') ?? '');
  const r = esquema.safeParse({ email, contrasena: datos.get('contrasena') });
  if (!r.success) {
    const e = z.flattenError(r.error).fieldErrors;
    return { email, errores: { email: e.email?.[0], contrasena: e.contrasena?.[0] } };
  }
  const repo = await repositorio();
  const resultado = await repo.ingresar(r.data.email, r.data.contrasena);
  if (!resultado.ok) return { email, mensaje: resultado.mensaje };
  // La raíz manda a cada uno a lo suyo: panel o portal del local (ADR 068).
  redirect('/');
}
