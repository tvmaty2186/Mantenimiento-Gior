'use server';

import { redirect } from 'next/navigation';
import { cambiarEmpresa } from '../../acciones';

/** Pasa a trabajar en la empresa elegida (el superadministrador ve todas). */
export async function trabajarEn(formulario: FormData) {
  await cambiarEmpresa(String(formulario.get('id') ?? ''));
  redirect('/admin');
}
