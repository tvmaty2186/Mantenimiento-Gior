import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Plus } from 'lucide-react';
import { estadoDocumento, puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { BotonExportar } from '@/componentes/BotonExportar';
import { diaDe } from '@/lib/fechas';
import { TablaDocumentos } from './TablaDocumentos';
import { Suspense } from 'react';
import { AvisoEliminado } from '@/componentes/eliminar/AvisoEliminado';

export const metadata: Metadata = { title: 'Documentos' };

const CLAVE_PREFERENCIAS = 'tabla:documentos';

export default async function PaginaDocumentos() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'documentos.ver') || puede(permisos, 'documentos.administrar'))) notFound();
  const puedeCargar = puede(permisos, 'documentos.subir') || puede(permisos, 'documentos.administrar');
  const repo = await repositorio();
  const [documentos, preferencias] = await Promise.all([
    repo.documentos(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const hoy = diaDe(new Date());
  const activos = documentos.filter((d) => d.activo);
  const vencidos = activos.filter((d) => estadoDocumento(d.venceEn, d.avisoDias, hoy) === 'vencido').length;
  const porVencer = activos.filter((d) => estadoDocumento(d.venceEn, d.avisoDias, hoy) === 'por_vencer').length;
  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.documentos}
        ayuda={textos.ayudas.documentos}
        acciones={
          <>
            {puedeCargar ? (
              <BotonEnlace href="/admin/documentos/nuevo" icono={<Plus className="size-5" />}>
                {textos.botones.nuevoDocumento}
              </BotonEnlace>
            ) : null}
            <BotonExportar que="documentos" permisos={permisos} />
          </>
        }
      />
      <Suspense fallback={null}>
        <AvisoEliminado />
      </Suspense>
      {vencidos > 0 ? (
        <Alerta tono="peligro">{vencidos === 1 ? 'Hay 1 documento vencido.' : `Hay ${vencidos} documentos vencidos.`}</Alerta>
      ) : null}
      {porVencer > 0 ? (
        <Alerta tono="alerta">{porVencer === 1 ? 'Hay 1 documento por vencer.' : `Hay ${porVencer} documentos por vencer.`}</Alerta>
      ) : null}
      {documentos.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinDocumentos}</Alerta>
      ) : (
        <TablaDocumentos
          documentos={documentos}
          hoy={hoy}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
