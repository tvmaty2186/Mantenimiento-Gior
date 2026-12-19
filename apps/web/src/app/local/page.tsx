import type { Metadata } from 'next';
import { Bell, CalendarDays, HardHat, Megaphone, PenLine, Repeat, Ticket, UserRound, Wrench } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { LogoMarcaLocal } from '@/componentes/LogoMarcaLocal';
import { cuandoProgramada } from '@/lib/fechas';
import { cantidad } from '@/lib/portal';
import { BotonPortal } from './BotonPortal';
import { datosPortal, pedidosDelLocal } from './portal';

export const metadata: Metadata = { title: 'Mi local' };

/** Disponibles hoy: en un local, trabajando, de turno o de guardia (ADR 128). */
const DISPONIBLE = ['en_este_local', 'en_otro_local', 'trabajando', 'de_turno', 'de_guardia'];

/**
 * Inicio del portal de los locales (ADR 128): el local elegido y un botón por función con lo pendiente.
 * Pensado para el celular: dos botones por fila; en pantallas grandes, tres.
 */
export default async function PaginaLocal() {
  const { empresa, permisos, sesion, repo, local, variosLocales } = await datosPortal();
  const puedeReportar = puede(permisos, 'tickets.crear', 'locales_asignados');
  const nombre = sesion.nombre.split(' ')[0] || sesion.nombre;

  if (!local) {
    return (
      <>
        <h1 className="text-2xl font-bold">{textos.portal.hola.replace('{nombre}', nombre)}</h1>
        <Alerta tono="info">{textos.portal.sinLocal}</Alerta>
      </>
    );
  }

  const [pedidos, tecnicos, equipos, visitas, sinLeer] = await Promise.all([
    pedidosDelLocal(repo, empresa.id, local.id),
    repo.tecnicosDelLocal(empresa.id, local.id),
    puede(permisos, 'equipos.ver') ? repo.equipos(empresa.id, local.id) : Promise.resolve([]),
    repo.proximasVisitasLocal(empresa.id, local.id),
    repo.avisosSinLeer(empresa.id),
  ]);
  const conProblemas = equipos.filter((e) => e.activo && (e.estado === 'con_falla' || e.estado === 'fuera_de_servicio')).length;
  const activosEquipos = equipos.filter((e) => e.activo && e.estado !== 'de_baja').length;
  const delLocal = tecnicos.filter((t) => !t.referente);
  const enTuLocal = delLocal.filter((t) => t.estado === 'en_este_local').length;
  const disponibles = delLocal.filter((t) => DISPONIBLE.includes(t.estado)).length;
  const proxima = visitas.find((v) => v.estado !== 'en_curso' && v.programadaPara);
  const enCurso = visitas.some((v) => v.estado === 'en_curso');

  const detallePedidos =
    pedidos.paraFirmar.length > 0
      ? cantidad(pedidos.paraFirmar.length, textos.portal.firmarUno, textos.portal.firmarVarios)
      : pedidos.abiertos.length > 0
        ? cantidad(pedidos.abiertos.length, textos.portal.pedidoAbierto, textos.portal.pedidosAbiertos)
        : textos.portal.sinPedidosAbiertos;
  const detalleTecnicos =
    enTuLocal > 0
      ? cantidad(enTuLocal, textos.portal.enTuLocalUno, textos.portal.enTuLocalVarios)
      : disponibles > 0
        ? cantidad(disponibles, textos.portal.disponibleUno, textos.portal.disponiblesVarios)
        : textos.portal.nadieDisponible;
  const detalleVisitas = enCurso
    ? textos.portal.trabajandoAhora
    : proxima
      ? textos.portal.proximaVisita.replace('{cuando}', cuandoProgramada(proxima.programadaPara!))
      : textos.portal.sinVisitas;

  return (
    <>
      <section aria-labelledby="titulo-local" className="flex flex-col gap-3">
        <p className="text-texto-2">{textos.portal.hola.replace('{nombre}', nombre)}</p>
        <div className="flex items-center gap-3">
          <LogoMarcaLocal nombre={local.marca ?? local.nombre} url={local.logoMarcaUrl} />
          <div className="min-w-0 flex-1">
            <h1 id="titulo-local" className="text-2xl font-bold leading-tight [overflow-wrap:anywhere]">
              {local.nombre}
            </h1>
            {local.direccion ? <p className="text-sm text-texto-2 [overflow-wrap:anywhere]">{local.direccion}</p> : null}
          </div>
        </div>
        {variosLocales ? (
          <div>
            <BotonEnlace href="/local/elegir" variante="secundario" icono={<Repeat className="size-5" />}>
              {textos.portal.cambiarLocal}
            </BotonEnlace>
          </div>
        ) : null}
      </section>

      {puedeReportar ? (
        <BotonEnlace href="/local/nuevo" tamano="grande" className="w-full" icono={<Megaphone className="size-5" />}>
          {textos.botones.reportarProblema}
        </BotonEnlace>
      ) : null}

      {pedidos.paraFirmar.length > 0 ? (
        <Alerta tono="alerta">
          <span className="flex flex-wrap items-center justify-between gap-3">
            <span>{textos.portal.firmarAviso}</span>
            <BotonEnlace href="/local/pedidos?ver=firmar" variante="secundario" icono={<PenLine className="size-5" />}>
              {textos.portal.verParaFirmar}
            </BotonEnlace>
          </span>
        </Alerta>
      ) : null}

      <nav aria-label={textos.titulos.miLocal}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <BotonPortal
            href="/local/pedidos"
            icono={<Ticket className="size-6" />}
            fondo="#b4234a"
            titulo={textos.portal.pedidos}
            detalle={detallePedidos}
            burbuja={pedidos.paraFirmar.length}
            etiquetaBurbuja={cantidad(pedidos.paraFirmar.length, textos.portal.firmarUno, textos.portal.firmarVarios)}
          />
          <BotonPortal
            href="/local/tecnicos"
            icono={<HardHat className="size-6" />}
            fondo="#a1531a"
            titulo={textos.portal.tecnicos}
            detalle={detalleTecnicos}
          />
          {puede(permisos, 'equipos.ver') ? (
            <BotonPortal
              href="/local/equipos"
              icono={<Wrench className="size-6" />}
              fondo="#475569"
              titulo={textos.portal.equipos}
              detalle={
                conProblemas > 0
                  ? cantidad(conProblemas, textos.portal.conProblemaUno, textos.portal.conProblemasVarios)
                  : cantidad(activosEquipos, textos.portal.equipoUno, textos.portal.equiposVarios)
              }
              burbuja={conProblemas}
              etiquetaBurbuja={cantidad(conProblemas, textos.portal.conProblemaUno, textos.portal.conProblemasVarios)}
            />
          ) : null}
          <BotonPortal
            href="/local/visitas"
            icono={<CalendarDays className="size-6" />}
            fondo="#1d6fa5"
            titulo={textos.portal.visitas}
            detalle={detalleVisitas}
          />
          <BotonPortal
            href="/local/avisos"
            icono={<Bell className="size-6" />}
            fondo="#5b4a8a"
            titulo={textos.portal.avisos}
            detalle={sinLeer > 0 ? cantidad(sinLeer, textos.inicio.avisosUno, textos.inicio.avisosVarios) : textos.inicio.alDia}
            burbuja={sinLeer}
            etiquetaBurbuja={cantidad(sinLeer, textos.inicio.avisosUno, textos.inicio.avisosVarios)}
          />
          <BotonPortal
            href="/local/mi-legajo"
            icono={<UserRound className="size-6" />}
            fondo="#2f7a3b"
            titulo={textos.portal.legajo}
            detalle={textos.portal.legajoDetalle}
          />
        </ul>
      </nav>
    </>
  );
}
