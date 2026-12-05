import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink, FileText } from 'lucide-react';
import { diasParaVencer, estadoDocumento, puede, tamanoLegible } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { CATEGORIA_DOCUMENTO, ESTADO_DOCUMENTO, fechaCorta } from '@/componentes/estados';
import { diaDe, fechaHora } from '@/lib/fechas';
import { FormularioDocumento } from '../FormularioDocumento';
import { opcionesDocumento } from '../datos';
import { SubirArchivo } from '../SubirArchivo';

export const metadata: Metadata = { title: 'Documento' };

/** "Vence en 12 días", "Venció hace 3 días", "Vence hoy". */
function textoPlazo(venceEn: string, hoy: string) {
  const d = diasParaVencer(venceEn, hoy);
  if (d === 0) return 'Vence hoy';
  if (d > 0) return d === 1 ? 'Vence mañana' : `Vence en ${d} días`;
  return d === -1 ? 'Venció ayer' : `Venció hace ${-d} días`;
}

export default async function PaginaDocumento({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creado?: string; guardado?: string; subido?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'documentos.ver') || puede(permisos, 'documentos.administrar'))) notFound();
  const { id } = await params;
  const q = await searchParams;
  const repo = await repositorio();
  const documento = await repo.documento(empresa.id, id);
  if (!documento) notFound();
  const puedeEditar = puede(permisos, 'documentos.subir') || puede(permisos, 'documentos.administrar');
  const [opciones, archivos] = await Promise.all([
    puedeEditar ? opcionesDocumento(repo, empresa.id) : Promise.resolve(null),
    repo.archivos(empresa.id, 'documento', documento.id),
  ]);
  const actual = archivos[0];
  const hoy = diaDe(new Date());
  const estado = ESTADO_DOCUMENTO[estadoDocumento(documento.venceEn, documento.avisoDias, hoy)];

  return (
    <div className="flex w-full flex-col gap-6">
      <div>
        <BotonEnlace href="/admin/documentos" variante="terciario" icono={<ArrowLeft className="size-5" />}>
          {textos.botones.volver}
        </BotonEnlace>
      </div>
      <Encabezado
        titulo={documento.nombre}
        ayuda={
          <span className="inline-flex flex-wrap items-center gap-3">
            <Insignia tono={estado.tono}>{estado.texto}</Insignia>
            {documento.venceEn ? (
              <span className="numeros">
                {textoPlazo(documento.venceEn, hoy)} ({fechaCorta(documento.venceEn)})
              </span>
            ) : null}
            <span>{CATEGORIA_DOCUMENTO[documento.categoria]}</span>
            <span>
              {documento.equipoNombre
                ? `${documento.equipoNombre} · ${documento.localNombre ?? ''}`
                : documento.localNombre ?? textos.etiquetas.todaLaEmpresa}
            </span>
          </span>
        }
        acciones={
          actual ? (
            <BotonEnlace href={`/admin/archivos/${actual.id}`} variante="secundario" icono={<FileText className="size-5" />} externo>
              {textos.botones.abrirArchivo}
            </BotonEnlace>
          ) : documento.enlace ? (
            <BotonEnlace href={documento.enlace} variante="secundario" icono={<ExternalLink className="size-5" />} externo>
              {textos.botones.abrirArchivo}
            </BotonEnlace>
          ) : null
        }
      />
      {q.creado ? <Alerta tono="exito">{textos.mensajes.documentoCreado}</Alerta> : null}
      {q.guardado ? <Alerta tono="exito">{textos.mensajes.documentoGuardado}</Alerta> : null}
      {q.subido ? <Alerta tono="exito">{textos.mensajes.archivoSubido}</Alerta> : null}

      <section aria-labelledby="archivos" className="hoja flex flex-col gap-4 p-5">
        <h2 id="archivos" className="text-xl font-semibold">{textos.titulos.archivos}</h2>
        {archivos.length === 0 ? <p className="text-texto-2">{textos.mensajes.sinArchivos}</p> : null}
        {archivos.length > 0 ? (
          <ol className="flex flex-col divide-y divide-borde">
            {archivos.map((a, n) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold [overflow-wrap:anywhere]">{a.nombre}</span>
                    {n === 0 ? <Insignia tono="exito">{textos.estados.archivoActual}</Insignia> : null}
                  </span>
                  <span className="flex flex-wrap gap-x-3 text-sm text-texto-2">
                    <span className="numeros">{fechaHora(a.creadoEn)}</span>
                    <span className="numeros">{tamanoLegible(a.tamano)}</span>
                    {a.subidoPorNombre ? (
                      <span className="[overflow-wrap:anywhere]">
                        {textos.etiquetas.subidoPor}: {a.subidoPorNombre}
                      </span>
                    ) : null}
                  </span>
                </div>
                <BotonEnlace href={`/admin/archivos/${a.id}`} variante="secundario" icono={<ExternalLink className="size-5" />} externo etiquetaAccesible={`${textos.botones.verArchivo} ${a.nombre}`}>
                  {textos.botones.verArchivo}
                </BotonEnlace>
              </li>
            ))}
          </ol>
        ) : null}
        {puedeEditar ? <SubirArchivo documentoId={documento.id} /> : null}
      </section>

      {opciones ? (
        <FormularioDocumento key={documento.version} documento={documento} {...opciones} />
      ) : (
        <section aria-label={textos.titulos.datosDocumento} className="hoja flex flex-col gap-3 p-5">
          {documento.numero ? (
            <p>
              <strong>{textos.etiquetas.numeroDocumento}:</strong> {documento.numero}
            </p>
          ) : null}
          {documento.emitidoEn ? (
            <p className="numeros">
              <strong>{textos.etiquetas.emitidoEn}:</strong> {fechaCorta(documento.emitidoEn)}
            </p>
          ) : null}
          {documento.notas ? <p className="whitespace-pre-line">{documento.notas}</p> : null}
        </section>
      )}
    </div>
  );
}
