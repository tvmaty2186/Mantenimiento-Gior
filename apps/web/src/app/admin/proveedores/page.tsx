import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CircleCheck, Handshake, Lock } from 'lucide-react';
import { puede } from '@gior/shared';
import { Insignia, cx, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonesContacto } from '@/componentes/BotonesContacto';
import { Encabezado } from '@/componentes/Encabezado';
import { BotonProveedor } from './BotonProveedor';

export const metadata: Metadata = { title: 'Proveedores' };

const t = textos.proveedores;

/** Proveedores de la empresa (ADR 164): qué hacen, cómo llamarlos y si los puede asignar el supervisor regional. */
export default async function PaginaProveedores() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'proveedores.administrar', 'empresa')) notFound();
  const repo = await repositorio();
  const [proveedores, areas] = await Promise.all([repo.proveedores(empresa.id), repo.areas(empresa.id)]);
  const nombreArea = new Map(areas.map((a) => [a.id, a.nombre]));
  const opciones = (elegidas: string[] = []) => areas.filter((a) => a.activo || elegidas.includes(a.id)).map((a) => ({ id: a.id, nombre: a.nombre }));
  const puedeCrearEspecialidad = puede(permisos, 'configuracion.administrar');
  const ordenados = [...proveedores].sort((a, b) => Number(b.activo) - Number(a.activo));
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={t.titulo} ayuda={t.ayuda} acciones={<BotonProveedor areas={opciones()} puedeCrearEspecialidad={puedeCrearEspecialidad} />} />
      {ordenados.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{t.vacio}</p>
      ) : (
        <ul aria-label={t.titulo} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ordenados.map((p) => (
            <li key={p.id} aria-label={p.nombre} className="hoja flex flex-col gap-4 p-5">
              <div className="flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className={cx('inline-flex size-12 shrink-0 items-center justify-center rounded-full', p.activo ? 'bg-marca text-sobre-marca' : 'bg-superficie text-texto-2')}
                >
                  <Handshake className="size-6" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1 [overflow-wrap:anywhere]">
                  <h2 className="text-lg font-semibold">{p.nombre}</h2>
                  <p>{p.especialidades.map((id) => nombreArea.get(id) ?? '').filter(Boolean).join(', ')}</p>
                  <p className="numeros">{p.telefono}</p>
                  {p.notas ? <p className="text-texto-2">{p.notas}</p> : null}
                </div>
              </div>
              {!p.activo ? (
                <span className="flex">
                  <Insignia tono="neutro">{textos.estados.inactivo}</Insignia>
                </span>
              ) : (
                <p className={cx('flex items-start gap-2 text-sm font-semibold', p.paraSupervisor ? 'text-exito' : 'text-texto-2')}>
                  {p.paraSupervisor ? <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> : <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />}
                  <span className="min-w-0">{p.paraSupervisor ? t.habilitado : t.soloCoordinacion}</span>
                </p>
              )}
              <div className="mt-auto flex flex-wrap items-start gap-2">
                {p.activo ? <BotonesContacto nombre={p.nombre} telefono={p.telefono} mensaje={t.holaSolo} /> : null}
                <BotonProveedor key={p.version} proveedor={p} areas={opciones(p.especialidades)} puedeCrearEspecialidad={puedeCrearEspecialidad} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
