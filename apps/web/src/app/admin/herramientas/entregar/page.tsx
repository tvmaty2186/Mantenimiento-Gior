import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PackageOpen, Users } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { aEntradaFechaHora } from '@/lib/fechas';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { ESTADO_HERRAMIENTA } from '@/componentes/estados';
import { Mostrador } from './Mostrador';

export const metadata: Metadata = { title: 'Entregar herramientas' };

/** Mostrador del pañol (ADR 184): varias herramientas a un técnico, escaneando o buscando, con firma ahí o en su app. */
export default async function PaginaEntregar({ searchParams }: { searchParams: Promise<{ tecnico?: string; h?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'herramientas.administrar')) notFound();
  const q = await searchParams;
  const repo = await repositorio();
  const [herramientas, tecnicos] = await Promise.all([repo.herramientas(empresa.id), repo.tecnicosDetalle(empresa.id)]);
  const lista = herramientas
    .filter((h) => h.estado !== 'baja')
    .map((h) => ({
      id: h.id,
      codigo: h.codigo,
      nombre: h.nombre,
      fotoId: h.fotoId,
      modalidad: h.modalidad,
      disponible: h.estado === 'disponible',
      estado: h.tenencia ? `${ESTADO_HERRAMIENTA[h.estado].texto} a ${h.tenencia.tecnicoNombre}` : ESTADO_HERRAMIENTA[h.estado].texto,
    }));
  const plazo = Math.min(...herramientas.map((h) => h.plazoDias), 7);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.oficina.entregarTitulo}
        ayuda={textos.oficina.entregarAyuda}
        acciones={
          <>
            <BotonEnlace href="/admin/herramientas/a-cargo" variante="secundario" icono={<Users className="size-5" />}>
              {textos.botones.verACargo}
            </BotonEnlace>
            {puede(permisos, 'entregas.registrar') ? (
              <BotonEnlace href="/admin/entregas/nueva" variante="secundario" icono={<PackageOpen className="size-5" />}>
                {textos.oficina.entregarArticulos}
              </BotonEnlace>
            ) : null}
          </>
        }
      />
      <Mostrador
        herramientas={lista}
        tecnicos={tecnicos.map((t) => ({ id: t.id, nombre: t.nombre }))}
        venceSugerido={aEntradaFechaHora(new Date(Date.now() + plazo * 86_400_000).toISOString())}
        tecnicoInicial={q.tecnico ?? ''}
        herramientaInicial={q.h ?? ''}
      />
    </div>
  );
}
