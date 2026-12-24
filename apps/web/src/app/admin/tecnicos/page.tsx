import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Layers, CalendarClock, UserPlus } from 'lucide-react';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { diaDe, inicioDia, sumarDias } from '@/lib/fechas';
import { resumenTurnoDia } from '@/lib/turnos';
import { TablaTecnicos } from './TablaTecnicos';
import { SubmenuTecnicos } from '@/componentes/indicadores/Submenu';

export const metadata: Metadata = { title: 'Técnicos' };

const CLAVE_PREFERENCIAS = 'tabla:tecnicos';

export default async function PaginaTecnicos() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'tecnicos.ver') || puede(permisos, 'tecnicos.administrar'))) notFound();
  const repo = await repositorio();
  const hoy = diaDe(new Date());
  const verTurnos = puede(permisos, 'turnos.ver', 'empresa');
  const [tecnicos, areas, locales, turnos, fichas, preferencias, cuadrillas] = await Promise.all([
    repo.tecnicosDetalle(empresa.id),
    repo.areas(empresa.id),
    repo.locales(empresa.id),
    puede(permisos, 'turnos.ver', 'empresa') ? repo.turnos(empresa.id, inicioDia(hoy), inicioDia(sumarDias(hoy, 1))) : [],
    puede(permisos, 'turnos.ver', 'empresa') ? repo.fichasTurno(empresa.id) : [],
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
    puede(permisos, 'cuadrillas.gestionar', 'locales_asignados') ? repo.cuadrillasDelDia(empresa.id, hoy) : null,
  ]);
  const nombres = (ids: string[], lista: Array<{ id: string; nombre: string }>) =>
    lista.filter((x) => ids.includes(x.id)).map((x) => x.nombre).join(', ');
  const filas = tecnicos.map((t) => ({
    id: t.id,
    nombre: t.nombre,
    especialidades: nombres(t.especialidades, areas) || textos.mensajes.sinEspecialidades,
    locales: nombres(t.locales, locales),
    turnoHoy:
      turnos
        .filter((x) => x.usuarioId === t.id)
        .map((x) => resumenTurnoDia(x, x.fichaId ? fichas.find((f) => f.id === x.fichaId)?.nombre : null))
        .join(' · ') || (verTurnos ? textos.etiquetas.sinTurno : ''),
  }));
  return (
    <div className="flex flex-col gap-6">
      <Encabezado
        titulo={textos.titulos.tecnicos}
        ayuda={textos.ayudas.tecnicos}
        acciones={
          <div className="flex flex-wrap gap-2">
            {puede(permisos, 'turnos.ver') ? (
              <BotonEnlace href="/admin/turnos" variante="secundario" icono={<CalendarClock className="size-5" />}>
                {textos.botones.turnos}
              </BotonEnlace>
            ) : null}
            {puede(permisos, 'usuarios.invitar') ? (
              <BotonEnlace href="/admin/usuarios/invitar" variante="secundario" icono={<UserPlus className="size-5" />}>
                {textos.botones.invitar}
              </BotonEnlace>
            ) : null}
            {puede(permisos, 'configuracion.administrar') ? (
              <BotonEnlace href="/admin/areas" variante="secundario" icono={<Layers className="size-5" />}>
                {textos.botones.especialidades}
              </BotonEnlace>
            ) : null}
          </div>
        }
      />
      <SubmenuTecnicos activo="lista" permisos={permisos} />
      {filas.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinTecnicosEmpresa}</Alerta>
      ) : (
        <TablaTecnicos
          filas={filas}
          cuadrillas={cuadrillas}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
