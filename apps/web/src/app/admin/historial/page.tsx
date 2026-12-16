import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Filter } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Boton, Campo, Entrada, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import Link from '@/componentes/Enlace';
import { ElegirUno } from '@/componentes/ElegirUno';
import { ACTOR_BORRADAS, ACTOR_SISTEMA } from '@/lib/datos/tipos';
import { diaDe, esDia, sumarDias } from '@/lib/fechas';
import { LIMITE_HISTORIAL, NOMBRE_TABLA, nombreTabla } from '@/lib/historial';
import { TablaHistorial, type FilaHistorial } from './TablaHistorial';

export const metadata: Metadata = { title: 'Historial de cambios' };

const CLAVE_PREFERENCIAS = 'tabla:historial';

/** Historial de cambios (ADR 042): quién creó, cambió o borró cada dato. Solo lectura. */
export default async function PaginaHistorial({
  searchParams,
}: {
  searchParams: Promise<{ desde?: string; hasta?: string; tabla?: string; persona?: string }>;
}) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !(puede(permisos, 'auditoria.ver') || sesion.esSuperadmin)) notFound();
  const q = await searchParams;
  const hoy = diaDe(new Date());
  const hasta = q.hasta && esDia(q.hasta) ? q.hasta : hoy;
  const desde = q.desde && esDia(q.desde) ? q.desde : sumarDias(hasta, -6);
  const tabla = q.tabla && NOMBRE_TABLA[q.tabla] ? q.tabla : null;
  const persona = q.persona || null;
  const invertidas = desde > hasta;
  const repo = await repositorio();
  const [cambios, personas, preferencias] = await Promise.all([
    invertidas ? Promise.resolve([]) : repo.historial(empresa.id, { desde, hasta, tabla, actorId: persona }),
    repo.personal(empresa.id),
    repo.preferencia(CLAVE_PREFERENCIAS, empresa.id),
  ]);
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
  // Llegó al tope: un enlace para seguir con los días anteriores al último que se ve (informe 15/12 y 16/12).
  const ultimoDia = cambios.length >= LIMITE_HISTORIAL ? diaDe(new Date(cambios[cambios.length - 1]!.creadoEn)) : null;
  const anteriores =
    ultimoDia && ultimoDia > desde
      ? `/admin/historial?${new URLSearchParams({
          desde,
          hasta: ultimoDia,
          ...(tabla ? { tabla } : {}),
          ...(persona ? { persona } : {}),
        }).toString()}`
      : null;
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
      {cambios.length >= LIMITE_HISTORIAL ? (
        <Alerta tono="info">
          {anteriores ? (
            <>
              {textos.mensajes.historialLimiteAnteriores}{' '}
              <Link href={anteriores} className="font-semibold text-marca underline underline-offset-4">
                {textos.botones.verAnteriores}
              </Link>
            </>
          ) : (
            textos.mensajes.historialLimite
          )}
        </Alerta>
      ) : null}
      {filas.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinCambios}</p>
      ) : (
        <TablaHistorial filas={filas} preferencias={(preferencias as PreferenciasTabla | null) ?? undefined} clavePreferencias={CLAVE_PREFERENCIAS} />
      )}
    </div>
  );
}
