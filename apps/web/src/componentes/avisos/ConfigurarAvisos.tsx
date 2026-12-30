import { GRUPOS_AVISO, TIPOS_AVISO, avisoActivo, avisoObligatorio, avisosParaElegir, type CodigoAviso, type GrupoAviso } from '@gior/shared';
import { textos } from '@gior/ui';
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

/** En el portal, en palabras del encargado (ADR 182): él ve pedidos, no OT. */
const TITULO_GRUPO_LOCAL: Partial<Record<GrupoAviso, string>> = {
  mis_tickets: textos.avisos.grupoMisPedidos,
  mi_local: textos.avisos.grupoMiLocal,
};
const ETIQUETA_LOCAL: Partial<Record<CodigoAviso, string>> = {
  'ticket.estado': textos.avisos.localTicketEstado,
  'ticket.mensaje': textos.avisos.localTicketMensaje,
  'local.urgencia': textos.avisos.localUrgencia,
  'local.ot_nueva': textos.avisos.localOtNueva,
  'local.tecnico': textos.avisos.localTecnico,
  'local.ot_estado': textos.avisos.localOtEstado,
  'documento.vence': textos.avisos.localDocumento,
};

/** Cada persona elige qué avisos recibe (ADR 030), solo los de su rol y guardados al tocar (ADR 182). */
export async function ConfigurarAvisos({ empresaId, permisos, base }: { empresaId: string; permisos: PermisosEfectivos; base: '/admin' | '/local' }) {
  const elegidos = await (await repositorio()).preferenciasAvisos(empresaId);
  const disponibles = avisosParaElegir(permisos);
  const portal = base === '/local';
  const grupos: GrupoFormulario[] = GRUPOS_AVISO.map((g) => ({
    id: g,
    titulo: (portal ? TITULO_GRUPO_LOCAL[g] : undefined) ?? TITULO_GRUPO[g],
    ayuda: g === 'mi_local' && !portal ? textos.ayudas.avisoMiLocal : null,
    avisos: disponibles
      .filter((c) => TIPOS_AVISO[c].grupo === g)
      .map((c) => ({
        codigo: c,
        etiqueta: (portal ? ETIQUETA_LOCAL[c] : undefined) ?? TIPOS_AVISO[c].etiqueta,
        activo: avisoActivo(c, elegidos, permisos),
        siempre: avisoObligatorio(c),
      })),
  })).filter((g) => g.avisos.length > 0);
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.misAvisos} ayuda={`${textos.ayudas.misAvisos} ${textos.avisos.seGuardaSolo}`} />
      {grupos.length === 0 ? (
        <section aria-label={textos.titulos.misAvisos} className="hoja p-5">
          <p>{textos.mensajes.sinAvisosParaElegir}</p>
        </section>
      ) : (
        <FormularioAvisos grupos={grupos} columnas={!portal} />
      )}
    </div>
  );
}
