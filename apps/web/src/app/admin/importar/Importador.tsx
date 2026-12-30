'use client';

import Link from '@/componentes/Enlace';
import { useMemo, useState, useTransition, type FormEvent } from 'react';
import { Download, FileSearch, Upload } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, GrupoBotones, Selector, TablaDatos, clasesBoton, textos, type Columna } from '@gior/ui';
import { COLUMNAS_IMPORTACION, type TipoImportacion } from '@gior/shared';
import { importarPlanilla, planillaConProblemas, revisarPlanilla, type Revision } from './acciones';

type Problema = { numero: number; errores: string[] };

const NOMBRE: Record<TipoImportacion, { opcion: string; singular: string; plural: string; ruta: string; ayuda?: string }> = {
  locales: { singular: 'local', opcion: 'Locales', plural: 'locales', ruta: '/admin/locales' },
  equipos: { singular: 'equipo', opcion: 'Equipos', plural: 'equipos', ruta: '/admin/equipos', ayuda: textos.ayudas.importarEquipos },
  articulos: { singular: 'artículo', opcion: 'Artículos de stock', plural: 'artículos', ruta: '/admin/stock', ayuda: textos.ayudas.importarArticulos },
  herramientas: { singular: 'herramienta', opcion: 'Herramientas', plural: 'herramientas', ruta: '/admin/herramientas', ayuda: textos.ayudas.importarHerramientas },
  personal: { singular: 'persona', opcion: 'Personal', plural: 'personas', ruta: '/admin/personal', ayuda: textos.ayudas.importarPersonal },
};

/**
 * Importación en dos pasos: revisar (no guarda nada) e importar las filas que están bien (ADR 184). Las que tienen
 * problemas se bajan con el error al lado; las que ya existen se saltean.
 */
export function Importador({ tipos }: { tipos: TipoImportacion[] }) {
  const [tipo, setTipo] = useState<TipoImportacion>(tipos[0] ?? 'locales');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [revision, setRevision] = useState<Revision | null>(null);
  const [revisando, iniciarRevision] = useTransition();
  const [importando, iniciarImportacion] = useTransition();
  const [bajando, iniciarBajada] = useTransition();
  const o = textos.oficina;

  const datos = () => {
    const f = new FormData();
    f.set('tipo', tipo);
    if (archivo) f.set('archivo', archivo);
    return f;
  };

  const revisar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const f = datos();
    iniciarRevision(async () => setRevision(await revisarPlanilla(f)));
  };

  const importar = () => {
    const f = datos();
    iniciarImportacion(async () => setRevision(await importarPlanilla(f)));
  };

  const bajarProblemas = () => {
    const f = datos();
    iniciarBajada(async () => {
      const r = await planillaConProblemas(f);
      if (!r.archivo) return setRevision((v) => (v ? { ...v, error: r.error ?? textos.mensajes.archivoIlegible } : v));
      const bytes = Uint8Array.from(atob(r.archivo), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${tipo}-para-corregir.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  };

  const columnasProblemas = useMemo<Columna<Problema>[]>(
    () => [
      { id: 'fila', titulo: textos.etiquetas.fila, tipo: 'numero', valor: (p) => p.numero, fija: true },
      {
        id: 'problema',
        titulo: textos.etiquetas.problema,
        valor: (p) => p.errores.join(' '),
        celda: (p) => (
          <ul className="flex list-disc flex-col gap-1 py-2 pl-5 whitespace-normal">
            {p.errores.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        ),
        anchoMin: 280,
        anchoMax: 720,
        anchoContenido: 520,
      },
    ],
    [],
  );

  const revisado = revision && !revision.error && revision.total !== undefined;
  const nProblemas = revision?.problemas?.length ?? 0;
  const nSaltadas = revision?.saltadas?.length ?? 0;
  const nValidas = revision?.validas ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={revisar} className="flex flex-col gap-5 hoja p-5" noValidate>
        <div className="grid gap-5 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.queImportar} ayuda={NOMBRE[tipo].ayuda}>
            <Selector
              value={tipo}
              onChange={(e) => {
                setTipo(e.target.value as TipoImportacion);
                setRevision(null);
              }}
            >
              {tipos.map((t) => (
                <option key={t} value={t}>
                  {NOMBRE[t].opcion}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.archivoExcel}>
            <Entrada
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="py-2 file:mr-3 file:rounded file:border-0 file:bg-marca-suave file:px-3 file:font-semibold file:text-marca"
              onChange={(e) => {
                setArchivo(e.target.files?.[0] ?? null);
                setRevision(null);
              }}
            />
          </Campo>
        </div>
        <GrupoBotones className="sm:justify-start">
          <a href={`/admin/importar/plantilla/${tipo}`} className={clasesBoton({ variante: 'secundario' })} download>
            <span aria-hidden="true" className="inline-flex size-5 items-center justify-center">
              <Download className="size-5" />
            </span>
            <span>{textos.botones.descargarPlantilla}</span>
          </a>
          <Boton type="submit" icono={<FileSearch className="size-5" />} cargando={revisando} disabled={!archivo || importando} aria-describedby={!archivo ? 'motivo-revisar' : undefined}>
            {textos.botones.revisarArchivo}
          </Boton>
        </GrupoBotones>
        {!archivo ? <p id="motivo-revisar" className="text-sm text-texto-2">{o.elegiArchivoPrimero}</p> : null}
        <details className="rounded-md border border-borde">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold">{o.queColumnas}</summary>
          <div className="overflow-x-auto border-t border-borde">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="bg-superficie">
                <tr>
                  <th scope="col" className="px-4 py-2">{o.colColumna}</th>
                  <th scope="col" className="px-4 py-2">{o.colObligatoria}</th>
                  <th scope="col" className="px-4 py-2">{o.colEjemplo}</th>
                  <th scope="col" className="px-4 py-2">{o.colValores}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borde">
                {COLUMNAS_IMPORTACION[tipo].map((c) => (
                  <tr key={c.clave}>
                    <td className="px-4 py-2 font-semibold">{c.titulo}</td>
                    <td className="px-4 py-2">{c.obligatoria ? o.si : o.no}</td>
                    <td className="px-4 py-2 text-texto-2">{String(c.ejemplo ?? '')}</td>
                    <td className="px-4 py-2 text-texto-2">{c.valores ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </form>

      {revision ? (
        <section aria-labelledby="resultado" className="flex flex-col gap-4" aria-live="polite">
          <h2 id="resultado" className="text-xl font-semibold">{textos.titulos.resultado}</h2>
          {revision.importadas ? (
            <Alerta tono="exito" titulo={revision.importadas === 1 ? `Se importó 1 ${NOMBRE[revision.tipo].singular}.` : `Se importaron ${revision.importadas} ${NOMBRE[revision.tipo].plural}.`}>
              <Link href={NOMBRE[revision.tipo].ruta} className="font-semibold underline underline-offset-4">
                Ver {NOMBRE[revision.tipo].plural}
              </Link>
            </Alerta>
          ) : null}
          {revision.error ? <Alerta tono="peligro">{revision.error}</Alerta> : null}
          {revision.columnasIgnoradas && revision.columnasIgnoradas.length > 0 ? (
            <Alerta tono="info">
              Estas columnas no se usan y se van a ignorar: {revision.columnasIgnoradas.join(', ')}.
            </Alerta>
          ) : null}
          {revisado ? (
            <div className="hoja flex flex-col gap-4 p-5">
              <ul aria-label={textos.titulos.resultado} className="flex flex-wrap gap-2">
                {!revision.importadas ? (
                  <li className="rounded-full bg-exito-suave px-3 py-1 font-semibold text-exito">{nValidas === 1 ? o.unaListaParaImportar : o.listasParaImportar.replace('{n}', String(nValidas))}</li>
                ) : null}
                {nProblemas > 0 ? <li className="rounded-full bg-peligro-suave px-3 py-1 font-semibold text-peligro">{o.conProblemas.replace('{n}', String(nProblemas))}</li> : null}
                {nSaltadas > 0 ? <li className="rounded-full bg-neutro-suave px-3 py-1 font-semibold text-texto">{nSaltadas === 1 ? o.yaExisteUna : o.yaExisten.replace('{n}', String(nSaltadas))}</li> : null}
              </ul>
              {revision.importadas && nProblemas > 0 ? <Alerta tono="alerta">{nProblemas === 1 ? o.unaSinImportar : o.importadasConProblemas.replace('{n}', String(nProblemas))}</Alerta> : null}
              {nProblemas > 0 ? <p className="text-texto-2">{o.problemasAyuda}</p> : null}
              <GrupoBotones className="sm:justify-start">
                {!revision.importadas && nValidas > 0 ? (
                  <Boton icono={<Upload className="size-5" />} onClick={importar} cargando={importando}>
                    {nValidas === revision.total ? textos.botones.importar : o.importarN.replace('{n}', String(nValidas))}
                  </Boton>
                ) : null}
                {nProblemas > 0 ? (
                  <Boton variante="secundario" icono={<Download className="size-5" />} onClick={bajarProblemas} cargando={bajando}>
                    {o.descargarProblemas}
                  </Boton>
                ) : null}
              </GrupoBotones>
            </div>
          ) : null}
          {revisado && nProblemas > 0 ? (
            <>
              <Alerta tono="alerta" titulo={nProblemas === 1 && revision.total === 1 ? 'La fila tiene problemas.' : `${nProblemas} de ${revision.total} filas tienen problemas.`}>
                {textos.mensajes.filasConProblemas}
              </Alerta>
              <TablaDatos
                etiqueta="Filas con problemas"
                columnas={columnasProblemas}
                filas={revision.problemas ?? []}
                idFila={(p) => String(p.numero)}
              />
            </>
          ) : null}
          {revisado && nSaltadas > 0 ? (
            <details className="hoja" open={nSaltadas <= 10}>
              <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold">{o.saltadasTitulo} ({nSaltadas})</summary>
              <ul className="flex flex-col divide-y divide-borde border-t border-borde">
                {revision.saltadas?.map((m) => (
                  <li key={m.numero} className="flex flex-wrap gap-x-3 px-4 py-2">
                    <span className="numeros text-texto-2">Fila {m.numero}</span>
                    <span>{m.errores.join(' ')}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          {revisado && !revision.importadas && nValidas > 0 ? (
            <>
              {nProblemas === 0 && nSaltadas === 0 ? (
                <Alerta tono="exito" titulo={`Las ${revision.total} filas están bien.`}>
                  Revisá las primeras y tocá Importar para guardarlas.
                </Alerta>
              ) : null}
              <ul aria-label={o.listasParaImportar.replace('{n}', String(nValidas))} className="flex flex-col divide-y divide-borde rounded-md border border-borde">
                {revision.muestra?.map((m) => (
                  <li key={m.numero} className="flex flex-wrap gap-x-3 px-4 py-2">
                    <span className="numeros text-texto-2">Fila {m.numero}</span>
                    <span className="font-semibold [overflow-wrap:anywhere]">{m.nombre}</span>
                    {m.detalle ? <span className="text-texto-2 [overflow-wrap:anywhere]">{m.detalle}</span> : null}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
