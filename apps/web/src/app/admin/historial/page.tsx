import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Filter } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Boton, Campo, Entrada, Selector, textos, type PreferenciasTabla } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { diaDe, esDia, sumarDias } from '@/lib/fechas';
import { LIMITE_HISTORIAL, NOMBRE_TABLA, nombreCampo, nombreTabla } from '@/lib/historial';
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
    quien: c.actorNombre ?? (c.actorTipo === 'agente' ? textos.estados.actorAgente : textos.estados.actorSistema),
    que: nombreTabla(c.tabla),
    registro: c.titulo,
    campos: c.campos.map(nombreCampo).join(', '),
  }));
  const tipos = Object.entries(NOMBRE_TABLA).sort((a, b) => a[1].localeCompare(b[1], 'es'));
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
          <Selector name="tabla" defaultValue={tabla ?? ''}>
            <option value="">{textos.etiquetas.todosLosTipos}</option>
            {tipos.map(([id, nombre]) => (
              <option key={id} value={id}>
                {nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.persona} className="w-60">
          <Selector name="persona" defaultValue={persona ?? ''}>
            <option value="">{textos.etiquetas.todasLasPersonas}</option>
            {personas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Boton type="submit" variante="secundario" icono={<Filter className="size-5" />}>
          {textos.botones.filtrarHistorial}
        </Boton>
      </form>
      {invertidas ? <Alerta tono="peligro">{textos.mensajes.fechasInvertidas}</Alerta> : null}
      {cambios.length >= LIMITE_HISTORIAL ? <Alerta tono="info">{textos.mensajes.historialLimite}</Alerta> : null}
      {filas.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinCambios}</p>
      ) : (
        <TablaHistorial filas={filas} preferencias={(preferencias as PreferenciasTabla | null) ?? undefined} clavePreferencias={CLAVE_PREFERENCIAS} />
      )}
    </div>
  );
}
