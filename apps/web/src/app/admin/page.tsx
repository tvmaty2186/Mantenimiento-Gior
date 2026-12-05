import type { Metadata } from 'next';
import Link from 'next/link';
import { puede } from '@gior/shared';
import { Insignia, textos } from '@gior/ui';
import { contexto } from '@/lib/contexto';
import { MENU } from '@/componentes/menu';

export const metadata: Metadata = { title: 'Inicio' };

export default async function PaginaInicio() {
  const { sesion, empresa, permisos } = await contexto();
  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{textos.titulos.inicio}</h1>
        <p className="mt-1 text-texto-2">
          Hola, {sesion.nombre}. Estás trabajando en <strong className="text-texto">{empresa?.nombre}</strong>.
        </p>
      </div>
      <section aria-labelledby="estado-titulo" className="rounded-xl border border-borde bg-superficie p-5">
        <h2 id="estado-titulo" className="text-xl font-semibold">Estado del sistema</h2>
        <ul className="mt-4 flex flex-col gap-3">
          <li className="flex flex-wrap items-center gap-3">
            <Insignia tono="exito">Disponible</Insignia>
            <span>Usuarios, roles y permisos</span>
          </li>
          <li className="flex flex-wrap items-center gap-3">
            <Insignia tono="exito">Disponible</Insignia>
            <span>Locales con ubicación, equipos con etiqueta QR y áreas</span>
          </li>
          <li className="flex flex-wrap items-center gap-3">
            <Insignia tono="neutro">Próximamente</Insignia>
            <span>Invitar usuarios, documentos e importar desde Excel (Fase 1)</span>
          </li>
          <li className="flex flex-wrap items-center gap-3">
            <Insignia tono="neutro">Próximamente</Insignia>
            <span>Formularios, órdenes de trabajo y agenda (Fase 2)</span>
          </li>
        </ul>
      </section>
      <ul className="flex flex-col gap-2">
        {MENU.filter((i) => i.href !== '/admin' && (!i.permiso || puede(permisos, i.permiso))).map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="font-semibold text-marca underline underline-offset-4">
              Ir a {i.texto.toLowerCase()}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
