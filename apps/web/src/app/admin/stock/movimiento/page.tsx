import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioMovimiento } from '../FormularioMovimiento';

export const metadata: Metadata = { title: 'Registrar movimiento' };

export default async function PaginaMovimiento({ searchParams }: { searchParams: Promise<{ articulo?: string }> }) {
  const { empresa, permisos } = await contexto();
  const mueve = puede(permisos, 'stock.mover');
  const ajusta = puede(permisos, 'stock.ajustar');
  if (!empresa || !(mueve || ajusta)) notFound();
  const { articulo } = await searchParams;
  const repo = await repositorio();
  const [articulos, depositos] = await Promise.all([repo.articulos(empresa.id), repo.depositos(empresa.id)]);
  const activos = articulos.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: `${a.nombre} (${a.codigo})`, unidad: a.unidad }));
  const deps = depositos.filter((d) => d.activo).map((d) => ({ id: d.id, nombre: d.nombre }));
  const tipos = [
    ...(mueve ? (['ingreso', 'egreso', 'transferencia'] as const) : []),
    ...(ajusta ? (['ajuste'] as const) : []),
  ];
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href={articulo ? `/admin/stock/articulos/${articulo}` : '/admin/stock'} variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.registrarMovimiento} ayuda={textos.ayudas.stock} />
      {deps.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinDepositos}</Alerta>
      ) : (
        <FormularioMovimiento
          articulos={activos}
          depositos={deps}
          articuloInicial={activos.some((a) => a.id === articulo) ? articulo : undefined}
          tipos={[...tipos]}
        />
      )}
    </div>
  );
}
