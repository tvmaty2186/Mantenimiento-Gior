import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { diasParaVencer, estadoDocumento, puede } from '@gior/shared';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import { Encabezado } from '@/componentes/Encabezado';
import { CATEGORIA_DOCUMENTO, ESTADO_DOCUMENTO, fechaCorta } from '@/componentes/estados';
import { diaDe } from '@/lib/fechas';
import { FormularioDocumento } from '../FormularioDocumento';
import { opcionesDocumento } from '../datos';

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
  searchParams: Promise<{ creado?: string; guardado?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !(puede(permisos, 'documentos.ver') || puede(permisos, 'documentos.administrar'))) notFound();
  const { id } = await params;
  const q = await searchParams;
  const repo = await repositorio();
  const documento = await repo.documento(empresa.id, id);
  if (!documento) notFound();
  const puedeEditar = puede(permisos, 'documentos.subir') || puede(permisos, 'documentos.administrar');
  const opciones = puedeEditar ? await opcionesDocumento(repo, empresa.id) : null;
  const hoy = diaDe(new Date());
  const estado = ESTADO_DOCUMENTO[estadoDocumento(documento.venceEn, documento.avisoDias, hoy)];

  return (
    <div className="flex max-w-4xl flex-col gap-6">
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
          documento.enlace ? (
            <BotonEnlace href={documento.enlace} variante="secundario" icono={<ExternalLink className="size-5" />} externo>
              {textos.botones.abrirArchivo}
            </BotonEnlace>
          ) : null
        }
      />
      {q.creado ? <Alerta tono="exito">{textos.mensajes.documentoCreado}</Alerta> : null}
      {q.guardado ? <Alerta tono="exito">{textos.mensajes.documentoGuardado}</Alerta> : null}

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
