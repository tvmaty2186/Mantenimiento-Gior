import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { armarEscena, puede } from '@gior/shared';
import { textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { SubmenuTecnicos } from '@/componentes/indicadores/Submenu';
import { diaConAnio, diaDe, diaLargo } from '@/lib/fechas';
import { PantallaEnVivo } from './PantallaEnVivo';

export const metadata: Metadata = { title: 'Cuadrillas en vivo' };

/** Dónde está cada cuadrilla ahora (ADR 155), dibujado o en el mapa. El supervisor regional ve a sus técnicos a cargo. */
export default async function PaginaEnVivo({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'cuadrillas.ver_en_vivo', 'locales_asignados') || !puede(permisos, 'cuadrillas.gestionar', 'locales_asignados')) notFound();
  const repo = await repositorio();
  const ahora = new Date();
  const hoy = diaDe(ahora);
  const [dia, vivo, locales, { ver }] = await Promise.all([repo.cuadrillasDelDia(empresa.id, hoy), repo.cuadrillasEnVivo(empresa.id), repo.locales(empresa.id), searchParams]);
  if (!dia || !vivo) notFound();
  const logos: Record<string, string> = {};
  for (const l of locales) if (l.marca && l.logoMarcaUrl) logos[l.marca] = l.logoMarcaUrl;
  return (
    <div className="flex w-full flex-col gap-4">
      <PantallaEnVivo
        dia={dia}
        escena={armarEscena(dia, vivo, ahora)}
        logos={logos}
        vista={ver === 'mapa' ? 'mapa' : 'dibujo'}
        fecha={`${textos.botones.hoy}, ${diaLargo(hoy).split(' ')[0]} ${diaConAnio(hoy)}`}
        submenu={<SubmenuTecnicos activo="enVivo" permisos={permisos} />}
        veTickets={puede(permisos, 'tickets.ver')}
        cargaVehiculos={puede(permisos, 'vehiculos.administrar')}
      />
    </div>
  );
}
