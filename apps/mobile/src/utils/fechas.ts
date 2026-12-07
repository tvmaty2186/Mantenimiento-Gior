/** Valores de fecha y hora con el mismo formato que el panel (ADR 013): aaaa-mm-dd, hh:mm, aaaa-mm-ddThh:mm. */
export type TipoFecha = 'fecha' | 'hora' | 'fecha_hora';

const dos = (n: number) => String(n).padStart(2, '0');

export function aValor(d: Date, tipo: TipoFecha): string {
  const fecha = `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  const hora = `${dos(d.getHours())}:${dos(d.getMinutes())}`;
  return tipo === 'fecha' ? fecha : tipo === 'hora' ? hora : `${fecha}T${hora}`;
}

export function desdeValor(v: unknown, tipo: TipoFecha): Date {
  if (typeof v !== 'string' || !v) return new Date();
  if (tipo === 'hora') {
    const [h, m] = v.split(':').map(Number);
    const d = new Date();
    d.setHours(h ?? 0, m ?? 0, 0, 0);
    return d;
  }
  const d = new Date(tipo === 'fecha' ? `${v}T12:00:00` : v);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

/** Para mostrar: dd/mm/aaaa, hh:mm o dd/mm/aaaa hh:mm. */
export function mostrarValor(v: unknown, tipo: TipoFecha): string {
  if (typeof v !== 'string' || !v) return '';
  if (tipo === 'hora') return v;
  const d = desdeValor(v, tipo);
  const fecha = `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()}`;
  return tipo === 'fecha' ? fecha : `${fecha} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}

/** Fecha y hora de un instante (ISO) en formato dd/mm/aaaa hh:mm, sin depender del idioma del celular. */
export function fechaHora(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
}
