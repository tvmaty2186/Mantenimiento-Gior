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
import { resumenTurno } from '@/lib/turnos';
import { TablaTecnicos } from './TablaTecnicos';

export const metadata: Metadata = { title: 'Técnicos' };

const CLAVE_PREFERENCIAS = 'tabla:tecnicos';

export default async function PaginaTecnicos() {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'tecnicos.ver') || puede(permisos, 'tecnicos.administrar'))) notFound();
  const repo = await repositorio();
  const hoy = diaDe(new Date());
  const [tecnicos, areas, locales, turnos, preferencias] = await Promise.all([
    repo.tecnicosDetalle(empresa.id),
    repo.areas(empresa.id),
    repo.locales(empresa.id),
    puede(permisos, 'turnos.ver', 'empresa') ? repo.turnos(empresa.id, inicioDia(hoy), inicioDia(sumarDias(hoy, 1))) : [],
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const nombres = (ids: string[], lista: Array<{ id: string; nombre: string }>) =>
    lista.filter((x) => ids.includes(x.id)).map((x) => x.nombre).join(', ');
  const filas = tecnicos.map((t) => ({
    id: t.id,
    nombre: t.nombre,
    especialidades: nombres(t.especialidades, areas) || textos.mensajes.sinEspecialidades,
    locales: nombres(t.locales, locales),
    turnoHoy: turnos.filter((x) => x.usuarioId === t.id).map(resumenTurno).join(' · '),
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
                {textos.botones.sumarPersona}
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
      {filas.length === 0 ? (
        <Alerta tono="info">{textos.mensajes.sinTecnicosEmpresa}</Alerta>
      ) : (
        <TablaTecnicos
          filas={filas}
          preferencias={(preferencias as PreferenciasTabla | null) ?? undefined}
          clavePreferencias={CLAVE_PREFERENCIAS}
        />
      )}
    </div>
  );
}
