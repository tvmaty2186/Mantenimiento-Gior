import type { CodigoPermiso, PermisosEfectivos } from '@gior/shared';
import { puede } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import type { Ficha } from './tipos';

/** Orden de Ayuda: los mismos grupos que el menú de arriba. Cada ficha, con la pantalla que explica. */
export const GRUPOS_AYUDA: Array<{ titulo: string; fichas: Array<[id: string, ruta?: string]> }> = [
  {
    titulo: textos.ayuda.primerosPasos,
    fichas: [['inicio', '/admin'], ['ayuda'], ['mis-avisos', '/admin/avisos'], ['mi-legajo', '/admin/mi-legajo'], ['fechas-y-horas'], ['fotos-y-archivos'], ['bienvenida']],
  },
  {
    titulo: textos.menu.operacion,
    fichas: [
      ['tablero-por-local', '/admin/tablero'], ['reportes', '/admin/reportes'],
      ['nuevo-ticket', '/admin/tickets'], ['sugerencia-ia', '/admin/tickets'], ['tickets-en-una-ot', '/admin/tickets'],
      ['nueva-ot', '/admin/ordenes'], ['asignar-tecnicos', '/admin/ordenes'], ['ficha-ot', '/admin/ordenes'], ['informe-de-trabajo', '/admin/ordenes'],
      ['recorridas', '/admin/recorridas'], ['agenda', '/admin/agenda'],
      ['planes', '/admin/planes'], ['planes-varios', '/admin/planes'], ['calendario-preventivo', '/admin/planes'],
    ],
  },
  { titulo: textos.menu.activos, fichas: [['locales', '/admin/locales'], ['documentos', '/admin/documentos'], ['tipos-equipo', '/admin/equipos']] },
  {
    titulo: textos.menu.personal,
    fichas: [
      ['personal', '/admin/personal'], ['usuarios', '/admin/usuarios'], ['tecnicos', '/admin/tecnicos'], ['cuadrillas', '/admin/tecnicos/cuadrillas'],
      ['cuadrillas-en-vivo', '/admin/tecnicos/en-vivo'], ['indicadores-tecnicos', '/admin/tecnicos/indicadores'], ['planilla-turnos', '/admin/turnos'], ['turnos', '/admin/turnos'],
      ['vehiculos', '/admin/vehiculos'], ['proveedores', '/admin/proveedores'], ['seguimiento', '/admin/seguimiento'],
      ['control-visitas', '/admin/seguimiento/visitas'], ['seguimiento-configuracion', '/admin/seguimiento/configuracion'],
    ],
  },
  {
    titulo: textos.menu.materiales,
    fichas: [
      ['solicitudes', '/admin/solicitudes'], ['entregas', '/admin/entregas'], ['comprobantes', '/admin/entregas'],
      ['stock', '/admin/stock'], ['herramientas', '/admin/herramientas'], ['auditorias', '/admin/auditorias'],
    ],
  },
  {
    titulo: textos.menu.configuracion,
    fichas: [
      ['configuracion', '/admin/configuracion'], ['mi-empresa', '/admin/mi-empresa'], ['roles', '/admin/roles'], ['enlaces', '/admin/enlaces'],
      ['formularios', '/admin/formularios'], ['despacho', '/admin/despacho'], ['historial', '/admin/historial'],
      ['empresas', '/admin/empresas'], ['marca', '/admin/marca'], ['errores', '/admin/errores'], ['copias-de-seguridad'],
    ],
  },
  { titulo: textos.ayuda.otrasPantallas, fichas: [['app'], ['app-auditorias'], ['portal']] },
];

/** Lo que más se pregunta: abre la respuesta sin buscar. `[pregunta, ficha, tema]` */
export const FRECUENTES: Array<[pregunta: string, ficha: string, tema: string]> = [
  [textos.preguntasAyuda.crearOt, 'nueva-ot', 'crear-la-ot-empezando-por-el-local'],
  [textos.preguntasAyuda.asignarOt, 'asignar-tecnicos', 'asignar'],
  [textos.preguntasAyuda.mandarProveedor, 'asignar-tecnicos', 'mandar-un-proveedor-y-cerrar-su-trabajo'],
  [textos.preguntasAyuda.entregarPedido, 'solicitudes', 'entregar-un-pedido-en-un-toque-panol'],
  [textos.preguntasAyuda.invitar, 'usuarios', 'invitar-a-una-persona-con-su-legajo'],
  [textos.preguntasAyuda.contrasena, 'usuarios', 'poner-una-contrasena-nueva-a-una-persona'],
  [textos.preguntasAyuda.tareasParaTildar, 'formularios', 'armar-una-lista-de-tareas-para-tildar'],
  [textos.preguntasAyuda.reporteExcel, 'reportes', 'bajarlo-a-excel'],
];
export const FRECUENTES_LOCAL: typeof FRECUENTES = [
  [textos.preguntasAyuda.reportar, 'portal', 'reportar-un-problema'],
  [textos.preguntasAyuda.quedoBien, 'portal', 'quedo-bien-pedido-resuelto'],
  [textos.preguntasAyuda.whatsapp, 'portal', 'escribir-por-whatsapp'],
  [textos.preguntasAyuda.avisosCelular, 'portal', 'avisos-en-este-celular'],
];

export interface QuienMira {
  permisos: PermisosEfectivos;
  esSuperadmin: boolean | undefined;
  usaStock: boolean;
}

/** Cada uno ve la ayuda de las pantallas que puede usar; lo de la app sirve a todo el panel para acompañar a los técnicos. */
export function veFicha(f: Ficha, q: QuienMira): boolean {
  if (f.perfil === 'tecnicos') return true;
  if (f.id === 'stock' && !q.usaStock) return false;
  if (f.soloSuperadmin) return !!q.esSuperadmin;
  return !!q.esSuperadmin || f.permisos.length === 0 || f.permisos.some((p) => puede(q.permisos, p as CodigoPermiso));
}

/** Fichas de la pantalla donde estaba la persona: las de la ruta más específica. */
export function fichasDeRuta(ruta: string, visibles: string[]): string[] {
  const de = GRUPOS_AYUDA.flatMap((g) => g.fichas).filter(
    ([id, r]) => r && visibles.includes(id) && (ruta === r || (r !== '/admin' && ruta.startsWith(`${r}/`))),
  );
  const largo = Math.max(0, ...de.map(([, r]) => r!.length));
  return de.filter(([, r]) => r!.length === largo).map(([id]) => id);
}
