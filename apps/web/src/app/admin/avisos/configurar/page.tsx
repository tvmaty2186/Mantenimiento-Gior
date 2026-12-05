import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GRUPOS_AVISO, TIPOS_AVISO, avisoActivo, avisosDisponibles, type GrupoAviso } from '@gior/shared';
import { ArrowLeft } from 'lucide-react';
import { Alerta, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioAvisos, type GrupoFormulario } from './FormularioAvisos';

export const metadata: Metadata = { title: 'Mis avisos' };

const TITULO_GRUPO: Record<GrupoAviso, string> = {
  mis_tareas: textos.titulos.avisoMisTareas,
  entregas: textos.titulos.avisoEntregas,
  mis_tickets: textos.titulos.avisoMisTickets,
  mi_local: textos.titulos.avisoMiLocal,
  gestion: textos.titulos.avisoGestion,
  solicitudes: textos.titulos.avisoSolicitudes,
  panol: textos.titulos.avisoPanol,
  documentos: textos.titulos.avisoDocumentos,
};

/** Cada persona elige qué avisos recibe (ADR 030). */
export default async function PaginaMisAvisos({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa) notFound();
  const { guardado } = await searchParams;
  const elegidos = await (await repositorio()).preferenciasAvisos(empresa.id);
  const disponibles = avisosDisponibles(permisos);
  const grupos: GrupoFormulario[] = GRUPOS_AVISO.map((g) => ({
    id: g,
    titulo: TITULO_GRUPO[g],
    ayuda: g === 'mi_local' ? textos.ayudas.avisoMiLocal : null,
    avisos: disponibles
      .filter((c) => TIPOS_AVISO[c].grupo === g)
      .map((c) => ({ codigo: c, etiqueta: TIPOS_AVISO[c].etiqueta, activo: avisoActivo(c, elegidos, permisos) })),
  })).filter((g) => g.avisos.length > 0);
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/avisos" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={textos.titulos.misAvisos} ayuda={textos.ayudas.misAvisos} />
      {guardado ? <Alerta tono="exito">{textos.mensajes.avisosGuardados}</Alerta> : null}
      <section aria-label={textos.titulos.misAvisos} className="hoja p-5">
        {grupos.length === 0 ? <p className="text-texto-2">{textos.mensajes.sinAvisosParaElegir}</p> : <FormularioAvisos grupos={grupos} />}
      </section>
    </div>
  );
}
