import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ChevronLeft, ChevronRight, Filter } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Boton, Campo, Entrada, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { ElegirUno } from '@/componentes/ElegirUno';
import { ACTOR_BORRADAS, ACTOR_SISTEMA } from '@/lib/datos/tipos';
import { diaDe, esDia, sumarDias } from '@/lib/fechas';
import { NOMBRE_TABLA, POR_PAGINA_HISTORIAL, nombreTabla } from '@/lib/historial';
import { TablaHistorial, type FilaHistorial } from './TablaHistorial';

export const metadata: Metadata = { title: 'Historial de cambios' };

const CLAVE_PREFERENCIAS = 'tabla:historial';

/** Historial de cambios (ADR 042): quién creó, cambió o borró cada dato. Solo lectura. */
export default async function PaginaHistorial({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string; tabla?: string; persona?: string; pagina?: string }>;
}) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !(puede(permisos, 'auditoria.ver') || sesion.esSuperadmin)) notFound();
  const q = await searchParams;
  const hoy = diaDe(new Date());
  const hasta = q.hasta && esDia(q.hasta) ? q.hasta : hoy;
  const desde = q.desde && esDia(q.desde) ? q.desde : sumarDias(hasta, -6);
  const tabla = q.tabla && NOMBRE_TABLA[q.tabla] ? q.tabla : null;
  const persona = q.persona || null;
  const pagina = Math.min(Math.max(1, Math.floor(Number(q.pagina)) || 1), 2000);
  const invertidas = desde > hasta;
  const repo = await repositorio();
  const [traidos, personas, preferencias] = await Promise.all([
    invertidas ? Promise.resolve([]) : repo.historial(empresa.id, { desde, hasta, tabla, actorId: persona, pagina }),
    repo.personal(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
  const hayMas = traidos.length > POR_PAGINA_HISTORIAL;
  const cambios = traidos.slice(0, POR_PAGINA_HISTORIAL);
  const filas: FilaHistorial[] = cambios.map((c) => ({
    id: c.id,
    creadoEn: c.creadoEn,
    accion: c.accion,
    // Con actor pero sin nombre: la persona ya no está en la empresa (antes decía "Sistema", informe 16/12).
    quien:
      c.actorNombre ??
      (c.actorId ? textos.estados.actorBorrado : c.actorTipo === 'agente' ? textos.estados.actorAgente : textos.estados.actorSistema),
    que: nombreTabla(c.tabla),
    registro: c.titulo,
    campos: c.resumen,
  }));
  const tipos = Object.entries(NOMBRE_TABLA)
    .sort((a, b) => a[1].localeCompare(b[1], 'es'))
    .map(([id, nombre]) => ({ id, nombre }));
  const opcionesPersona = [
    { id: ACTOR_SISTEMA, nombre: textos.etiquetas.actorSistemaFiltro },
    { id: ACTOR_BORRADAS, nombre: textos.etiquetas.personasBorradas },
    ...personas.map((p) => ({ id: p.id, nombre: p.nombre })),
  ];
  // Página anterior y siguiente, con los mismos filtros (ADR 158).
  const enlacePagina = (n: number) =>
    `/admin/historial?${new URLSearchParams({
      desde,
      hasta,
      ...(tabla ? { tabla } : {}),
      ...(persona ? { persona } : {}),
      ...(n > 1 ? { pagina: String(n) } : {}),
    }).toString()}`;
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.historialCambios} ayuda={textos.ayudas.historial} />
      <form method="get" className="hoja flex flex-wrap items-end gap-4 p-5">
        <Campo etiqueta={textos.etiquetas.desde} className="w-44">
          <Entrada type="date" name="desde" defaultValue={desde} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.hasta} className="w-44">
          <Entrada type="date" name="hasta" defaultValue={hasta} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.tipoRegistro} className="w-60">
          <ElegirUno name="tabla" opciones={tipos} inicial={tabla ?? ''} opcional textoVacio={textos.etiquetas.todosLosTipos} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.persona} className="w-60">
          <ElegirUno name="persona" opciones={opcionesPersona} inicial={persona ?? ''} opcional textoVacio={textos.etiquetas.todasLasPersonas} />
        </Campo>
        <Boton type="submit" variante="secundario" icono={<Filter className="size-5" />}>
          {textos.botones.filtrarHistorial}
        </Boton>
      </form>
      {invertidas ? <Alerta tono="peligro">{textos.mensajes.fechasInvertidas}</Alerta> : null}
      {filas.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinCambios}</p>
      ) : (
        <TablaHistorial filas={filas} preferencias={(preferencias as PreferenciasTabla | null) ?? undefined} clavePreferencias={CLAVE_PREFERENCIAS} />
      )}
      {pagina > 1 || hayMas ? (
        <nav aria-label={textos.etiquetas.pagina} className="flex flex-wrap items-center justify-between gap-3">
          {pagina > 1 ? (
            <BotonEnlace href={enlacePagina(pagina - 1)} variante="secundario" icono={<ChevronLeft className="size-5" />}>
              {textos.botones.paginaAnterior}
            </BotonEnlace>
          ) : (
            <span />
          )}
          <span className="numeros text-texto-2">
            {textos.etiquetas.pagina} {pagina}
          </span>
          {hayMas ? (
            <BotonEnlace href={enlacePagina(pagina + 1)} variante="secundario" icono={<ChevronRight className="size-5" />}>
              {textos.botones.paginaSiguiente}
            </BotonEnlace>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
