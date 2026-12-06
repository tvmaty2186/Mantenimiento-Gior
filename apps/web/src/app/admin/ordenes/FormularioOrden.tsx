'use client';

import { useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Entrada, Selector, textos } from '@gior/ui';
import { PRIORIDADES_ORDEN, type Orden, type UsoFormulario } from '@/lib/datos/tipos';
import { separarSugeridos } from '@/lib/sugerencias-formularios';
import { TIPOS_ATENCION } from '@gior/shared';
import { ATENCION, PRIORIDAD_ORDEN } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { aEntradaFechaHora } from '@/lib/fechas';
import { crearOrden, guardarOrden, type EstadoAccion } from './acciones';

type Opcion = { id: string; nombre: string };
export type OpcionFormulario = Opcion & { uso?: UsoFormulario; tiposEquipo?: string[] };
type OpcionEquipo = Opcion & { localId: string; codigo: string; tipo?: string | null };

/**
 * Alta (con local, equipos y formularios) o edición de los datos de una OT.
 * En el alta, al elegir el local se muestran solo sus equipos.
 */
export function FormularioOrden({
  orden,
  locales = [],
  areas,
  equipos = [],
  formularios = [],
  localInicial = '',
  equipoInicial = '',
  editable = true,
}: {
  orden?: Orden;
  locales?: Opcion[];
  areas: Opcion[];
  equipos?: OpcionEquipo[];
  formularios?: OpcionFormulario[];
  localInicial?: string;
  equipoInicial?: string;
  editable?: boolean;
}) {
  const nueva = !orden;
  const { estado, enviar, enviando } = useEnvio<EstadoAccion>(nueva ? crearOrden : guardarOrden, {});
  const [localId, setLocalId] = useState(localInicial);
  const e = estado.errores ?? {};
  const equiposLocal = equipos.filter((x) => x.localId === localId);
  const [equiposElegidos, setEquiposElegidos] = useState<string[]>(equipoInicial ? [equipoInicial] : []);
  const [formulariosElegidos, setFormulariosElegidos] = useState<string[]>([]);
  const tiposElegidos = equiposLocal.filter((x) => equiposElegidos.includes(x.id)).map((x) => x.tipo ?? '');
  const { sugeridos, otros } = separarSugeridos(formularios, tiposElegidos);
  const alternar = (lista: string[], id: string, si: boolean) => (si ? [...lista, id] : lista.filter((x) => x !== id));
  const casillaFormulario = (f: OpcionFormulario) => (
    <Casilla
      key={f.id}
      name="formularios"
      value={f.id}
      checked={formulariosElegidos.includes(f.id)}
      onChange={(ev) => setFormulariosElegidos(alternar(formulariosElegidos, f.id, ev.target.checked))}
      etiqueta={f.nombre}
    />
  );

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.ordenGuardada}</Alerta> : null}
      {orden ? (
        <>
          <input type="hidden" name="id" value={orden.id} />
          <input type="hidden" name="version" value={orden.version} />
        </>
      ) : null}
      <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-5">
        {nueva ? (
          <Campo etiqueta={textos.etiquetas.local} error={e.localId}>
            <Selector name="localId" value={localId} onChange={(ev) => setLocalId(ev.target.value)}>
              <option value="">—</option>
              {locales.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nombre}
                </option>
              ))}
            </Selector>
          </Campo>
        ) : null}
        <Campo etiqueta={textos.etiquetas.titulo} error={e.titulo}>
          <Entrada name="titulo" maxLength={120} defaultValue={orden?.titulo ?? ''} placeholder="Por ejemplo: Freidora no calienta" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.descripcion} error={e.descripcion} opcional>
          <AreaTexto name="descripcion" maxLength={4000} defaultValue={orden?.descripcion ?? ''} />
        </Campo>
        <div className="flex flex-wrap items-start gap-5 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:basis-48">
          <Campo etiqueta={textos.etiquetas.prioridad} error={e.prioridad}>
            <Selector name="prioridad" defaultValue={orden?.prioridad ?? 'media'}>
              {PRIORIDADES_ORDEN.map((p) => (
                <option key={p} value={p}>
                  {PRIORIDAD_ORDEN[p].texto}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.atencion} error={e.atencion} ayuda={textos.ayudas.atencion}>
            <Selector name="atencion" defaultValue={orden?.atencion ?? 'programada'}>
              {TIPOS_ATENCION.map((a) => (
                <option key={a} value={a}>
                  {ATENCION[a].texto}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.area} error={e.areaId} opcional>
            <Selector name="areaId" defaultValue={orden?.areaId ?? ''}>
              <option value="">—</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </Selector>
          </Campo>
        </div>
        <div className="flex flex-wrap items-start gap-5 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:basis-48">
          <Campo etiqueta={textos.etiquetas.programadaPara} error={e.programadaPara} opcional>
            <Entrada name="programadaPara" type="datetime-local" defaultValue={aEntradaFechaHora(orden?.programadaPara ?? null)} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.venceEn} error={e.venceEn} opcional>
            <Entrada name="venceEn" type="datetime-local" defaultValue={aEntradaFechaHora(orden?.venceEn ?? null)} />
          </Campo>
        </div>

        {nueva ? (
          <>
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1.5 font-semibold">{textos.titulos.equiposOrden}</legend>
              {!localId ? (
                <p className="text-texto-2">{textos.mensajes.eligeLocalPrimero}</p>
              ) : equiposLocal.length === 0 ? (
                <p className="text-texto-2">{textos.mensajes.sinEquiposLocal}</p>
              ) : (
                equiposLocal.map((x) => (
                  <Casilla
                    key={x.id}
                    name="equipos"
                    value={x.id}
                    checked={equiposElegidos.includes(x.id)}
                    onChange={(ev) => setEquiposElegidos(alternar(equiposElegidos, x.id, ev.target.checked))}
                    etiqueta={`${x.codigo} · ${x.nombre}`}
                  />
                ))
              )}
            </fieldset>
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1.5 font-semibold">{textos.titulos.formulariosOrden}</legend>
              {formularios.length === 0 ? (
                <p className="text-texto-2">{textos.mensajes.sinFormulariosPublicados}</p>
              ) : sugeridos.length === 0 ? (
                formularios.map(casillaFormulario)
              ) : (
                <>
                  <p className="text-sm text-texto-2">{textos.ayudas.formulariosSugeridos}</p>
                  <div role="group" aria-label={textos.etiquetas.formulariosSugeridos} className="flex flex-col gap-1">
                    <p className="text-sm font-semibold">{textos.etiquetas.formulariosSugeridos}</p>
                    {sugeridos.map(casillaFormulario)}
                  </div>
                  {otros.length > 0 ? (
                    <div role="group" aria-label={textos.etiquetas.otrosFormularios} className="mt-2 flex flex-col gap-1">
                      <p className="text-sm font-semibold">{textos.etiquetas.otrosFormularios}</p>
                      {otros.map(casillaFormulario)}
                    </div>
                  ) : null}
                </>
              )}
            </fieldset>
          </>
        ) : null}
      </fieldset>
      {editable ? (
        <div>
          <Boton
            type="submit"
            icono={nueva ? <Plus className="size-5" /> : <Save className="size-5" />}
            cargando={enviando}
          >
            {nueva ? textos.botones.crearOrden : textos.botones.guardarOrden}
          </Boton>
        </div>
      ) : null}
    </form>
  );
}
