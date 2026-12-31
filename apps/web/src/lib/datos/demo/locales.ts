import 'server-only';
import { normalizarCodigoQr } from '@gior/shared';
import type { CodigoPermiso } from '@gior/shared';
import { marcasDeLocales } from '@/lib/datos/marcas';
import type { DatosLocal, Equipo, Local, Repositorio, Resultado } from '@/lib/datos/tipos';
import { urlImagenDemo } from './apoyo/archivos';
import { claveMarcaDemo, nombreTipoEquipo } from './apoyo/locales';
import { registrarCambioDemo, tiposDeEmpresa } from './apoyo/nombres';
import { CONFLICTO, puedeEn, SIN_PERMISO, usuarioActual } from './apoyo/permisos';
import { estado } from './estado';
import { repositorioDemo } from './index';
import type { EquipoDemo, LocalDemo } from './tipos';

function aLocal(l: LocalDemo): Local {
  const { empresaId: _e, ...resto } = l;
  const cantidadEquipos = [...estado().equipos.values()].filter((e) => e.localId === l.id && e.activo).length;
  return {
    ...resto, cantidadEquipos, imagenUrl: urlImagenDemo(`local:${l.id}`),
    logoMarcaUrl: l.marca ? urlImagenDemo(claveMarcaDemo(l.empresaId, l.marca)) : null,
  };
}

function aEquipo(e: EquipoDemo): Equipo {
  const { empresaId: _e, ...resto } = e;
  return {
    ...resto,
    localNombre: estado().locales.get(e.localId)?.nombre ?? '',
    areaNombre: e.areaId ? estado().areas.get(e.areaId)?.nombre ?? null : null,
  };
}

function aplicarUbicacion(l: LocalDemo, datos: DatosLocal, puedeValidar: boolean, nuevo: boolean) {
  const cambio = nuevo || datos.lat !== l.lat || datos.lng !== l.lng;
  if (!cambio) return;
  if (datos.lat === null || datos.lng === null) {
    l.ubicacionEstado = 'sin_ubicacion';
    l.ubicacionOrigen = null;
  } else {
    l.ubicacionOrigen = 'panel';
    l.ubicacionEstado = puedeValidar ? 'validada' : 'provisoria';
  }
}

/** Locales, áreas y equipos. */
export const localesDemo = {
  async locales(empresaId) {
    const lista = [...estado().locales.values()].filter((l) => l.empresaId === empresaId);
    const visibles = [];
    for (const l of lista) if (await puedeEn(empresaId, 'locales.ver', l.id)) visibles.push(aLocal(l));
    return visibles.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },
  async marcasLocales(empresaId) {
    if (!(await puedeEn(empresaId, 'locales.ver'))) return [];
    const marcas = [...estado().locales.values()].filter((l) => l.empresaId === empresaId && l.activo).map((l) => l.marca);
    return marcasDeLocales(marcas, (n) => urlImagenDemo(claveMarcaDemo(empresaId, n)));
  },


  async local(empresaId, id) {
    const l = estado().locales.get(id);
    if (!l || l.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.ver', id))) return null;
    return aLocal(l);
  },

  async guardarLocal(empresaId, id, datos, version): Promise<Resultado<{ id: string }>> {
    const repetido = (codigo: string | null, propio: string | null) =>
      codigo !== null &&
      [...estado().locales.values()].some((x) => x.empresaId === empresaId && x.codigo === codigo && x.id !== propio);
    if (datos.lat === null !== (datos.lng === null)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Completá latitud y longitud, o dejá las dos vacías.' };
    }
    if (repetido(datos.codigo, id)) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un local con ese código.' };
    if (id === null) {
      if (!(await puedeEn(empresaId, 'locales.crear'))) return SIN_PERMISO;
      const nuevoId = `loc-${crypto.randomUUID()}`;
      const l: LocalDemo = { ...datos, id: nuevoId, empresaId, ubicacionEstado: 'sin_ubicacion', ubicacionOrigen: null, version: 1 };
      aplicarUbicacion(l, datos, await puedeEn(empresaId, 'locales.validar_ubicacion'), true);
      estado().locales.set(nuevoId, l);
      registrarCambioDemo(empresaId, (await usuarioActual())?.usuarioId ?? null, 'INSERT', 'locales', nuevoId, null, l);
      return { ok: true, datos: { id: nuevoId } };
    }
    const l = estado().locales.get(id);
    if (!l || l.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.editar', id))) return SIN_PERMISO;
    if (l.version !== version) return CONFLICTO;
    const antes = { ...l };
    aplicarUbicacion(l, datos, await puedeEn(empresaId, 'locales.validar_ubicacion', id), false);
    Object.assign(l, datos, { version: l.version + 1 });
    registrarCambioDemo(empresaId, (await usuarioActual())?.usuarioId ?? null, 'UPDATE', 'locales', id, antes, l);
    return { ok: true, datos: { id } };
  },

  async validarUbicacion(empresaId, id, version) {
    const l = estado().locales.get(id);
    if (!l || l.empresaId !== empresaId || !(await puedeEn(empresaId, 'locales.validar_ubicacion', id))) return SIN_PERMISO;
    if (l.version !== version) return CONFLICTO;
    if (l.ubicacionEstado !== 'provisoria') {
      return { ok: false, codigo: 'validacion', mensaje: 'Solo se puede validar una ubicación provisoria.' };
    }
    l.ubicacionEstado = 'validada';
    l.version += 1;
    return { ok: true };
  },

  async areas(empresaId) {
    const u = await usuarioActual();
    if (!u?.membresias[empresaId]) return [];
    return [...estado().areas.values()]
      .filter((a) => a.empresaId === empresaId)
      .map(({ empresaId: _e, ...a }) => a)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async crearArea(empresaId, nombre, color) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const existe = [...estado().areas.values()].some(
      (a) => a.empresaId === empresaId && a.nombre.toLowerCase() === nombre.toLowerCase(),
    );
    if (existe) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un área con ese nombre.' };
    const id = `area-${crypto.randomUUID()}`;
    estado().areas.set(id, { id, empresaId, nombre, color, activo: true, version: 1 });
    return { ok: true, datos: { id } };
  },

  async guardarArea(empresaId, id, datos, version) {
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const a = estado().areas.get(id);
    if (!a || a.empresaId !== empresaId) return SIN_PERMISO;
    if (a.version !== version) return CONFLICTO;
    const repetida = [...estado().areas.values()].some(
      (x) => x.empresaId === empresaId && x.id !== id && x.nombre.toLowerCase() === datos.nombre.toLowerCase(),
    );
    if (repetida) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un área con ese nombre.' };
    Object.assign(a, datos, { version: a.version + 1 });
    return { ok: true };
  },

  async tiposEquipo(empresaId) {
    if (!(await usuarioActual())?.membresias[empresaId]) return [];
    return tiposDeEmpresa(empresaId)
      .map(({ empresaId: _e, ...t }) => ({ ...t }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  },

  async crearTipoEquipo(empresaId, nombre) {
    const puede = await Promise.all(['configuracion.administrar', 'equipos.crear', 'equipos.editar'].map((p) => puedeEn(empresaId, p as CodigoPermiso)));
    if (!puede.some(Boolean)) return SIN_PERMISO;
    const limpio = nombre.trim().replace(/\s+/g, ' ');
    if (!limpio || limpio.length > 60) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 60 letras).' };
    if (tiposDeEmpresa(empresaId).some((t) => t.nombre.toLowerCase() === limpio.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un tipo de equipo con ese nombre.' };
    }
    const id = `tipo-${crypto.randomUUID()}`;
    estado().tiposEquipo.set(id, { id, empresaId, nombre: limpio, activo: true, version: 1 });
    return { ok: true, datos: { id } };
  },

  async guardarTipoEquipo(empresaId, id, datos, version) {
    // Como la tabla public.tipos_equipo y su trigger de renombrar (ADR 111).
    if (!(await puedeEn(empresaId, 'configuracion.administrar'))) return SIN_PERMISO;
    const t = estado().tiposEquipo.get(id);
    if (!t || t.empresaId !== empresaId) return SIN_PERMISO;
    if (t.version !== version) return CONFLICTO;
    const limpio = datos.nombre.trim().replace(/\s+/g, ' ');
    if (!limpio || limpio.length > 60) return { ok: false, codigo: 'validacion', mensaje: 'Escribí el nombre (hasta 60 letras).' };
    if (tiposDeEmpresa(empresaId).some((x) => x.id !== id && x.nombre.toLowerCase() === limpio.toLowerCase())) {
      return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un tipo de equipo con ese nombre.' };
    }
    const anterior = t.nombre.toLowerCase();
    if (limpio !== t.nombre) {
      for (const q of estado().equipos.values()) {
        if (q.empresaId === empresaId && q.tipo?.toLowerCase() === anterior) Object.assign(q, { tipo: limpio, version: q.version + 1 });
      }
      for (const f of estado().formularios.values()) {
        if (f.empresaId === empresaId && f.tiposEquipo?.some((x) => x.toLowerCase() === anterior)) {
          f.tiposEquipo = f.tiposEquipo.map((x) => (x.toLowerCase() === anterior ? limpio : x));
        }
      }
    }
    Object.assign(t, { nombre: limpio, activo: datos.activo, version: t.version + 1 });
    return { ok: true };
  },

  async equipos(empresaId, localId) {
    const lista = [...estado().equipos.values()].filter(
      (e) => e.empresaId === empresaId && (localId === undefined || e.localId === localId),
    );
    const visibles = [];
    for (const e of lista) if (await puedeEn(empresaId, 'equipos.ver', e.localId)) visibles.push(aEquipo(e));
    return visibles.sort((a, b) => a.codigo.localeCompare(b.codigo, 'es'));
  },

  async equipo(empresaId, id) {
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId || !(await puedeEn(empresaId, 'equipos.ver', e.localId))) return null;
    return aEquipo(e);
  },

  async guardarEquipo(empresaId, id, datos, version): Promise<Resultado<{ id: string }>> {
    const local = estado().locales.get(datos.localId);
    if (!local || local.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa.' };
    }
    if (datos.areaId && estado().areas.get(datos.areaId)?.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El área no pertenece a la empresa.' };
    }
    if (datos.fechaInstalacion && datos.garantiaHasta && datos.garantiaHasta < datos.fechaInstalacion) {
      return { ok: false, codigo: 'validacion', mensaje: 'La garantía no puede vencer antes de la instalación.' };
    }
    // Como privado.validar_tipo_de_equipo() (ADR 111): de la lista; el que ya tenía y no cambia, se respeta.
    const tipoAnterior = id ? estado().equipos.get(id)?.tipo ?? null : null;
    if (datos.tipo && datos.tipo !== tipoAnterior) {
      const nombre = nombreTipoEquipo(empresaId, datos.tipo);
      if (!nombre) return { ok: false, codigo: 'validacion', mensaje: 'Elegí un tipo de equipo de la lista.' };
      datos = { ...datos, tipo: nombre };
    }
    const codigoRepetido = (codigo: string, propio: string | null) =>
      [...estado().equipos.values()].some((x) => x.empresaId === empresaId && x.codigo === codigo && x.id !== propio);
    if (id === null) {
      if (!(await puedeEn(empresaId, 'equipos.crear', datos.localId))) return SIN_PERMISO;
      let codigo = datos.codigo;
      if (!codigo) {
        do {
          const n = (estado().contadores.get(empresaId) ?? 0) + 1;
          estado().contadores.set(empresaId, n);
          codigo = `EQ-${String(n).padStart(6, '0')}`;
        } while (codigoRepetido(codigo, null));
      } else if (codigoRepetido(codigo, null)) {
        return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un equipo con ese código.' };
      }
      const nuevoId = `eq-${crypto.randomUUID()}`;
      estado().equipos.set(nuevoId, {
        ...datos, id: nuevoId, empresaId, codigo, codigoQr: crypto.randomUUID().replaceAll('-', ''), version: 1,
      });
      return { ok: true, datos: { id: nuevoId } };
    }
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId || !(await puedeEn(empresaId, 'equipos.editar', e.localId))) return SIN_PERMISO;
    if (e.version !== version) return CONFLICTO;
    const codigo = datos.codigo || e.codigo;
    if (codigoRepetido(codigo, id)) return { ok: false, codigo: 'validacion', mensaje: 'Ya existe un equipo con ese código.' };
    Object.assign(e, datos, { localId: e.localId, codigo, version: e.version + 1 });
    return { ok: true, datos: { id } };
  },

  async trasladarEquipo(empresaId, id, localDestino, motivo, version) {
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId) return SIN_PERMISO;
    if (!(await puedeEn(empresaId, 'equipos.trasladar'))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para trasladar equipos entre locales.' };
    }
    const destino = estado().locales.get(localDestino);
    if (!destino || destino.empresaId !== empresaId) {
      return { ok: false, codigo: 'validacion', mensaje: 'El local no pertenece a la empresa del equipo.' };
    }
    if (e.version !== version) return CONFLICTO;
    if (destino.id === e.localId) return { ok: false, codigo: 'validacion', mensaje: 'El equipo ya está en ese local.' };
    const u = await usuarioActual();
    estado().traslados.push({
      id: crypto.randomUUID(), equipoId: id, fecha: new Date().toISOString(),
      origen: estado().locales.get(e.localId)?.nombre ?? '', destino: destino.nombre,
      motivo: motivo || null, por: u?.nombre ?? null,
    });
    e.localId = destino.id;
    e.version += 1;
    return { ok: true };
  },

  async traslados(empresaId, equipoId) {
    if (!(await repositorioDemo.equipo(empresaId, equipoId))) return [];
    return estado()
      .traslados.filter((t) => t.equipoId === equipoId)
      .map(({ equipoId: _e, ...t }) => t)
      .reverse();
  },

  async importarLocales(empresaId, filas) {
    if (!(await puedeEn(empresaId, 'locales.crear'))) return SIN_PERMISO;
    const creados: string[] = [];
    for (const [i, datos] of filas.entries()) {
      const r = await repositorioDemo.guardarLocal(empresaId, null, datos, null);
      if (!r.ok) {
        for (const id of creados) estado().locales.delete(id); // todo o nada
        return { ok: false, codigo: r.codigo, mensaje: `Fila ${i + 1} de los datos: ${r.mensaje} No se importó nada.` };
      }
      creados.push(r.datos.id);
    }
    return { ok: true, datos: { cantidad: creados.length } };
  },

  async importarEquipos(empresaId, filas) {
    const creados: string[] = [];
    const contador = estado().contadores.get(empresaId);
    for (const [i, datos] of filas.entries()) {
      const r = await repositorioDemo.guardarEquipo(empresaId, null, datos, null);
      if (!r.ok) {
        for (const id of creados) estado().equipos.delete(id); // todo o nada
        if (contador !== undefined) estado().contadores.set(empresaId, contador);
        return { ok: false, codigo: r.codigo, mensaje: `Fila ${i + 1} de los datos: ${r.mensaje} No se importó nada.` };
      }
      creados.push(r.datos.id);
    }
    return { ok: true, datos: { cantidad: creados.length } };
  },

  async asignarQrEquipo(empresaId, id, codigo, version) {
    const e = estado().equipos.get(id);
    if (!e || e.empresaId !== empresaId || !(await puedeEn(empresaId, 'equipos.editar', e.localId))) {
      return { ok: false, codigo: 'sin_permiso', mensaje: 'No tenés permiso para cambiar la etiqueta de este equipo.' };
    }
    if (e.version !== version) return CONFLICTO;
    const nuevo = codigo === null ? crypto.randomUUID().replaceAll('-', '') : normalizarCodigoQr(codigo);
    if (!nuevo) {
      return {
        ok: false, codigo: 'validacion',
        mensaje: 'El código de la etiqueta no es válido: usá de 3 a 64 letras, números, punto, guion o guion bajo.',
      };
    }
    if (nuevo === e.codigoQr) return { ok: false, codigo: 'validacion', mensaje: 'El equipo ya tiene esa etiqueta.' };
    if ([...estado().equipos.values()].some((x) => x.codigoQr === nuevo)) {
      return { ok: false, codigo: 'validacion', mensaje: 'Esa etiqueta ya está en uso en otro equipo. Usá otra.' };
    }
    e.codigoQr = nuevo;
    e.version += 1;
    return { ok: true, datos: { version: e.version } };
  },

  async equipoPorQr(codigoQr) {
    const codigo = normalizarCodigoQr(codigoQr);
    const e = [...estado().equipos.values()].find((x) => x.codigoQr === codigo);
    if (!e || !(await puedeEn(e.empresaId, 'equipos.ver', e.localId))) return null;
    return { id: e.id, empresaId: e.empresaId };
  },
} satisfies Partial<Repositorio>;
