import type { Metadata } from 'next';
import { MessageCircle, Phone } from 'lucide-react';
import { Insignia, clasesBoton, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { ESTADO_TECNICO_HOY } from '@/componentes/estados';
import type { TecnicoDelLocal } from '@/lib/datos';
import { horaDe } from '@/lib/fechas';
import { telefonoWhatsapp } from '@/lib/legajo';
import { datosPortal } from '../portal';

export const metadata: Metadata = { title: 'Técnicos' };

/**
 * Técnicos del local (ADR 128): arriba el referente técnico (el Supervisor regional del local) con Llamar y
 * WhatsApp; abajo los técnicos asignados y cómo están hoy (en tu local, en otro, disponible, franco...).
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
            <Persona key={t.id} tecnico={t} />
          ))}
        </ul>
      </section>

      <section aria-labelledby="tecnicos-local" className="flex flex-col gap-3">
        <h2 id="tecnicos-local" className="text-xl font-semibold">{`${textos.portal.tecnicosDelLocal} (${tecnicos.length})`}</h2>
        {tecnicos.length === 0 ? <p className="text-texto-2">{textos.portal.sinTecnicos}</p> : null}
        <ul className="flex flex-col gap-3">
          {tecnicos.map((t) => (
            <Persona key={t.id} tecnico={t} />
          ))}
        </ul>
      </section>
    </>
  );
}

function Persona({ tecnico: t }: { tecnico: TecnicoDelLocal }) {
  const estado = ESTADO_TECNICO_HOY[t.estado];
  const detalle = [
    t.desde ? textos.portal.llegoA.replace('{hora}', horaDe(t.desde)) : null,
    t.turno ? textos.portal.turnoHoy.replace('{turno}', [t.turno, t.horario].filter(Boolean).join(' · ')) : null,
  ].filter(Boolean);
  const telefono = t.telefono?.replace(/[^\d+]/g, '') ?? '';
  return (
    <li className="hoja flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold [overflow-wrap:anywhere]">{t.nombre}</span>
        <Insignia tono={estado.tono}>{estado.texto}</Insignia>
      </div>
      {t.especialidades.length > 0 ? <p className="text-sm text-texto-2">{t.especialidades.join(', ')}</p> : null}
      {detalle.length > 0 ? <p className="numeros text-sm">{detalle.join(' · ')}</p> : null}
      {telefono ? (
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${telefono}`} className={clasesBoton({ variante: 'secundario' })}>
            <Phone aria-hidden="true" className="size-5" />
            <span>{textos.portal.llamar}</span>
          </a>
          <BotonEnlace
            href={`https://wa.me/${telefonoWhatsapp(t.telefono!)}`}
            variante="secundario"
            externo
            icono={<MessageCircle className="size-5" />}
          >
            {textos.portal.whatsapp}
          </BotonEnlace>
        </div>
      ) : null}
    </li>
  );
}
