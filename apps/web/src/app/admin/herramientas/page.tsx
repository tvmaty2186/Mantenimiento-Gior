import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Hammer, Users, Camera, PackageCheck, QrCode } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { TablaHerramientas } from './TablaHerramientas';
import { IrPorCodigo } from './IrPorCodigo';

export const metadata: Metadata = { title: 'Herramientas' };

const CLAVE_PREFERENCIAS = 'tabla:herramientas';

/** Herramientas con código, asignaciones y préstamos (ADR 036). */
export default async function PaginaHerramientas({ searchParams }: { searchParams: Promise<{ guardada?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'herramientas.ver') || puede(permisos, 'herramientas.administrar'))) notFound();
  const q = await searchParams;
  const repo = await repositorio();
  const [herramientas, preferencias] = await Promise.all([repo.herramientas(empresa.id), repo.preferencia(CLAVE_PREFERENCIAS, empresa.id)]);
  const administra = puede(permisos, 'herramientas.administrar');
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.herramientas}
        ayuda={textos.ayudas.herramientas}
        acciones={
          <div className="flex flex-wrap gap-2">
            <BotonEnlace href="/admin/auditorias" variante="secundario" icono={<Camera className="size-5" />}>
              {textos.botones.auditorias}
            </BotonEnlace>
            <BotonEnlace href="/admin/herramientas/a-cargo" variante="secundario" icono={<Users className="size-5" />}>
              {textos.botones.verACargo}
            </BotonEnlace>
            <BotonEnlace href="/admin/herramientas/etiquetas" variante="secundario" icono={<QrCode className="size-5" />}>
              {textos.botones.imprimirEtiquetas}
            </BotonEnlace>
            {administra ? (
              <BotonEnlace href="/admin/herramientas/nueva" variante="secundario" icono={<Hammer className="size-5" />}>
                {textos.botones.nuevaHerramienta}
              </BotonEnlace>
            ) : null}
            {administra ? (
              <BotonEnlace href="/admin/herramientas/entregar" icono={<PackageCheck className="size-5" />}>
                {textos.oficina.botonMostrador}
              </BotonEnlace>
            ) : null}
          </div>
        }
      />
      {q.guardada ? <Alerta tono="exito">{textos.mensajes.herramientaGuardada}</Alerta> : null}
      {herramientas.length > 0 ? <IrPorCodigo herramientas={herramientas.map((h) => ({ id: h.id, codigo: h.codigo }))} /> : null}
      {herramientas.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinHerramientas}</p>
      ) : (
        <TablaHerramientas
          herramientas={herramientas}
          ahora={Date.now()}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
