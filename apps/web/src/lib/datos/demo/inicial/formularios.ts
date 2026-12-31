import 'server-only';
import type { DefinicionFormulario } from '@gior/shared';
import type { EstadoDemo, FormularioDemo } from '../tipos';

/** Formularios de ejemplo: uno publicado con condiciones, uno en borrador y uno archivado. */
export function crearFormularios() {
  const formularios = new Map<string, FormularioDemo>();
  const camara: DefinicionFormulario = {
    version_esquema: 1,
    secciones: [
      {
        id: 's_general',
        titulo: 'Estado general',
        campos: [
          { id: 'c_funciona', tipo: 'si_no', etiqueta: '¿El equipo funciona?', obligatorio: true, config: {} },
          {
            id: 'c_falla', tipo: 'texto_largo', etiqueta: 'Describí la falla', obligatorio: true, config: { max_largo: 2000 },
            condicion: { campo: 'c_funciona', operador: 'igual', valor: false, accion: 'mostrar' },
          },
          {
            id: 'c_temp', tipo: 'medicion', etiqueta: 'Temperatura interior', obligatorio: true,
            ayuda: 'Medila con el termómetro de la puerta.', config: { unidad: '°C', min_ok: -2, max_ok: 4, decimales: 1 },
          },
        ],
      },
      {
        id: 's_control',
        titulo: 'Controles',
        campos: [
          {
            id: 'c_check', tipo: 'checklist', etiqueta: 'Revisión', obligatorio: true,
            config: {
              permitir_na: true,
              items: [
                { id: 'o_burletes', texto: 'Burletes de la puerta' },
                { id: 'o_condensador', texto: 'Condensador limpio' },
                { id: 'o_ventilador', texto: 'Ventiladores funcionando' },
              ],
            },
          },
          {
            id: 'c_foto', tipo: 'imagen', etiqueta: 'Foto del problema', obligatorio: false,
            config: { max: 5, origen: ['camara', 'galeria'] },
            condicion: { campo: 'c_check', operador: 'fuera_de_rango', accion: 'obligar' },
          },
          { id: 'c_obs', tipo: 'texto_corto', etiqueta: 'Observaciones', obligatorio: false, config: { max_largo: 200 } },
        ],
      },
    ],
  };
  const visita: DefinicionFormulario = {
    version_esquema: 1,
    secciones: [
      {
        id: 's_visita',
        titulo: 'Visita',
        campos: [
          {
            id: 'c_tipo', tipo: 'opcion_unica', etiqueta: 'Tipo de trabajo', obligatorio: true,
            config: { opciones: [{ id: 'o_rep', texto: 'Reparación' }, { id: 'o_aj', texto: 'Ajuste' }, { id: 'o_cambio', texto: 'Cambio de pieza' }] },
          },
          { id: 'c_horas', tipo: 'numero', etiqueta: 'Horas trabajadas', obligatorio: false, config: { min: 0, max: 24, decimales: 1 } },
          { id: 'c_firma', tipo: 'firma', etiqueta: 'Firma del encargado', obligatorio: true, config: {} },
        ],
      },
    ],
  };
  const termo: DefinicionFormulario = {
    version_esquema: 1,
    secciones: [
      {
        id: 's_termo',
        titulo: 'Revisión',
        campos: [
          { id: 'c_piloto', tipo: 'si_no', etiqueta: '¿Enciende el piloto?', obligatorio: true, config: {} },
          {
            id: 'c_agua', tipo: 'medicion', etiqueta: 'Temperatura del agua', obligatorio: true,
            config: { unidad: '°C', min_ok: 50, max_ok: 65, decimales: 0 },
          },
          {
            id: 'c_seguridad', tipo: 'checklist', etiqueta: 'Seguridad', obligatorio: true,
            config: {
              permitir_na: false,
              items: [
                { id: 'o_valvula', texto: 'Válvula de seguridad' },
                { id: 'o_gas', texto: 'Sin pérdidas de gas' },
                { id: 'o_ventilacion', texto: 'Ventilación libre' },
              ],
            },
          },
          {
            id: 'c_tareas_termo', tipo: 'tareas_hechas', etiqueta: 'Tareas de limpieza', obligatorio: false,
            config: {
              items: [
                { id: 'o_purgar', texto: 'Purgar el tanque' },
                { id: 'o_quemador', texto: 'Limpiar el quemador' },
                { id: 'o_ordenar', texto: 'Dejar el sector limpio' },
              ],
            },
          },
          { id: 'c_obs_termo', tipo: 'texto_largo', etiqueta: 'Observaciones', obligatorio: false, config: { max_largo: 1000 } },
        ],
      },
    ],
  };
  // ADR 114: recorrida del local con tareas que se vuelven tickets y equipos fuera de servicio.
  const recorrida: DefinicionFormulario = {
    version_esquema: 1,
    secciones: [
      {
        id: 's_salon',
        titulo: 'Salón',
        campos: [
          {
            id: 'c_salon', tipo: 'checklist', etiqueta: 'Estado del salón', obligatorio: true,
            config: { permitir_na: true, items: [{ id: 'o_pintura', texto: 'Pintura' }, { id: 'o_mesas', texto: 'Mesas y sillas' }] },
          },
        ],
      },
      {
        id: 's_equipos',
        titulo: 'Equipos fuera de servicio',
        campos: [
          { id: 'c_hay_fs', tipo: 'si_no', etiqueta: '¿Hay algún equipo fuera de servicio?', obligatorio: true, config: {} },
          {
            id: 'c_equipos_fs', tipo: 'equipos_local', etiqueta: '¿Cuáles?', obligatorio: true,
            condicion: { campo: 'c_hay_fs', operador: 'igual', valor: true, accion: 'mostrar' },
            config: { crear_tickets: true, marcar_fuera_de_servicio: true },
          },
        ],
      },
      {
        id: 's_cierre',
        titulo: 'Cierre',
        campos: [{ id: 'c_tareas', tipo: 'tareas', etiqueta: 'Trabajos a programar', obligatorio: false, config: { max: 20 } }],
      },
    ],
  };
  const vacio: DefinicionFormulario = { version_esquema: 1, secciones: [{ id: 's_1', titulo: 'Sección 1', campos: [] }] };
  const base = (id: string, empresaId: string, nombre: string, extra: Partial<FormularioDemo>): FormularioDemo => ({
    id, empresaId, nombre, descripcion: null, areaId: null, uso: 'general', tiposEquipo: [], estado: 'borrador', versionPublicada: null,
    cambiosSinPublicar: true, actualizadoEn: '2026-11-20T12:00:00.000Z', version: 1, borrador: vacio, versiones: [], ...extra,
  });
  formularios.set('frm-camara', base('frm-camara', 'emp-demo-1', 'Control de cámara frigorífica', {
    descripcion: 'Control mensual de temperatura y estado.', areaId: 'area-0', uso: 'equipo', tiposEquipo: ['Cámara', 'Heladera'],
    estado: 'publicado', versionPublicada: 1,
    cambiosSinPublicar: false, borrador: camara, version: 2,
    versiones: [{ numero: 1, publicadaEn: '2026-11-20T12:00:00.000Z', definicion: structuredClone(camara) }],
  }));
  formularios.set('frm-visita', base('frm-visita', 'emp-demo-1', 'Visita correctiva', {
    descripcion: 'Registro de una reparación.', borrador: visita,
  }));
  formularios.set('frm-termo', base('frm-termo', 'emp-demo-1', 'Revisión de termotanque', {
    descripcion: 'Control de encendido, temperatura y seguridad.', areaId: 'area-4', uso: 'equipo', tiposEquipo: ['Termotanque'],
    estado: 'publicado', versionPublicada: 1,
    cambiosSinPublicar: false, borrador: termo, version: 2,
    versiones: [{ numero: 1, publicadaEn: '2026-11-22T12:00:00.000Z', definicion: structuredClone(termo) }],
  }));
  formularios.set('frm-viejo', base('frm-viejo', 'emp-demo-1', 'Checklist de apertura (anterior)', {
    uso: 'local', estado: 'archivado', versionPublicada: 1, cambiosSinPublicar: false, borrador: visita,
    versiones: [{ numero: 1, publicadaEn: '2026-06-01T12:00:00.000Z', definicion: structuredClone(visita) }],
  }));
  formularios.set('frm-recorrida', base('frm-recorrida', 'emp-demo-1', 'Recorrida general del local', {
    descripcion: 'Recorrida del supervisor: tareas a programar y equipos fuera de servicio.', uso: 'local',
    estado: 'publicado', versionPublicada: 1, cambiosSinPublicar: false, borrador: recorrida, version: 2,
    versiones: [{ numero: 1, publicadaEn: '2026-12-18T12:00:00.000Z', definicion: structuredClone(recorrida) }],
  }));
  formularios.set('frm-cafe', base('frm-cafe', 'emp-demo-2', 'Limpieza de cafetera', { borrador: vacio }));
  return formularios;
}

/** Respuesta ya enviada del formulario de la OT finalizada (ot-3). */
export function crearRespuestas() {
  const respuestas: EstadoDemo['respuestas'] = new Map();
  respuestas.set('ot-3|frm-camara', {
    id: 'resp-ot-3', estado: 'enviada',
    valores: {
      c_funciona: true, c_temp: 6.5,
      c_check: { o_burletes: 'no_ok', o_condensador: 'ok', o_ventilador: 'ok' },
      c_obs: 'Burlete cambiado; volver a medir mañana.',
    },
    noConforme: true, camposNoConformes: ['c_temp', 'c_check'],
    enviadaEn: '2026-12-03T16:25:00.000Z', enviadaPor: 'Tomás Técnico', enviadaPorId: 'usr-tec',
    actualizadoEn: '2026-12-03T16:25:00.000Z', version: 2,
  });
  return respuestas;
}
