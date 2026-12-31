import 'server-only';
import { puedeEn } from './permisos';

/** Como privado.proxima_auditoria: un día al azar (unos 30/porMes días después) y una hora al azar del horario, hora de Argentina. */
export function proximaAuditoriaDemo(desde: number, porMes: number, horaDesde: number, horaHasta: number): string {
  const AR = -3 * 3600_000;
  const dia = new Date(desde + (30 / porMes) * (0.5 + Math.random()) * 86400_000 + AR);
  dia.setUTCHours(0, 0, 0, 0);
  const minutos = horaDesde * 60 + Math.floor(Math.random() * (horaHasta - horaDesde) * 60);
  let res = dia.getTime() + minutos * 60_000 - AR;
  if (res <= desde) res += 86400_000;
  return new Date(res).toISOString();
}

export async function gestionaAuditoriasDemo(empresaId: string) {
  return (await puedeEn(empresaId, 'herramientas.auditar')) || (await puedeEn(empresaId, 'herramientas.administrar'));
}
