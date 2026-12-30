import type { Metadata } from 'next';
import { Phone } from 'lucide-react';
import { Insignia, clasesBoton, textos } from '@gior/ui';
import { ESTADO_TECNICO_HOY } from '@/componentes/estados';
import type { TecnicoDelLocal } from '@/lib/datos';
import { horaDe } from '@/lib/fechas';
import { BotonWhatsapp } from '../BotonWhatsapp';
import { datosPortal } from '../portal';

export const metadata: Metadata = { title: 'Técnicos' };

/**
 * Técnicos del local (ADR 128): arriba "Tu coordinador" (el Coordinador regional del local, ADR 181) con Llamar y
 * WhatsApp; abajo los técnicos asignados y cómo están hoy (en tu local, en otro, disponible, franco...), con WhatsApp
 * mientras están en turno (ADR 157).
 */
export default async function PaginaTecnicos() {
  const { empresa, repo, local, variosLocales } = await datosPortal();
  const lista = local ? await repo.tecnicosDelLocal(empresa.id, local.id) : [];
  const referentes = lista.filter((t) => t.referente);
  const tecnicos = lista.filter((t) => !t.referente);

  return (
    <>
      <h1 className="text-2xl font-bold">{textos.portal.tecnicos}</h1>
      {variosLocales && local ? <p className="-mt-4 text-texto-2">{local.nombre}</p> : null}

      <section aria-labelledby="referente" className="flex flex-col gap-3">
        <h2 id="referente" className="text-xl font-semibold">{textos.portal.referente}</h2>
        {referentes.length === 0 ? <p className="text-texto-2">{textos.portal.sinReferente}</p> : null}
        <ul className="flex flex-col gap-3">
          {referentes.map((t) => (
            <Persona key={t.id} tecnico={t} local={local!.nombre} />
          ))}
        </ul>
      </section>

      <section aria-labelledby="tecnicos-local" className="flex flex-col gap-3">
        <h2 id="tecnicos-local" className="text-xl font-semibold">{`${textos.portal.tecnicosDelLocal} (${tecnicos.length})`}</h2>
        {tecnicos.length === 0 ? <p className="text-texto-2">{textos.portal.sinTecnicos}</p> : null}
        <ul className="flex flex-col gap-3">
          {tecnicos.map((t) => (
            <Persona key={t.id} tecnico={t} local={local!.nombre} />
          ))}
        </ul>
      </section>
    </>
  );
}

function Persona({ tecnico: t, local }: { tecnico: TecnicoDelLocal; local: string }) {
  const estado = ESTADO_TECNICO_HOY[t.estado];
  // Si está en el local, eso es lo que importa; el turno va aparte, en otro renglón (ADR 181).
  const llego = t.desde ? textos.portal.llegoA.replace('{hora}', horaDe(t.desde)) : null;
  const turno = t.horario ? textos.portal.turnoHoy.replace('{turno}', t.horario) : null;
  const telefono = t.telefono?.replace(/[^\d+]/g, '') ?? '';
  return (
    <li className="hoja flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold [overflow-wrap:anywhere]">{t.nombre}</span>
        <Insignia tono={estado.tono}>{estado.texto}</Insignia>
      </div>
      {t.especialidades.length > 0 ? <p className="text-sm text-texto-2">{t.especialidades.join(', ')}</p> : null}
      {llego ? <p className="numeros font-semibold">{llego}</p> : null}
      {turno ? <p className="numeros text-sm text-texto-2">{turno}</p> : null}
      {!telefono && !t.referente ? <p className="text-sm text-texto-2">{textos.portal.hablarConCoordinador}</p> : null}
      {telefono ? (
        <div className="grid gap-2 sm:flex sm:flex-wrap [&>*]:w-full sm:[&>*]:w-auto">
          {t.referente ? (
            <a href={`tel:${telefono}`} className={clasesBoton({ variante: 'secundario' })}>
              <Phone aria-hidden="true" className="size-5" />
              <span>{textos.portal.llamar}</span>
            </a>
          ) : null}
          <BotonWhatsapp nombre={t.nombre} telefono={t.telefono!} mensaje={textos.portal.whatsappLocal.replace('{local}', local)} />
        </div>
      ) : null}
    </li>
  );
}
