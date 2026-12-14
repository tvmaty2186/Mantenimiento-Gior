/**
 * Ubicación de un local a partir de su dirección y localidad (ADR 087).
 * Primero el servicio de direcciones del Estado (georef, datos.gob.ar); si no encuentra, OpenStreetMap.
 * La ubicación queda "provisoria" hasta que alguien la valide en el local.
 */

/** Primera dirección de las que trae el texto ("Bulnes 2772 - Av. Libertador 2410" → "Bulnes 2772"), sin "/80". */
export function limpiarDireccion(texto: string): string {
  return (texto.split(/\s+-\s+|\s*\/\s*|,|\(/)[0] ?? '').replace(/\s+/g, ' ').trim();
}

/** La localidad es la Ciudad de Buenos Aires. Sin localidad se toma la Ciudad (donde están casi todos los locales). */
export function esCaba(localidad: string | null | undefined): boolean {
  const t = (localidad ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  return t === '' || /^(caba|capital|capital federal|ciudad de buenos aires|ciudad autonoma de buenos aires|c\.?a\.?b\.?a\.?)$/.test(t);
}

/** Dentro de la Argentina continental (descarta resultados de otro país). */
export function enArgentina(lat: number, lng: number): boolean {
  return lat > -55.5 && lat < -21.5 && lng > -74 && lng < -53.5;
}

type Punto = { lat: number; lng: number };

async function pedir(url: string): Promise<unknown> {
  const r = await fetch(url, { headers: { 'User-Agent': 'gior-mantenimiento/1.0' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) return null;
  return r.json();
}

async function georef(direccion: string, localidad: string | null): Promise<Punto | null> {
  const p = new URLSearchParams({ direccion, max: '1' });
  if (esCaba(localidad)) p.set('provincia', '02');
  else {
    p.set('provincia', '06');
    if (localidad) p.set('departamento', localidad);
  }
  const r = (await pedir(`https://apis.datos.gob.ar/georef/api/direcciones?${p}`)) as {
    direcciones?: Array<{ ubicacion: { lat: number | null; lon: number | null } }>;
  } | null;
  const u = r?.direcciones?.[0]?.ubicacion;
  return u?.lat != null && u.lon != null ? { lat: u.lat, lng: u.lon } : null;
}

async function osm(direccion: string, localidad: string | null): Promise<Punto | null> {
  const lugar = esCaba(localidad) ? 'Ciudad Autónoma de Buenos Aires' : `${localidad}, Buenos Aires`;
  const p = new URLSearchParams({ q: `${direccion}, ${lugar}, Argentina`, format: 'json', limit: '1', countrycodes: 'ar' });
  const r = (await pedir(`https://nominatim.openstreetmap.org/search?${p}`)) as Array<{ lat: string; lon: string; type?: string }> | null;
  const x = r?.[0];
  // Solo una dirección con número: una calle entera dejaría el punto en cualquier lado.
  if (!x || !/\d/.test(direccion) || x.type === 'residential' || x.type === 'primary' || x.type === 'secondary') return null;
  return { lat: Number(x.lat), lng: Number(x.lon) };
}

/** Busca la ubicación; si no la encuentra o falla la red, devuelve null (el local queda "sin ubicación"). */
export async function ubicarDireccion(direccion: string | null, localidad: string | null): Promise<Punto | null> {
  const d = limpiarDireccion(direccion ?? '');
  if (!d) return null;
  for (const buscar of [georef, osm]) {
    try {
      const p = await buscar(d, localidad);
      if (p && enArgentina(p.lat, p.lng)) return { lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 };
    } catch {
      // Sin red o servicio caído: se prueba el siguiente.
    }
  }
  return null;
}

/** Completa lat/lng de los locales con dirección y sin ubicación (de a 5 a la vez). */
export async function completarUbicaciones<T extends { direccion: string | null; localidad: string | null; lat: number | null; lng: number | null }>(
  locales: T[],
): Promise<T[]> {
  const salida = [...locales];
  for (let i = 0; i < salida.length; i += 5) {
    await Promise.all(
      salida.slice(i, i + 5).map(async (l, j) => {
        if (l.lat !== null || !l.direccion) return;
        const p = await ubicarDireccion(l.direccion, l.localidad);
        if (p) salida[i + j] = { ...l, lat: p.lat, lng: p.lng };
      }),
    );
  }
  return salida;
}
