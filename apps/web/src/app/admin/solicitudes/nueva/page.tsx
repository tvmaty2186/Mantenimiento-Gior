import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioSolicitud } from '../FormularioSolicitud';

export const metadata: Metadata = { title: 'Nueva solicitud' };

export default async function PaginaNuevaSolicitud() {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !puede(permisos, 'solicitudes.crear')) notFound();
  const repo = await repositorio();
  // Quien pide con alcance de empresa puede pedir para otra persona (ej. coordinación para un técnico).
  const paraOtros = puede(permisos, 'solicitudes.crear', 'empresa');
  const [tipos, articulos, personas, locales, conStock] = await Promise.all([
    repo.tiposSolicitud(empresa.id),
    repo.catalogoSolicitudes(empresa.id),
    paraOtros ? repo.tecnicos(empresa.id) : Promise.resolve([]),
    puede(permisos, 'locales.ver') ? repo.locales(empresa.id) : Promise.resolve([]),
    // Quien ve el stock lo ve también al pedir (prueba con usuario inexperto).
    // Sin control de stock no se muestra (ADR 139).
    empresa.usaStock && puede(permisos, 'stock.ver') ? repo.articulos(empresa.id) : Promise.resolve(null),
  ]);
  const stock = conStock ? Object.fromEntries(conStock.map((a) => [a.id, a.stockTotal])) : undefined;
  const lista = paraOtros && !personas.some((p) => p.id === sesion.usuarioId) ? [{ id: sesion.usuarioId, nombre: sesion.nombre }, ...personas] : personas;
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.nuevaSolicitud} ayuda={textos.ayudas.solicitudes} />
      <section className="hoja p-5">
        <FormularioSolicitud
          tipos={tipos.filter((t) => t.activo).map((t) => ({ id: t.id, nombre: t.nombre, requiereLocal: t.requiereLocal }))}
          articulos={articulos}
          stock={stock}
          personas={lista}
          locales={locales.filter((l) => l.activo).map((l) => ({ id: l.id, nombre: l.nombre }))}
          yo={sesion.usuarioId}
        />
      </section>
    </div>
  );
}
