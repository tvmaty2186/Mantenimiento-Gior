import { normalizarTexto } from '@gior/shared';

/** Lo ya cargado en otros locales, para sugerir al escribir (ADR 085). */
export interface SugerenciasLocal {
  marcas: string[];
  localidades: string[];
  sociedades: { razonSocial: string; cuit: string | null }[];
}

type ConDatos = { marca: string | null; localidad: string | null; razonSocial: string | null; cuit: string | null };

const unicos = (valores: (string | null)[]) => {
  const vistos = new Map<string, string>();
  for (const v of valores) if (v && !vistos.has(normalizarTexto(v))) vistos.set(normalizarTexto(v), v);
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'es'));
};

export function sugerenciasLocal(locales: readonly ConDatos[]): SugerenciasLocal {
  const sociedades = new Map<string, { razonSocial: string; cuit: string | null }>();
  for (const l of locales) {
    if (!l.razonSocial) continue;
    const k = normalizarTexto(l.razonSocial);
    const previa = sociedades.get(k);
    if (!previa || (!previa.cuit && l.cuit)) sociedades.set(k, { razonSocial: l.razonSocial, cuit: l.cuit });
  }
  return {
    marcas: unicos(locales.map((l) => l.marca)),
    localidades: unicos(locales.map((l) => l.localidad)),
    sociedades: [...sociedades.values()].sort((a, b) => a.razonSocial.localeCompare(b.razonSocial, 'es')),
  };
}

/** CUIT de una razón social ya conocida (sin importar mayúsculas ni tildes). */
export function cuitDeSociedad(s: SugerenciasLocal, razonSocial: string): string | null {
  const k = normalizarTexto(razonSocial);
  return s.sociedades.find((x) => normalizarTexto(x.razonSocial) === k)?.cuit ?? null;
}
