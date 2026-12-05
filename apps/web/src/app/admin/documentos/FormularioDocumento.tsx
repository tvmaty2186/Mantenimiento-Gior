'use client';

import { useState } from 'react';
import { FilePlus, Save } from 'lucide-react';
import { CATEGORIAS_DOCUMENTO } from '@gior/shared';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Entrada, Selector, textos } from '@gior/ui';
import type { Documento } from '@/lib/datos/tipos';
import { CATEGORIA_DOCUMENTO } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarDocumento, type EstadoDocumentoForm } from './acciones';

type Opcion = { id: string; nombre: string };

/** Alta o edición de un documento con vencimiento (ADR 022). */
export function FormularioDocumento({
  documento,
  locales,
  equipos,
  localInicial,
}: {
  documento?: Documento;
  locales: Opcion[];
  equipos: Array<Opcion & { localId: string }>;
  localInicial?: string;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoDocumentoForm>(guardarDocumento, {});
  const e = estado.errores ?? {};
  const [localId, setLocalId] = useState(documento?.localId ?? localInicial ?? '');

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {documento ? (
        <>
          <input type="hidden" name="id" value={documento.id} />
          <input type="hidden" name="version" value={documento.version} />
        </>
      ) : null}

      <section aria-labelledby="datos-documento" className="hoja flex flex-col gap-5 p-5">
        <h2 id="datos-documento" className="text-xl font-semibold">{textos.titulos.datosDocumento}</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
            <Entrada name="nombre" maxLength={120} defaultValue={documento?.nombre ?? ''} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.categoria} error={e.categoria}>
            <Selector name="categoria" defaultValue={documento?.categoria ?? 'habilitacion'}>
              {CATEGORIAS_DOCUMENTO.map((c) => (
                <option key={c} value={c}>
                  {CATEGORIA_DOCUMENTO[c]}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.local} opcional ayuda={textos.ayudas.deQueEs} error={e.localId}>
            <Selector name="localId" value={localId} onChange={(ev) => setLocalId(ev.target.value)}>
              <option value="">{textos.etiquetas.todaLaEmpresa}</option>
              {locales.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nombre}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.equipo} opcional error={e.equipoId}>
            <Selector
              name="equipoId"
              key={localId}
              disabled={!localId}
              defaultValue={documento?.localId === localId ? documento?.equipoId ?? '' : ''}
            >
              <option value="">—</option>
              {equipos
                .filter((x) => x.localId === localId)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nombre}
                  </option>
                ))}
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.numeroDocumento} opcional error={e.numero}>
            <Entrada name="numero" maxLength={60} defaultValue={documento?.numero ?? ''} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.enlaceArchivo} opcional ayuda={textos.ayudas.enlaceArchivo} error={e.enlace}>
            <Entrada name="enlace" type="url" inputMode="url" maxLength={500} defaultValue={documento?.enlace ?? ''} />
          </Campo>
        </div>
        <Campo etiqueta={textos.etiquetas.notas} opcional error={e.notas}>
          <AreaTexto name="notas" maxLength={2000} defaultValue={documento?.notas ?? ''} />
        </Campo>
      </section>

      <section aria-labelledby="vencimiento" className="hoja flex flex-col gap-5 p-5">
        <h2 id="vencimiento" className="text-xl font-semibold">{textos.titulos.vencimiento}</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Campo etiqueta={textos.etiquetas.emitidoEn} opcional error={e.emitidoEn}>
            <Entrada name="emitidoEn" type="date" defaultValue={documento?.emitidoEn ?? ''} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.venceEn} opcional error={e.venceEn}>
            <Entrada name="venceEn" type="date" defaultValue={documento?.venceEn ?? ''} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.avisoDias} ayuda={textos.ayudas.avisoDias} error={e.avisoDias}>
            <Entrada name="avisoDias" inputMode="numeric" defaultValue={String(documento?.avisoDias ?? 30)} />
          </Campo>
        </div>
        <Casilla name="activo" value="si" etiqueta={textos.etiquetas.documentoActivo} defaultChecked={documento?.activo ?? true} />
      </section>

      <div>
        <Boton type="submit" icono={documento ? <Save className="size-5" /> : <FilePlus className="size-5" />} cargando={enviando}>
          {documento ? textos.botones.guardarDocumento : textos.botones.cargarDocumento}
        </Boton>
      </div>
    </form>
  );
}
