import { GRUPOS_AVISO, TIPOS_AVISO, avisoActivo, avisoObligatorio, avisosDisponibles, type GrupoAviso } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { Encabezado } from '@/componentes/Encabezado';
import type { PermisosEfectivos } from '@gior/shared';
import { FormularioAvisos, type GrupoFormulario } from './FormularioAvisos';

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

/** Cada persona elige qué avisos recibe (ADR 030); en el panel o en el portal (ADR 125). */
export async function ConfigurarAvisos({
  empresaId,
  permisos,
  guardado,
  base,
}: {
  empresaId: string;
  permisos: PermisosEfectivos;
  guardado: boolean;
  base: '/admin' | '/local';
}) {
  const elegidos = await (await repositorio()).preferenciasAvisos(empresaId);
  const disponibles = avisosDisponibles(permisos);
  const grupos: GrupoFormulario[] = GRUPOS_AVISO.map((g) => ({
    id: g,
    titulo: TITULO_GRUPO[g],
    ayuda: g === 'mi_local' ? textos.ayudas.avisoMiLocal : null,
    avisos: disponibles
      .filter((c) => TIPOS_AVISO[c].grupo === g)
      .map((c) => ({ codigo: c, etiqueta: TIPOS_AVISO[c].etiqueta, activo: avisoActivo(c, elegidos, permisos), siempre: avisoObligatorio(c) })),
  })).filter((g) => g.avisos.length > 0);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.misAvisos} ayuda={textos.ayudas.misAvisos} />
      {guardado ? <Alerta tono="exito">{textos.mensajes.avisosGuardados}</Alerta> : null}
      <section aria-label={textos.titulos.misAvisos} className="hoja p-5">
        {grupos.length === 0 ? (
          <p className="text-texto-2">{textos.mensajes.sinAvisosParaElegir}</p>
        ) : (
          <FormularioAvisos grupos={grupos} volver={`${base}/avisos/configurar`} />
        )}
      </section>
    </div>
  );
}
