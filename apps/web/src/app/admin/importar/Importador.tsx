'use client';

import Link from '@/componentes/Enlace';
import { useMemo, useState, useTransition, type FormEvent } from 'react';
import { Download, FileSearch, Upload } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, GrupoBotones, Selector, TablaDatos, clasesBoton, textos, type Columna } from '@gior/ui';
import type { TipoImportacion } from '@gior/shared';
import { importarPlanilla, revisarPlanilla, type Revision } from './acciones';

type Problema = { numero: number; errores: string[] };

const NOMBRE: Record<TipoImportacion, { opcion: string; plural: string; ruta: string; ayuda?: string }> = {
  locales: { opcion: 'Locales', plural: 'locales', ruta: '/admin/locales' },
  equipos: { opcion: 'Equipos', plural: 'equipos', ruta: '/admin/equipos', ayuda: textos.ayudas.importarEquipos },
  articulos: { opcion: 'Artículos de stock', plural: 'artículos', ruta: '/admin/stock', ayuda: textos.ayudas.importarArticulos },
  herramientas: { opcion: 'Herramientas', plural: 'herramientas', ruta: '/admin/herramientas', ayuda: textos.ayudas.importarHerramientas },
  personal: { opcion: 'Personal', plural: 'personas', ruta: '/admin/personal', ayuda: textos.ayudas.importarPersonal },
};

/** Importación en dos pasos: revisar (no guarda nada) e importar (todo o nada). */
export function Importador({ tipos }: { tipos: TipoImportacion[] }) {
  const [tipo, setTipo] = useState<TipoImportacion>(tipos[0] ?? 'locales');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [revision, setRevision] = useState<Revision | null>(null);
  const [revisando, iniciarRevision] = useTransition();
  const [importando, iniciarImportacion] = useTransition();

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

  const listo = revision && !revision.error && revision.total !== undefined && (revision.problemas?.length ?? 0) === 0;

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
          <Boton type="submit" icono={<FileSearch className="size-5" />} cargando={revisando} disabled={!archivo || importando}>
            {textos.botones.revisarArchivo}
          </Boton>
        </GrupoBotones>
      </form>

      {revision ? (
        <section aria-labelledby="resultado" className="flex flex-col gap-4" aria-live="polite">
          <h2 id="resultado" className="text-xl font-semibold">{textos.titulos.resultado}</h2>
          {revision.importadas ? (
            <Alerta tono="exito" titulo={`Se importaron ${revision.importadas} ${NOMBRE[revision.tipo].plural}.`}>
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
          {!revision.importadas && revision.total !== undefined && revision.problemas && revision.problemas.length > 0 ? (
            <>
              <Alerta tono="alerta" titulo={`${revision.problemas.length} de ${revision.total} filas tienen problemas.`}>
                {textos.mensajes.filasConProblemas}
              </Alerta>
              <TablaDatos
                etiqueta="Filas con problemas"
                columnas={columnasProblemas}
                filas={revision.problemas}
                idFila={(p) => String(p.numero)}
              />
            </>
          ) : null}
          {listo && !revision.importadas ? (
            <>
              <Alerta tono="exito" titulo={`Las ${revision.total} filas están bien.`}>
                Revisá las primeras y tocá Importar para guardarlas.
              </Alerta>
              <ul className="flex flex-col divide-y divide-borde rounded-md border border-borde">
                {revision.muestra?.map((m) => (
                  <li key={m.numero} className="flex flex-wrap gap-x-3 px-4 py-2">
                    <span className="numeros text-texto-2">Fila {m.numero}</span>
                    <span className="font-semibold [overflow-wrap:anywhere]">{m.nombre}</span>
                    {m.detalle ? <span className="text-texto-2 [overflow-wrap:anywhere]">{m.detalle}</span> : null}
                  </li>
                ))}
              </ul>
              <div>
                <Boton icono={<Upload className="size-5" />} onClick={importar} cargando={importando}>
                  {textos.botones.importar}
                </Boton>
              </div>
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
