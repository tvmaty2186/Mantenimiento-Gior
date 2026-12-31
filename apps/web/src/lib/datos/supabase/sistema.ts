import 'server-only';
import { ACTOR_BORRADAS, ACTOR_SISTEMA } from '@/lib/datos/tipos';
import type { CambioResumen, CasoError, GrupoError, Repositorio } from '@/lib/datos/tipos';
import { inicioDia, sumarDias } from '@/lib/fechas';
import {
  camposCambiados, codigoNumero, idsParaDescribir, POR_PAGINA_HISTORIAL, resumenCambios, TABLAS_OCULTAS,
  tituloRegistro,
} from '@/lib/historial';
import type { ContextoRegistro } from '@/lib/historial';
import { clienteServidor } from '@/lib/supabase/servidor';
import { nombres, traducir } from './comun';

interface FilaAuditoria {
  id: string;
  creado_en: string;
  accion: 'INSERT' | 'UPDATE' | 'DELETE';
  tabla: string;
  registro_id: string | null;
  actor_id: string | null;
  actor_tipo: string;
  datos_antes: Record<string, unknown> | null;
  datos_despues: Record<string, unknown> | null;
}

function aCambio(x: FilaAuditoria, n: Map<string, string>, codigos: Map<string, string>): CambioResumen {
  const campos = camposCambiados(x.accion, x.datos_antes, x.datos_despues);
  const c: ContextoRegistro = { tabla: x.tabla, nombres: n, codigos };
  return {
    id: x.id, creadoEn: x.creado_en, accion: x.accion, tabla: x.tabla, registroId: x.registro_id, actorId: x.actor_id,
    actorNombre: x.actor_id ? n.get(x.actor_id) ?? null : null, actorTipo: x.actor_tipo,
    titulo: tituloRegistro(x.datos_antes, x.datos_despues, c), campos,
    resumen: resumenCambios(x.accion, x.datos_antes, x.datos_despues, campos),
  };
}

/** Nombres de personas y códigos (OT-000012) para describir filas del historial que no tienen nombre propio. */
async function contextoHistorial(empresaId: string, filas: FilaAuditoria[]) {
  const sb = await clienteServidor();
  const { personas, referencias } = idsParaDescribir(filas.map((x) => ({ antes: x.datos_antes, despues: x.datos_despues })));
  const n = await nombres(empresaId, [...filas.map((x) => x.actor_id), ...personas]);
  const codigos = new Map<string, string>();
  const prefijos: Record<string, string> = { ordenes_trabajo: 'OT', tickets: 'TK', solicitudes: 'SOL', entregas: 'ENT' };
  for (const [tabla, ids] of referencias) {
    const lista = [...ids];
    for (let i = 0; i < lista.length; i += 150) {
      const { data } = await sb.from(tabla).select('id, numero').eq('empresa_id', empresaId).in('id', lista.slice(i, i + 150));
      for (const r of (data ?? []) as Array<{ id: string; numero: number }>) codigos.set(r.id, codigoNumero(prefijos[tabla]!, r.numero));
    }
  }
  return { n, codigos };
}

const COLUMNAS_GRUPO_ERROR = 'id, origen, mensaje, cantidad, primera_vez, ultima_vez, ultima_version, estado, issue_numero, nota, version';

function aGrupoError(g: Record<string, unknown>): GrupoError {
  return {
    id: g.id as string,
    origen: g.origen as GrupoError['origen'],
    mensaje: g.mensaje as string,
    cantidad: Number(g.cantidad),
    primeraVez: g.primera_vez as string,
    ultimaVez: g.ultima_vez as string,
    ultimaVersion: g.ultima_version as string | null,
    estado: g.estado as GrupoError['estado'],
    issueNumero: g.issue_numero === null ? null : Number(g.issue_numero),
    nota: g.nota as string | null,
    version: g.version as number,
  };
}

/** Historial de cambios, preferencias y errores. */
export const sistemaSupabase = {
  async historial(empresaId, f) {
    const sb = await clienteServidor();
    // "Personas borradas" (informe 16/12): quien hizo el cambio ya no es parte de la empresa.
    let actuales: string[] = [];
    if (f.actorId === ACTOR_BORRADAS) {
      const { data, error } = await sb.rpc('personal_empresa', { p_empresa: empresaId });
      if (error) throw error;
      actuales = ((data ?? []) as Array<{ id: string }>).map((p) => p.id);
    }
    // Una página, y una fila más para saber si hay otra (ADR 158).
    const primera = ((f.pagina ?? 1) - 1) * POR_PAGINA_HISTORIAL;
    let q = sb
      .from('auditoria')
      .select('id, creado_en, accion, tabla, registro_id, actor_id, actor_tipo, datos_antes, datos_despues')
      .eq('empresa_id', empresaId)
      .gte('creado_en', inicioDia(f.desde))
      .lt('creado_en', inicioDia(sumarDias(f.hasta, 1)))
      .not('tabla', 'in', `(${TABLAS_OCULTAS.join(',')})`)
      .order('creado_en', { ascending: false })
      .order('id', { ascending: false })
      .range(primera, primera + POR_PAGINA_HISTORIAL);
    if (f.tabla) q = q.eq('tabla', f.tabla);
    if (f.actorId === ACTOR_SISTEMA) q = q.is('actor_id', null);
    else if (f.actorId === ACTOR_BORRADAS) {
      q = q.not('actor_id', 'is', null);
      if (actuales.length) q = q.not('actor_id', 'in', `(${actuales.join(',')})`);
    } else if (f.actorId) q = q.eq('actor_id', f.actorId);
    const { data, error } = await q;
    if (error) throw error;
    const filas = (data ?? []) as FilaAuditoria[];
    const { n, codigos } = await contextoHistorial(empresaId, filas);
    return filas.map((x) => aCambio(x, n, codigos));
  },

  async cambio(empresaId, id) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('auditoria')
      .select('id, creado_en, accion, tabla, registro_id, actor_id, actor_tipo, datos_antes, datos_despues')
      .eq('empresa_id', empresaId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const x = data as FilaAuditoria;
    const { n, codigos } = await contextoHistorial(empresaId, [x]);
    return { ...aCambio(x, n, codigos), antes: x.datos_antes, despues: x.datos_despues };
  },

  async preferencia(clave, empresaId) {
    const sb = await clienteServidor();
    let consulta = sb.from('preferencias_usuario').select('valor').eq('clave', clave);
    consulta = empresaId ? consulta.eq('empresa_id', empresaId) : consulta.is('empresa_id', null);
    const { data } = await consulta.maybeSingle();
    return data?.valor ?? null;
  },

  async guardarPreferencia(clave, valor, empresaId) {
    const sb = await clienteServidor();
    const { error } = await sb.rpc('guardar_preferencia', { p_clave: clave, p_valor: valor, p_empresa: empresaId });
    if (error) console.error('No se pudo guardar la preferencia', error);
  },

  async reportarError(r) {
    try {
      const sb = await clienteServidor();
      const { error } = await sb.rpc('reportar_error', {
        p_origen: r.origen, p_mensaje: r.mensaje, p_pila: r.pila, p_ruta: r.ruta, p_version: r.version,
        p_dispositivo: r.dispositivo, p_empresa: r.empresaId, p_ocurrido_en: r.ocurridoEn,
      });
      if (error) console.error('No se pudo reportar el error', error.message);
    } catch (e) {
      console.error('No se pudo reportar el error', e);
    }
  },

  async gruposErrores() {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('errores_grupos').select(COLUMNAS_GRUPO_ERROR).order('ultima_vez', { ascending: false }).limit(500);
    if (error) throw error;
    return (data ?? []).map(aGrupoError);
  },

  async grupoError(id) {
    const sb = await clienteServidor();
    const { data, error } = await sb.from('errores_grupos').select(COLUMNAS_GRUPO_ERROR).eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const { data: casos, error: e2 } = await sb
      .from('errores_sistema')
      .select('id, mensaje, pila, ruta, version_sis, dispositivo, ocurrido_en')
      .eq('grupo_id', id)
      .order('ocurrido_en', { ascending: false })
      .limit(20);
    if (e2) throw e2;
    return {
      grupo: aGrupoError(data),
      casos: (casos ?? []).map(
        (c): CasoError => ({
          id: c.id as string,
          mensaje: c.mensaje as string,
          pila: c.pila as string | null,
          ruta: c.ruta as string | null,
          versionSistema: c.version_sis as string | null,
          dispositivo: c.dispositivo as string | null,
          ocurridoEn: c.ocurrido_en as string,
        }),
      ),
    };
  },

  async cambiarEstadoError(id, d, version) {
    const sb = await clienteServidor();
    const { data, error } = await sb
      .from('errores_grupos')
      .update({ estado: d.estado, nota: d.nota, issue_numero: d.issueNumero, version })
      .eq('id', id)
      .select('version');
    if (error) return traducir(error);
    if (!data?.length) return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para hacer esto.' };
    return { ok: true, datos: { version: data[0]!.version as number } };
  },
} satisfies Partial<Repositorio>;
