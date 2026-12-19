import type { Metadata } from 'next';
import { Insignia, textos } from '@gior/ui';
import { ESTADO_ORDEN } from '@/componentes/estados';
import { cuandoCorto, diaDe, diaLargo, horaOt } from '@/lib/fechas';
import type { VisitaProgramada } from '@/lib/datos';
import { datosPortal } from '../portal';

export const metadata: Metadata = { title: 'Próximas visitas' };

/**
 * Próximas visitas al local (ADR 128): lo que se está haciendo ahora y las OT programadas para el próximo mes
 * (preventivos y arreglos), agrupadas por día, con quién va.
 */
export default async function PaginaVisitas() {
  const { empresa, repo, local, variosLocales } = await datosPortal();
  const visitas = local ? await repo.proximasVisitasLocal(empresa.id, local.id) : [];
  const ahora = visitas.filter((v) => v.estado === 'en_curso');
  const porDia = new Map<string, VisitaProgramada[]>();
  for (const v of visitas) {
    if (v.estado === 'en_curso' || !v.programadaPara) continue;
    const dia = diaDe(v.programadaPara);
    porDia.set(dia, [...(porDia.get(dia) ?? []), v]);
  }

  return (
    <>
      <h1 className="text-2xl font-bold">{textos.portal.visitas}</h1>
      {variosLocales && local ? <p className="-mt-4 text-texto-2">{local.nombre}</p> : null}
      {ahora.length > 0 ? (
        <section aria-labelledby="ahora" className="flex flex-col gap-3">
          <h2 id="ahora" className="text-xl font-semibold">{textos.portal.trabajandoAhora}</h2>
          <ul className="flex flex-col gap-3">
            {ahora.map((v) => (
              <Visita key={v.otId} visita={v} />
            ))}
          </ul>
        </section>
      ) : null}
      {porDia.size === 0 && ahora.length === 0 ? <p className="text-texto-2">{textos.portal.sinVisitasMes}</p> : null}
      {[...porDia].map(([dia, lista]) => (
        <section key={dia} aria-labelledby={`dia-${dia}`} className="flex flex-col gap-3">
          <h2 id={`dia-${dia}`} className="text-xl font-semibold first-letter:uppercase">{diaLargo(dia)}</h2>
          <ul className="flex flex-col gap-3">
            {lista.map((v) => (
              <Visita key={v.otId} visita={v} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function Visita({ visita: v }: { visita: VisitaProgramada }) {
  return (
    <li className="hoja flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold [overflow-wrap:anywhere]">{v.titulo}</span>
        <Insignia tono={ESTADO_ORDEN[v.estado].tono}>{ESTADO_ORDEN[v.estado].texto}</Insignia>
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-texto-2">
        <span>{v.tipo === 'preventiva' ? textos.portal.preventiva : textos.portal.correctiva}</span>
        {v.estado === 'en_curso' && v.iniciadaEn ? (
          <span className="numeros">{textos.portal.empezo.replace('{cuando}', cuandoCorto(v.iniciadaEn))}</span>
        ) : v.programadaPara ? (
          <span className="numeros">{horaOt(v.programadaPara)}</span>
        ) : null}
      </p>
      <p className="text-sm">{v.tecnicos.length > 0 ? v.tecnicos.join(', ') : textos.portal.sinTecnicoTodavia}</p>
    </li>
  );
}
