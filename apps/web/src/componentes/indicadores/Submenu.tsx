import Link from '@/componentes/Enlace';
import { puede, type PermisosEfectivos } from '@gior/shared';
import { textos } from '@gior/ui';

/**
 * Submenú de una sección (ADR 117): pestañas como enlaces (Tablero › General / Por local; Técnicos › Lista /
 * Indicadores). La elegida queda marcada con `aria-current="page"`.
 */
export function Submenu({ etiqueta, items }: { etiqueta: string; items: Array<{ href: string; texto: string; activo: boolean }> }) {
  return (
    // En el celular, un solo renglón que se desliza de costado (ADR 187): antes eran 3 renglones de pestañas.
    <nav aria-label={etiqueta} className="flex gap-2 overflow-x-auto pb-1 print:hidden sm:flex-wrap sm:overflow-visible sm:pb-0">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.activo ? 'page' : undefined}
          className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 font-semibold ${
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

/** Submenú de Técnicos: Lista, Cuadrillas (ADR 154), En vivo (ADR 155) e Indicadores, según lo que puede ver. Con una sola, no se muestra. */
export function SubmenuTecnicos({ activo, permisos }: { activo: 'lista' | 'cuadrillas' | 'enVivo' | 'indicadores'; permisos: PermisosEfectivos }) {
  const veTecnicos = puede(permisos, 'tecnicos.ver') || puede(permisos, 'tecnicos.administrar');
  const items = [
    ...(veTecnicos ? [{ href: '/admin/tecnicos', texto: textos.titulos.listaTecnicos, activo: activo === 'lista' }] : []),
    ...(puede(permisos, 'cuadrillas.gestionar', 'locales_asignados')
      ? [{ href: '/admin/tecnicos/cuadrillas', texto: textos.titulos.cuadrillas, activo: activo === 'cuadrillas' }]
      : []),
    ...(puede(permisos, 'cuadrillas.ver_en_vivo', 'locales_asignados') && puede(permisos, 'cuadrillas.gestionar', 'locales_asignados')
      ? [{ href: '/admin/tecnicos/en-vivo', texto: textos.titulos.enVivoCorto, activo: activo === 'enVivo' }]
      : []),
    ...(veTecnicos && puede(permisos, 'reportes.ver')
      ? [{ href: '/admin/tecnicos/indicadores', texto: textos.titulos.indicadoresTecnicos, activo: activo === 'indicadores' }]
      : []),
  ];
  if (items.length < 2) return null;
  return (
    <Submenu
      etiqueta={textos.titulos.tecnicos}
      items={items}
    />
  );
}
