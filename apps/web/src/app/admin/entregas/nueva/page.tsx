import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import Link from '@/componentes/Enlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioEntrega } from '../FormularioEntrega';

export const metadata: Metadata = { title: 'Entregar algo' };

export default async function PaginaNuevaEntrega() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'entregas.registrar')) notFound();
  const repo = await repositorio();
  const [tecnicos, sitios, articulos, depositos, pedidos] = await Promise.all([
    repo.tecnicosDetalle(empresa.id),
    repo.sitios(empresa.id),
    repo.articulos(empresa.id),
    empresa.usaStock ? repo.depositos(empresa.id) : Promise.resolve([]),
    repo.pedidos(empresa.id, false),
  ]);
  // Si alguien ya lo pidió, conviene entregarlo desde el pedido: queda atado y no se entrega dos veces.
  const porResolver = pedidos.filter((p) => p.clase === 'pedido' && p.estado === 'en_panol').length;
  const activos = sitios.filter((s) => s.activo);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.nuevaEntrega} ayuda={textos.ayudas.entregas} />
      {porResolver > 0 ? (
        <Alerta tono="info">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>{porResolver === 1 ? textos.pedidos.loPidio : textos.pedidos.losPidieron.replace('{n}', String(porResolver))}</span>
            <Link href="/admin/solicitudes?ver=resolver" className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-6">
              {textos.pedidos.verPedidos}
            </Link>
          </div>
        </Alerta>
      ) : null}
      <section className="hoja flex flex-col gap-4 p-5">
        <FormularioEntrega
          tecnicos={tecnicos.map((t) => ({ id: t.id, nombre: t.nombre }))}
          sitios={activos.map((s) => ({ id: s.id, nombre: s.nombre }))}
          puedeCrearSitio={puede(permisos, 'configuracion.administrar')}
          articulos={articulos.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre, codigo: a.codigo, unidad: a.unidad, categoria: a.categoria }))}
          usaStock={empresa.usaStock}
          depositos={depositos.filter((d) => d.activo && d.tipo !== 'movil_tecnico').map((d) => ({ id: d.id, nombre: d.nombre }))}
        />
      </section>
    </div>
  );
}
