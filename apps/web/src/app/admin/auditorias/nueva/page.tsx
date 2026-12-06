import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { aEntradaFechaHora } from '@/lib/fechas';
import { FormularioAuditoria } from '../Formularios';

export const metadata: Metadata = { title: 'Nueva auditoría' };

export default async function PaginaNuevaAuditoria() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'herramientas.auditar')) notFound();
  const tecnicos = await (await repositorio()).tecnicosAuditoria(empresa.id);
  const ahora = Date.now();
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/auditorias" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.nuevaAuditoria} ayuda={textos.ayudas.auditorias} />
      <section className="hoja p-5">
        <FormularioAuditoria
          tecnicos={tecnicos}
          venceSugerido={aEntradaFechaHora(new Date(ahora + 48 * 3600_000).toISOString())}
          venceMinimo={aEntradaFechaHora(new Date(ahora + 24 * 3600_000 + 60_000).toISOString())}
        />
      </section>
    </div>
  );
}
