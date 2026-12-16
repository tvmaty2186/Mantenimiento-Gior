import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Plus } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { TablaFormularios } from './TablaFormularios';
import { Suspense } from 'react';
import { AvisoEliminado } from '@/componentes/eliminar/AvisoEliminado';

export const metadata: Metadata = { title: 'Formularios' };

const CLAVE_PREFERENCIAS = 'tabla:formularios';

export default async function PaginaFormularios() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'formularios.ver')) notFound();
  const repo = await repositorio();
  const [formularios, preferencias] = await Promise.all([
    repo.formularios(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.formularios}
        ayuda={textos.ayudas.formularios}
        acciones={
          puede(permisos, 'formularios.editar') ? (
            <BotonEnlace href="/admin/formularios/nuevo" icono={<Plus className="size-5" />}>
              {textos.botones.nuevoFormulario}
            </BotonEnlace>
          ) : null
        }
      />
      <Suspense fallback={null}>
        <AvisoEliminado />
      </Suspense>
      {formularios.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinFormularios}</Alerta>
      ) : (
        <TablaFormularios
          formularios={formularios}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
