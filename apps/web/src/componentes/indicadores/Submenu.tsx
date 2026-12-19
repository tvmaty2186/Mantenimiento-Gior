import Link from '@/componentes/Enlace';
import { textos } from '@gior/ui';

/**
 * Submenú de una sección (ADR 117): pestañas como enlaces (Tablero › General / Por local; Técnicos › Lista /
 * Indicadores). La elegida queda marcada con `aria-current="page"`.
 */
export function Submenu({ etiqueta, items }: { etiqueta: string; items: Array<{ href: string; texto: string; activo: boolean }> }) {
  return (
    <nav aria-label={etiqueta} className="flex flex-wrap gap-2 print:hidden">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.activo ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 font-semibold ${
            i.activo ? 'border-marca bg-marca text-sobre-marca' : 'border-borde bg-superficie text-texto hover:bg-marca-suave'
          }`}
        >
          {i.texto}
        </Link>
      ))}
    </nav>
  );
}

/** Submenú del Tablero: General y Por local. */
export function SubmenuTablero({ activo }: { activo: 'general' | 'locales' }) {
  return (
    <Submenu
      etiqueta={textos.titulos.tablero}
      items={[
        { href: '/admin/tablero', texto: textos.titulos.tableroGeneral, activo: activo === 'general' },
        { href: '/admin/tablero/locales', texto: textos.titulos.tableroPorLocal, activo: activo === 'locales' },
      ]}
    />
  );
}

/** Submenú de Técnicos: Lista e Indicadores (solo si puede ver reportes). */
export function SubmenuTecnicos({ activo }: { activo: 'lista' | 'indicadores' }) {
  return (
    <Submenu
      etiqueta={textos.titulos.tecnicos}
      items={[
        { href: '/admin/tecnicos', texto: textos.titulos.listaTecnicos, activo: activo === 'lista' },
        { href: '/admin/tecnicos/indicadores', texto: textos.titulos.indicadoresTecnicos, activo: activo === 'indicadores' },
      ]}
    />
  );
}
