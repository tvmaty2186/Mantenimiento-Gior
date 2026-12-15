import type { Metadata } from 'next';
import Link from '@/componentes/Enlace';
import { notFound } from 'next/navigation';
import { Wrench } from 'lucide-react';
import { puede } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { borradorCorrectiva } from '@/lib/correctiva';
import { codigoOrden } from '@/componentes/estados';
import { RespuestasFormulario } from '@/componentes/formularios/RespuestasFormulario';
import { fechaHora } from '@/lib/fechas';
import { estadoRespuesta, puedeCompletarFormularios } from '../../../respuestas';
import { CompletarFormulario } from './CompletarFormulario';

export const metadata: Metadata = { title: 'Formulario de la OT' };

export default async function PaginaFormularioOrden({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; fid: string }>;
  searchParams: Promise<{ guardado?: string }>;
}) {
  const { empresa, permisos, sesion, modo } = await contexto();
  if (!empresa || !puede(permisos, 'ordenes.ver')) notFound();
  const { id, fid } = await params;
  const { guardado } = await searchParams;
  const repo = await repositorio();
  const [orden, formularios] = await Promise.all([repo.orden(empresa.id, id), repo.formulariosOrden(empresa.id, id)]);
  const formulario = formularios.find((f) => f.id === decodeURIComponent(fid));
  if (!orden || !formulario) notFound();

  const r = formulario.respuesta;
  const completa = puedeCompletarFormularios(orden, sesion.usuarioId, permisos) && r?.estado !== 'enviada';
  const estado = estadoRespuesta(r);

  return (
    <div className="flex w-full flex-col gap-6">
      <p>
        <Link href={`/admin/ordenes/${orden.id}`} className="text-marca underline underline-offset-4 [overflow-wrap:anywhere]">
          {codigoOrden(orden.numero)} · {orden.titulo}
        </Link>
      </p>
      <Encabezado
        titulo={formulario.nombre}
        ayuda={
          <span className="inline-flex flex-wrap items-center gap-3">
            <Insignia tono={estado.tono}>{estado.texto}</Insignia>
            {r?.noConforme ? <Insignia tono="peligro">{textos.estados.conFallas}</Insignia> : null}
            <span>
              {textos.etiquetas.version} {formulario.versionNumero}
            </span>
            {r?.estado === 'enviada' && r.enviadaEn ? (
              <span>
                {r.enviadaPor ?? ''} · {fechaHora(r.enviadaEn)}
              </span>
            ) : null}
          </span>
        }
      />
      {guardado ? <Alerta tono="exito">{textos.mensajes.borradorRespuestaGuardado}</Alerta> : null}
      {puede(permisos, 'ordenes.crear', 'locales_asignados') && borradorCorrectiva(orden, formulario) ? (
        <div className="hoja flex flex-wrap items-center gap-x-4 gap-y-3 p-5">
          <p className="min-w-0 flex-1 basis-60">{textos.ayudas.crearCorrectiva}</p>
          <BotonEnlace
            href={`/admin/ordenes/nueva?desde=${encodeURIComponent(orden.id)}&formulario=${encodeURIComponent(formulario.id)}`}
            icono={<Wrench className="size-5" />}
          >
            {textos.botones.crearCorrectiva}
          </BotonEnlace>
        </div>
      ) : null}

      <section aria-labelledby="respuestas" className="hoja flex flex-col gap-4 p-5">
        <h2 id="respuestas" className="text-xl font-semibold">{textos.titulos.respuestas}</h2>
        {completa ? (
          <>
            <p className="text-texto-2">{textos.ayudas.completarFormulario}</p>
            <CompletarFormulario
              key={r?.version ?? 0}
              ordenId={orden.id}
              otFormularioId={formulario.id}
              definicion={formulario.definicion}
              valoresIniciales={r?.valores ?? {}}
              version={r?.version ?? null}
              datosDePrueba={modo === 'demo'}
            />
          </>
        ) : r ? (
          <>
            {r.estado === 'borrador' ? <p className="text-texto-2">{textos.ayudas.soloVerFormulario}</p> : null}
            <RespuestasFormulario definicion={formulario.definicion} valores={r.valores} camposNoConformes={r.camposNoConformes} />
          </>
        ) : (
          <>
            <p className="text-texto-2">{textos.mensajes.sinRespuesta}</p>
            <p className="text-texto-2">{textos.ayudas.soloVerFormulario}</p>
          </>
        )}
      </section>
    </div>
  );
}
