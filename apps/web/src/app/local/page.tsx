import type { Metadata } from 'next';
import { Bell, CalendarDays, HardHat, Megaphone, PenLine, Repeat, Ticket, Wrench } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { LogoMarcaLocal } from '@/componentes/LogoMarcaLocal';
import { cuandoProgramada } from '@/lib/fechas';
import { cantidad } from '@/lib/portal';
import { BotonPortal } from './BotonPortal';
import { TarjetaPedido } from './TarjetaPedido';
import { datosPortal, pedidosDelLocal } from './portal';

export const metadata: Metadata = { title: 'Mi local' };

/** Disponibles hoy: en un local, trabajando, de turno o de guardia (ADR 128). */
const DISPONIBLE = ['en_este_local', 'en_otro_local', 'trabajando', 'de_turno', 'de_guardia'];

/** Pedidos en curso que se ven en el inicio; el resto, en Pedidos. */
const EN_CURSO_EN_INICIO = 3;

/**
 * Inicio del portal de los locales (ADR 128 y 181): el local, Reportar un problema, lo que hay para firmar en una
 * tarjeta destacada, los pedidos en curso con quién va y cuándo, y abajo los demás accesos en una lista simple.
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
  // Un equipo con un pedido abierto también tiene un problema, diga lo que diga su ficha (ADR 181).
  const conPedido = new Set([...pedidos.paraFirmar, ...pedidos.abiertos].map((p) => p.ticket.equipoId).filter(Boolean));
  const conProblemas = equipos.filter((e) => e.activo && (e.estado === 'con_falla' || e.estado === 'fuera_de_servicio' || conPedido.has(e.id))).length;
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

  const unoParaFirmar = pedidos.paraFirmar.length === 1 ? pedidos.paraFirmar[0]! : null;

  return (
    <>
      <section aria-labelledby="titulo-local" className="flex flex-col gap-3">
        <p className="text-texto-2">{textos.portal.hola.replace('{nombre}', nombre)}</p>
        <div className="flex items-center gap-3">
          {/* Sin logo cargado no se muestran iniciales: se leían como un error ("¿por qué Belgrano dice PS?", ADR 181). */}
          {local.logoMarcaUrl ? <LogoMarcaLocal nombre={local.marca ?? local.nombre} url={local.logoMarcaUrl} /> : null}
          <div className="min-w-0 flex-1">
            {local.marca ? <p className="text-sm font-semibold text-texto-2 [overflow-wrap:anywhere]">{local.marca}</p> : null}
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
        // Lo que tiene que hacer el encargado, arriba y destacado (ADR 181).
        <section aria-labelledby="para-firmar" className="flex flex-col gap-3 rounded-lg border-2 border-alerta bg-alerta-suave p-4" data-prueba="aviso-firmar">
          <h2 id="para-firmar" className="flex items-center gap-2 text-xl font-semibold">
            <PenLine aria-hidden="true" className="size-6 text-alerta" />
            {textos.portal.firmarTitulo}
          </h2>
          <p>{unoParaFirmar ? unoParaFirmar.ticket.titulo : cantidad(pedidos.paraFirmar.length, textos.portal.firmarUno, textos.portal.firmarVarios)}</p>
          <BotonEnlace
            href={unoParaFirmar ? `/local/tickets/${unoParaFirmar.ticket.id}#conformidad` : '/local/pedidos?ver=firmar'}
            tamano="grande"
            className="w-full"
            icono={<PenLine className="size-5" />}
          >
            {textos.portal.verParaFirmar}
          </BotonEnlace>
        </section>
      ) : null}

      <section aria-labelledby="en-curso" className="flex flex-col gap-3">
        <h2 id="en-curso" className="text-xl font-semibold">{textos.portal.enCurso}</h2>
        {pedidos.abiertos.length === 0 ? <p className="text-texto-2">{textos.portal.sinEnCurso}</p> : null}
        <ul className="flex flex-col gap-3">
          {pedidos.abiertos.slice(0, EN_CURSO_EN_INICIO).map((p) => (
            <TarjetaPedido key={p.ticket.id} pedido={p} />
          ))}
        </ul>
        <div>
          <BotonEnlace href="/local/pedidos" variante="secundario" icono={<Ticket className="size-5" />}>
            {textos.portal.verMisPedidos}
          </BotonEnlace>
        </div>
      </section>

      <nav aria-label={textos.titulos.miLocal} className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{textos.portal.otrasOpciones}</h2>
        <ul className="hoja flex flex-col divide-y divide-borde overflow-hidden">
          <BotonPortal href="/local/pedidos" icono={<Ticket className="size-5" />} titulo={textos.portal.pedidos} detalle={detallePedidos} />
          <BotonPortal href="/local/tecnicos" icono={<HardHat className="size-5" />} titulo={textos.portal.tecnicos} detalle={detalleTecnicos} />
          {puede(permisos, 'equipos.ver') ? (
            <BotonPortal
              href="/local/equipos"
              icono={<Wrench className="size-5" />}
              titulo={textos.portal.equipos}
              detalle={
                conProblemas > 0
                  ? cantidad(conProblemas, textos.portal.conProblemaUno, textos.portal.conProblemasVarios)
                  : cantidad(activosEquipos, textos.portal.equipoUno, textos.portal.equiposVarios)
              }
              burbuja={conProblemas}
              urgente
              etiquetaBurbuja={cantidad(conProblemas, textos.portal.conProblemaUno, textos.portal.conProblemasVarios)}
            />
          ) : null}
          <BotonPortal href="/local/visitas" icono={<CalendarDays className="size-5" />} titulo={textos.portal.visitas} detalle={detalleVisitas} />
          <BotonPortal
            href="/local/avisos"
            icono={<Bell className="size-5" />}
            titulo={textos.portal.avisos}
            detalle={sinLeer > 0 ? cantidad(sinLeer, textos.inicio.avisosUno, textos.inicio.avisosVarios) : textos.inicio.alDia}
            burbuja={sinLeer}
            etiquetaBurbuja={cantidad(sinLeer, textos.inicio.avisosUno, textos.inicio.avisosVarios)}
          />
        </ul>
      </nav>
    </>
  );
}
