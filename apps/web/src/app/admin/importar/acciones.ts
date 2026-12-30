'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { completarUbicaciones } from '@/lib/ubicar';
import { readSheet } from 'read-excel-file/node';
import {
  analizarArticulos,
  analizarEquipos,
  analizarHerramientas,
  analizarPersonal,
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

/** Adonde lleva el enlace de invitación (igual que en Personal). */
async function urlBienvenida() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}/bienvenida`;
}

const TAMANO_MAXIMO = 5 * 1024 * 1024;
const MAX_PROBLEMAS = 300;

export interface Revision {
  tipo: TipoImportacion;
  error?: string;
  columnasIgnoradas?: string[];
  total?: number;
  validas?: number;
  problemas?: Array<{ numero: number; errores: string[] }>;
  /** Filas cuyo código ya existe: se saltean (ADR 184). */
  saltadas?: Array<{ numero: number; errores: string[] }>;
  /** Primeras filas correctas, para mostrar cómo quedan. */
  muestra?: Array<{ numero: number; nombre: string; detalle: string }>;
  importadas?: number;
}

const tipoValido = (t: unknown): t is TipoImportacion =>
  t === 'locales' || t === 'equipos' || t === 'articulos' || t === 'herramientas' || t === 'personal';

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
  if (tipo === 'herramientas') {
    const [depositos, herramientas] = await Promise.all([repo.depositos(empresa.id), repo.herramientas(empresa.id)]);
    const analisis = analizarHerramientas(hoja, {
      depositos: depositos.filter((d) => d.activo),
      codigosExistentes: new Set(herramientas.map((h) => normalizarTexto(h.codigo))),
    });
    return { tipo, empresaId: empresa.id, analisis } as const;
  }
  if (tipo === 'personal') {
    const [roles, locales] = await Promise.all([repo.rolesAsignables(empresa.id), repo.locales(empresa.id)]);
    const analisis = analizarPersonal(hoja, { roles, locales: locales.filter((l) => l.activo), emailsExistentes: new Set() });
    return { tipo, empresaId: empresa.id, analisis } as const;
  }
  const [locales, areas, equipos, tipos] = await Promise.all([
    repo.locales(empresa.id), repo.areas(empresa.id), repo.equipos(empresa.id), repo.tiposEquipo(empresa.id),
  ]);
  const analisis = analizarEquipos(hoja, {
    locales: locales.filter((l) => l.activo),
    areas: areas.filter((a) => a.activo),
    tiposEquipo: tipos.filter((t) => t.activo).map((t) => t.nombre),
    codigosExistentes: new Set(equipos.map((e) => normalizarTexto(e.codigo))),
  });
  return { tipo, empresaId: empresa.id, analisis } as const;
}

function resumir(tipo: TipoImportacion, a: ResultadoAnalisis<{ nombre: string }>, detalle: (d: never) => string): Revision {
  if (a.errorGeneral) return { tipo, error: a.errorGeneral, columnasIgnoradas: a.columnasIgnoradas };
  // Lo único que tiene es que ya existe: se saltea, no es un problema para corregir.
  const saltada = (f: (typeof a.filas)[number]) => !!f.yaExiste && f.errores.length === 1;
  const problemas = a.filas.filter((f) => f.errores.length > 0 && !saltada(f));
  const saltadas = a.filas.filter(saltada);
  return {
    tipo,
    columnasIgnoradas: a.columnasIgnoradas,
    total: a.filas.length,
    validas: a.filas.filter((f) => f.datos).length,
    problemas: problemas.slice(0, MAX_PROBLEMAS).map((f) => ({ numero: f.numero, errores: f.errores })),
    saltadas: saltadas.slice(0, MAX_PROBLEMAS).map((f) => ({ numero: f.numero, errores: f.errores })),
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
  if (r.tipo === 'herramientas') {
    const revision = resumir('herramientas', r.analisis, (d: { codigo: string; marca: string | null }) => [d.codigo, d.marca].filter(Boolean).join(' · '));
    const filas = r.analisis.filas.map((f) => f.datos).filter((d) => d !== null);
    return {
      revision,
      listo: async () => {
        // Una por una, como el alta a mano. Si una falla, se avisa cuántas quedaron.
        let cantidad = 0;
        for (const d of filas) {
          const g = await repo.guardarHerramienta(r.empresaId, null, d, null);
          if (!g.ok) return { ...revision, importadas: cantidad, error: `${d.codigo}: ${g.mensaje}` };
          cantidad++;
        }
        return { ...revision, importadas: cantidad };
      },
    };
  }
  if (r.tipo === 'personal') {
    const revision = resumir('personal', r.analisis, (d: { email: string | null; telefono: string | null }) => d.email ?? d.telefono ?? textos.ayudas.sinContacto);
    const filas = r.analisis.filas.map((f) => f.datos).filter((d) => d !== null);
    return {
      revision,
      listo: async () => {
        // Quedan como invitaciones sin mandar (canal WhatsApp arma el enlace y no manda nada).
        // La invitación se manda después desde Personal, por mail o WhatsApp.
        const url = await urlBienvenida();
        let cantidad = 0;
        for (const d of filas) {
          const nombreUsuario = d.email ? undefined : await repo.proponerNombreUsuario(d.nombre, d.apellido ?? '');
          const g = await repo.invitarUsuario(
            r.empresaId,
            {
              email: d.email ?? '',
              nombre: d.nombre,
              ...(d.apellido ? { apellido: d.apellido } : {}),
              ...(d.telefono ? { telefono: d.telefono } : {}),
              ...(nombreUsuario ? { nombreUsuario } : {}),
              canal: 'whatsapp',
              rolId: d.rolId,
              locales: d.locales,
            },
            url,
          );
          if (!g.ok) return { ...revision, importadas: cantidad, error: `${d.nombre}: ${g.mensaje}` };
          cantidad++;
        }
        return { ...revision, importadas: cantidad };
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
 * y se guardan las filas que están bien (ADR 184): las que tienen problemas quedan para corregir y subir después,
 * y las que ya existen se saltean.
 */
export async function importarPlanilla(formulario: FormData): Promise<Revision> {
  const { revision, listo } = await revisarYResumir(formulario);
  if (revision.error || !listo) return revision;
  if (!revision.validas) return { ...revision, error: textos.oficina.nadaParaImportar };
  const resultado = await listo();
  if (resultado.importadas) {
    revalidatePath('/admin/locales');
    revalidatePath('/admin/equipos');
    revalidatePath('/admin/stock');
    revalidatePath('/admin/herramientas');
    revalidatePath('/admin/personal');
  }
  return resultado;
}

/**
 * Las filas con problemas, con el error en una columna al lado, para corregirlas en Excel y volver a subirlas
 * (ADR 184). Devuelve el archivo en base64 (lo baja el navegador).
 */
export async function planillaConProblemas(formulario: FormData): Promise<{ archivo?: string; error?: string }> {
  const { revision } = await revisarYResumir(formulario);
  if (revision.error) return { error: revision.error };
  const archivo = formulario.get('archivo');
  if (!(archivo instanceof File)) return { error: textos.mensajes.elegiArchivo };
  const hoja = (await readSheet(Buffer.from(await archivo.arrayBuffer()))) as ValorCeldaImportada[][];
  const errores = new Map((revision.problemas ?? []).map((p) => [p.numero, p.errores.join(' ')]));
  const [titulos = []] = hoja;
  const celda = (v: ValorCeldaImportada) =>
    v === null || v === undefined ? null : v instanceof Date ? { value: v, type: Date, format: 'dd/mm/yyyy' } : typeof v === 'number' ? { value: v, type: Number } : { value: String(v), type: String };
  const filas = [
    [{ value: textos.oficina.columnaProblema, fontWeight: 'bold', backgroundColor: '#fde2e1' }, ...titulos.map((t) => ({ value: String(t ?? ''), fontWeight: 'bold', backgroundColor: '#e2e8f0' }))],
    ...[...errores].map(([numero, error]) => [{ value: error, type: String }, ...(hoja[numero - 1] ?? []).map(celda)]),
  ];
  const { default: writeExcelFile } = await import('write-excel-file/node');
  const buffer = await writeExcelFile(filas as never, { columns: [{ width: 60 }, ...titulos.map(() => ({ width: 18 }))] } as never).toBuffer();
  return { archivo: Buffer.from(buffer).toString('base64') };
}
