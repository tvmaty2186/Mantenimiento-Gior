'use server';

import { revalidatePath } from 'next/cache';
import { completarUbicaciones } from '@/lib/ubicar';
import { readSheet } from 'read-excel-file/node';
import {
  analizarArticulos,
  analizarEquipos,
  analizarLocales,
  normalizarTexto,
  PERMISO_IMPORTAR,
  puede,
  type ResultadoAnalisis,
  type TipoImportacion,
  type ValorCeldaImportada,
} from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { repositorio, modoDemo } from '@/lib/datos';
import { contexto } from '@/lib/contexto';

const TAMANO_MAXIMO = 5 * 1024 * 1024;
const MAX_PROBLEMAS = 300;

export interface Revision {
  tipo: TipoImportacion;
  error?: string;
  columnasIgnoradas?: string[];
  total?: number;
  validas?: number;
  problemas?: Array<{ numero: number; errores: string[] }>;
  /** Primeras filas correctas, para mostrar cómo quedan. */
  muestra?: Array<{ numero: number; nombre: string; detalle: string }>;
  importadas?: number;
}

const tipoValido = (t: unknown): t is TipoImportacion => t === 'locales' || t === 'equipos' || t === 'articulos';

/** Lee el archivo y lo analiza con los datos actuales de la empresa (sin guardar nada). */
async function analizarArchivo(formulario: FormData) {
  const tipo = formulario.get('tipo');
  if (!tipoValido(tipo)) return { error: 'Elegí qué querés importar.' } as const;
  const archivo = formulario.get('archivo');
  if (!(archivo instanceof File) || archivo.size === 0) return { tipo, error: textos.mensajes.elegiArchivo } as const;
  if (archivo.size > TAMANO_MAXIMO) return { tipo, error: textos.mensajes.archivoGrande } as const;
  if (!archivo.name.toLowerCase().endsWith('.xlsx')) return { tipo, error: textos.mensajes.elegiArchivo } as const;

  const { empresa, permisos } = await contexto();
  if (!empresa) return { tipo, error: 'Elegí una empresa.' } as const;
  if (!puede(permisos, PERMISO_IMPORTAR[tipo])) return { tipo, error: 'No tenés permiso para importar esto.' } as const;

  let hoja: ValorCeldaImportada[][];
  try {
    hoja = (await readSheet(Buffer.from(await archivo.arrayBuffer()))) as ValorCeldaImportada[][];
  } catch {
    return { tipo, error: textos.mensajes.archivoIlegible } as const;
  }

  const repo = await repositorio();
  if (tipo === 'locales') {
    const locales = await repo.locales(empresa.id);
    const codigos = new Set(locales.flatMap((l) => (l.codigo ? [normalizarTexto(l.codigo)] : [])));
    return { tipo, empresaId: empresa.id, analisis: analizarLocales(hoja, { codigosExistentes: codigos }) } as const;
  }
  if (tipo === 'articulos') {
    const articulos = await repo.articulos(empresa.id);
    const codigos = new Set(articulos.map((a) => normalizarTexto(a.codigo)));
    return { tipo, empresaId: empresa.id, analisis: analizarArticulos(hoja, { codigosExistentes: codigos }) } as const;
  }
  const [locales, areas, equipos] = await Promise.all([repo.locales(empresa.id), repo.areas(empresa.id), repo.equipos(empresa.id)]);
  const analisis = analizarEquipos(hoja, {
    locales: locales.filter((l) => l.activo),
    areas: areas.filter((a) => a.activo),
    codigosExistentes: new Set(equipos.map((e) => normalizarTexto(e.codigo))),
  });
  return { tipo, empresaId: empresa.id, analisis } as const;
}

function resumir(tipo: TipoImportacion, a: ResultadoAnalisis<{ nombre: string }>, detalle: (d: never) => string): Revision {
  if (a.errorGeneral) return { tipo, error: a.errorGeneral, columnasIgnoradas: a.columnasIgnoradas };
  const problemas = a.filas.filter((f) => f.errores.length > 0);
  return {
    tipo,
    columnasIgnoradas: a.columnasIgnoradas,
    total: a.filas.length,
    validas: a.filas.length - problemas.length,
    problemas: problemas.slice(0, MAX_PROBLEMAS).map((f) => ({ numero: f.numero, errores: f.errores })),
    muestra: a.filas
      .filter((f) => f.datos)
      .slice(0, 10)
      .map((f) => ({ numero: f.numero, nombre: f.datos!.nombre, detalle: detalle(f.datos as never) })),
  };
}

async function revisarYResumir(formulario: FormData): Promise<{ revision: Revision; listo?: () => Promise<Revision> }> {
  const r = await analizarArchivo(formulario);
  if ('error' in r) return { revision: { tipo: r.tipo ?? 'locales', error: r.error } };
  const repo = await repositorio();
  if (r.tipo === 'locales') {
    const revision = resumir('locales', r.analisis, (d: { direccion: string | null; codigo: string | null }) =>
      [d.codigo, d.direccion].filter(Boolean).join(' · '),
    );
    const filas = r.analisis.filas.map((f) => f.datos).filter((d) => d !== null);
    return {
      revision,
      listo: async () => {
        // Los que traen dirección y no coordenadas se ubican solos (ADR 087).
        const g = await repo.importarLocales(r.empresaId, modoDemo() ? filas : await completarUbicaciones(filas));
        return g.ok ? { ...revision, importadas: g.datos.cantidad } : { ...revision, error: g.mensaje };
      },
    };
  }
  if (r.tipo === 'articulos') {
    const revision = resumir('articulos', r.analisis, (d: { codigo: string; unidad: string; marca: string | null }) =>
      [d.codigo, d.unidad, d.marca].filter(Boolean).join(' · '),
    );
    const filas = r.analisis.filas.map((f) => f.datos).filter((d) => d !== null);
    return {
      revision,
      listo: async () => {
        const g = await repo.importarArticulos(r.empresaId, filas);
        return g.ok ? { ...revision, importadas: g.datos.cantidad } : { ...revision, error: g.mensaje };
      },
    };
  }
  const revision = resumir('equipos', r.analisis, (d: { codigo: string | null; marca: string | null; modelo: string | null }) =>
    [d.codigo, d.marca, d.modelo].filter(Boolean).join(' · '),
  );
  const filas = r.analisis.filas.map((f) => f.datos).filter((d) => d !== null);
  return {
    revision,
    listo: async () => {
      const g = await repo.importarEquipos(r.empresaId, filas);
      return g.ok ? { ...revision, importadas: g.datos.cantidad } : { ...revision, error: g.mensaje };
    },
  };
}

/** Paso 1: revisar la planilla y mostrar qué se va a importar y qué hay que corregir. */
export async function revisarPlanilla(formulario: FormData): Promise<Revision> {
  return (await revisarYResumir(formulario)).revision;
}

/**
 * Paso 2: importar. Se vuelve a leer y revisar el mismo archivo (no se confía en lo que mande el navegador)
 * y se guarda solo si todas las filas están bien.
 */
export async function importarPlanilla(formulario: FormData): Promise<Revision> {
  const { revision, listo } = await revisarYResumir(formulario);
  if (revision.error || !listo) return revision;
  if ((revision.problemas?.length ?? 0) > 0) return { ...revision, error: textos.mensajes.filasConProblemas };
  const resultado = await listo();
  if (resultado.importadas) {
    revalidatePath('/admin/locales');
    revalidatePath('/admin/equipos');
    revalidatePath('/admin/stock');
  }
  return resultado;
}
