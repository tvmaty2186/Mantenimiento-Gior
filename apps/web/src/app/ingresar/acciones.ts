'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { repositorio } from '@/lib/datos';

const esquema = z.object({
  // Email o nombre de usuario (ADR 093).
  email: z
    .string()
    .trim()
    .min(1, 'Ingresá tu email o tu usuario.')
    .refine((v) => (v.includes('@') ? z.string().email().safeParse(v).success : /^[a-zA-Z0-9._-]{3,30}$/.test(v)), 'Revisá el email: tiene que ser como nombre@empresa.com.'),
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
