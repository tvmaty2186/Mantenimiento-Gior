import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioEntrega } from '../FormularioEntrega';

export const metadata: Metadata = { title: 'Nueva entrega' };

export default async function PaginaNuevaEntrega() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'entregas.registrar')) notFound();
  const repo = await repositorio();
  const [tecnicos, sitios, articulos, depositos] = await Promise.all([
    repo.tecnicosDetalle(empresa.id),
    repo.sitios(empresa.id),
    repo.articulos(empresa.id),
    empresa.usaStock ? repo.depositos(empresa.id) : Promise.resolve([]),
  ]);
  const activos = sitios.filter((s) => s.activo);
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/entregas" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevaEntrega} ayuda={textos.ayudas.entregas} />
      <section className="hoja p-5">
        <FormularioEntrega
          tecnicos={tecnicos.map((t) => ({ id: t.id, nombre: t.nombre }))}
          sitios={activos.map((s) => ({ id: s.id, nombre: s.nombre }))}
          puedeCrearSitio={puede(permisos, 'configuracion.administrar')}
          articulos={articulos.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre, codigo: a.codigo, unidad: a.unidad }))}
          usaStock={empresa.usaStock}
          depositos={depositos.filter((d) => d.activo).map((d) => ({ id: d.id, nombre: d.nombre }))}
        />
      </section>
    </div>
  );
}
