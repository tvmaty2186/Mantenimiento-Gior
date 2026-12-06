import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { puede } from '@gior/shared';
import { Insignia, textos, type TonoEstado } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { fechaHora } from '@/lib/fechas';
import { nombreCampo, nombreTabla, valorLegible } from '@/lib/historial';

export const metadata: Metadata = { title: 'Detalle del cambio' };

const ACCION: Record<'INSERT' | 'UPDATE' | 'DELETE', { tono: TonoEstado; texto: string }> = {
  INSERT: { tono: 'exito', texto: textos.estados.accionAlta },
  UPDATE: { tono: 'info', texto: textos.estados.accionCambio },
  DELETE: { tono: 'peligro', texto: textos.estados.accionBaja },
};

/** Un cambio: los datos de antes y de después, campo por campo. */
export default async function PaginaCambio({ params }: { params: Promise<{ id: string }> }) {
  const { empresa, permisos, sesion } = await contexto();
  if (!empresa || !(puede(permisos, 'auditoria.ver') || sesion.esSuperadmin)) notFound();
  const id = decodeURIComponent((await params).id);
  const c = await (await repositorio()).cambio(empresa.id, id);
  if (!c) notFound();
  const a = ACCION[c.accion];
  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/historial" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado titulo={`${nombreTabla(c.tabla)} · ${c.titulo}`} acciones={<Insignia tono={a.tono}>{a.texto}</Insignia>} />
      <dl className="hoja grid gap-4 p-5 sm:grid-cols-3">
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.fecha}</dt>
          <dd className="numeros">{fechaHora(c.creadoEn)}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.quien}</dt>
          <dd className="[overflow-wrap:anywhere]">
            {c.actorNombre ?? (c.actorTipo === 'agente' ? textos.estados.actorAgente : textos.estados.actorSistema)}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-sm font-semibold text-texto-2">{textos.etiquetas.queRegistro}</dt>
          <dd>{nombreTabla(c.tabla)}</dd>
        </div>
      </dl>
      <section aria-labelledby="campos" className="hoja flex flex-col gap-4 p-5">
        <h2 id="campos" className="text-xl font-semibold">{textos.etiquetas.queCambio}</h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-borde">
                <th scope="col" className="py-2 pr-4 font-semibold">{textos.etiquetas.campoCambio}</th>
                {c.accion !== 'INSERT' ? <th scope="col" className="py-2 pr-4 font-semibold">{textos.etiquetas.valorAntes}</th> : null}
                {c.accion !== 'DELETE' ? <th scope="col" className="py-2 pr-4 font-semibold">{textos.etiquetas.valorDespues}</th> : null}
              </tr>
            </thead>
            <tbody>
              {c.campos.map((k) => (
                <tr key={k} className="border-b border-borde align-top last:border-0">
                  <th scope="row" className="py-2 pr-4 font-semibold">{nombreCampo(k)}</th>
                  {c.accion !== 'INSERT' ? <td className="py-2 pr-4 [overflow-wrap:anywhere]">{valorLegible(c.antes?.[k])}</td> : null}
                  {c.accion !== 'DELETE' ? <td className="py-2 pr-4 [overflow-wrap:anywhere]">{valorLegible(c.despues?.[k])}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
