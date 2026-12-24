import { textos } from '@gior/ui';

/** Dibujos de Cuadrillas en vivo (ADR 155). Son decorativos: el nombre y el estado van siempre en texto al lado. */
export const COLOR_SUELTO = '#4b5260';

const PELOS = ['#3b2417', '#1d1a1a', '#8a4b20', '#5b3a1e'];
/** Siempre el mismo dibujo para la misma persona. */
const suma = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);

/** Técnico con casco y chaleco del color de su cuadrilla. */
export function DibujoTecnico({ id, color, className, gris = false, recorte = '0 0 60 104' }: { id: string; color: string; className?: string; gris?: boolean; recorte?: string }) {
  const pelo = PELOS[suma(id) % PELOS.length];
  const piel = '#e3a97e';
  return (
    <svg viewBox={recorte} preserveAspectRatio="xMidYMax meet" aria-hidden="true" className={className} style={gris ? { filter: 'grayscale(0.7)', opacity: 0.75 } : undefined}>
      <ellipse cx="30" cy="100" rx="19" ry="3.5" fill="#0002" />
      <path d="M19 68h10v27H18zM31 68h10l1 27H31z" fill="#334155" />
      <path d="M15 93h14v6H14q-1-5 1-6zM31 93h14q3 2 2 6H31z" fill="#1f2937" />
      <path d="M12 45q0-8 8-8h20q8 0 8 8v23H12z" fill={color} />
      <path d="M20 37h4v31h-4zM36 37h4v31h-4zM12 55h36v4H12z" fill="#fde68a" />
      <path d="M12 44q-5 2-5 9v13h6V46zM48 44q5 2 5 9v13h-6V46z" fill="#475569" />
      <circle cx="10" cy="68" r="3.6" fill={piel} />
      <circle cx="50" cy="68" r="3.6" fill={piel} />
      <rect x="26" y="32" width="8" height="7" fill={piel} />
      <path d="M17 15h26v11q0 11-13 11T17 26z" fill={piel} />
      <path d="M16 15h4v9h-3zM40 15h4l-1 9h-3z" fill={pelo} />
      <circle cx="24.5" cy="23" r="1.7" fill="#1f2937" />
      <circle cx="35.5" cy="23" r="1.7" fill="#1f2937" />
      <path d="M26 29q4 3 8 0" stroke="#7c2d12" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <path d="M16 15Q16 2 30 2t14 13z" fill="#facc15" />
      <path d="M27 2h6v12h-6z" fill="#eab308" />
      <rect x="12" y="13" width="36" height="4.5" rx="2.2" fill="#eab308" />
    </svg>
  );
}

/** La cara en un círculo con el color de su cuadrilla. */
export function CaraTecnico({ id, color, gris = false }: { id: string; color: string; gris?: boolean }) {
  return (
    <span aria-hidden="true" className="block size-11 shrink-0 overflow-hidden rounded-full border-[3px] bg-superficie-2" style={{ borderColor: color }}>
      <DibujoTecnico id={id} color={color} gris={gris} recorte="7 0 46 46" className="size-full" />
    </span>
  );
}

export function DibujoVehiculo({ color, className }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 170 84" aria-hidden="true" className={className}>
      <ellipse cx="85" cy="77" rx="76" ry="5" fill="#0003" />
      <path d="M8 18q0-8 8-8h92q8 0 13 6l18 23 19 6q6 2 6 9v14q0 5-5 5H13q-5 0-5-5z" fill="#fff" stroke="#cbd5e1" strokeWidth="2" />
      <path d="M106 18h5q4 0 7 4l13 17h-25z" fill="#93c5fd" />
      <path d="M8 48h156v7H8z" fill={color} />
      <rect x="20" y="20" width="72" height="22" rx="4" fill="#f4eef3" />
      <text x="56" y="36" textAnchor="middle" fontSize="14" fontWeight="800" fill="#714b67">
        GIOR
      </text>
      {[40, 132].map((x) => (
        <g key={x}>
          <circle cx={x} cy="68" r="12" fill="#1f2937" />
          <circle cx={x} cy="68" r="5" fill="#cbd5e1" />
        </g>
      ))}
    </svg>
  );
}

/** Colores del cartel (con texto blanco o claro encima, contraste AA). Las marcas conocidas, con el suyo. */
const CARTELES: Record<string, [fondo: string, texto: string]> = {
  kentucky: ['#b3261e', '#ffffff'],
  dandy: ['#1f2937', '#fde68a'],
  sbarro: ['#166534', '#ffffff'],
  'chicken chill': ['#b45309', '#ffffff'],
};
const OTROS: Array<[string, string]> = [['#1d6fa5', '#ffffff'], ['#6b5b16', '#ffffff'], ['#0e7490', '#ffffff'], ['#9d174d', '#ffffff'], ['#4338ca', '#ffffff']];
export function colorCartel(marca: string | null, sitio: boolean): [fondo: string, texto: string] {
  if (sitio || !marca) return ['#714b67', '#ffffff'];
  return CARTELES[marca.trim().toLowerCase()] ?? OTROS[suma(marca) % OTROS.length]!;
}

const Arbol = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 176)`}>
    <ellipse cy="2" rx="17" ry="4" fill="#0002" />
    <rect x="-3" y="-16" width="6" height="18" fill="#92643c" />
    <circle cy="-30" r="18" fill="#4d9f5c" />
    <circle cx="-10" cy="-22" r="12" fill="#3f8d50" />
    <circle cx="9" cy="-24" r="12" fill="#5cb06b" />
  </g>
);

/** El frente del local con el cartel de su marca, toldo, vidrieras y puerta. */
export function DibujoLocal({ cartel, logo, fondo, texto }: { cartel: string; logo: string | null; fondo: string; texto: string }) {
  return (
    <div className="relative" aria-hidden="true">
      <svg viewBox="0 0 370 190" className="block w-full">
        <rect x="6" y="140" width="358" height="50" rx="8" className="fill-vereda" />
        <rect x="20" y="8" width="330" height="136" fill="#f6efe6" />
        <rect x="15" y="2" width="340" height="9" rx="3" fill="#d6cabb" />
        <rect x="34" y="16" width="302" height="42" rx="5" fill={fondo} />
        {Array.from({ length: 14 }, (_, i) => (
          <path key={i} d={`M${31 + i * 22} 62h22v14q-11 11-22 0z`} fill={i % 2 ? '#ffffff' : fondo} />
        ))}
        <rect x="36" y="88" width="112" height="50" rx="3" fill="#fde9b8" stroke="#6b5b4b" strokeWidth="3" />
        <rect x="222" y="88" width="112" height="50" rx="3" fill="#fde9b8" stroke="#6b5b4b" strokeWidth="3" />
        <path d="M92 88v50M278 88v50" stroke="#6b5b4b" strokeWidth="2" />
        <rect x="160" y="84" width="50" height="60" fill="#bfdbe6" stroke="#6b5b4b" strokeWidth="3" />
        <path d="M185 84v60" stroke="#6b5b4b" strokeWidth="2" />
        <Arbol x={14} />
        <Arbol x={356} />
      </svg>
      <div className="absolute left-[9.5%] right-[9.5%] top-[8.5%] flex h-[22%] items-center justify-center gap-2 px-2" style={{ color: texto }}>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- logo subido por la empresa, tamaño libre
          <img src={logo} alt="" className="size-8 shrink-0 rounded bg-white object-contain p-0.5" />
        ) : null}
        <span title={cartel} className="min-w-0 truncate text-xl font-bold">{cartel}</span>
      </div>
    </div>
  );
}

export const textoHace = (min: number | null) => (min === null ? '' : min < 1 ? textos.etiquetas.ahora : textos.etiquetas.haceMin.replace('{n}', String(min)));
