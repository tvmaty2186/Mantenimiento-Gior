'use client';

import { useActionState, useCallback, useState, useTransition, type FormEvent } from 'react';
import { normalizarCodigoQr } from '@gior/shared';
import { Save } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Entrada, Selector, textos } from '@gior/ui';
import { ElegirConAlta } from '@/componentes/crear/DesplegableConAlta';
import { ESTADOS_EQUIPO, type Area, type Equipo, type TipoEquipo } from '@/lib/datos/tipos';
import { ESTADO_EQUIPO } from '@/componentes/estados';
import { EscanerQr } from '@/componentes/EscanerQr';
import { guardarEquipo, type EstadoFormulario } from './acciones';

/** Alta y edición de un equipo. El local se elige al crear; después se cambia con un traslado. */
export function FormularioEquipo({
  equipo,
  locales,
  areas,
  tipos,
  localInicial,
  editable,
  volver,
}: {
  equipo: Equipo | null;
  locales: { id: string; nombre: string }[];
  areas: Area[];
  /** Tipos de equipo de la lista (ADR 111). */
  tipos: TipoEquipo[];
  localInicial?: string | undefined;
  editable: boolean;
  /** Creado desde la lista de otra planilla: al guardar vuelve ahí (ADR 058). */
  volver?: string | null;
}) {
  const [estado, accion, guardando] = useActionState<EstadoFormulario, FormData>(guardarEquipo, {});
  const tipoActual = tipos.find((t) => t.nombre.toLowerCase() === (equipo?.tipo ?? '').trim().toLowerCase())?.id ?? '';
  const [, iniciar] = useTransition();
  const e = estado.errores ?? {};
  const enviar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const datos = new FormData(ev.currentTarget);
    iniciar(() => accion(datos));
  };

  return (
    <form onSubmit={enviar} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="id" value={equipo?.id ?? ''} />
      <input type="hidden" name="version" value={equipo?.version ?? ''} />
      {volver ? <input type="hidden" name="volver" value={volver} /> : null}
      {equipo ? <input type="hidden" name="localId" value={equipo.localId} /> : null}
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {estado.ok ? <Alerta tono="exito">{textos.mensajes.equipoGuardado}</Alerta> : null}
      {!editable ? <Alerta tono="info">{textos.mensajes.sinPermisoEditarDatos}</Alerta> : null}

      <fieldset disabled={!editable || guardando} className="min-w-0">
        <section aria-labelledby="datos-equipo" className="hoja p-5">
          <h2 id="datos-equipo" className="text-xl font-semibold">{textos.titulos.datosEquipo}</h2>
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre} className="md:col-span-2">
              <Entrada name="nombre" defaultValue={equipo?.nombre ?? ''} maxLength={120} required />
            </Campo>
            {equipo ? (
              <Campo etiqueta={textos.etiquetas.local} ayuda={textos.ayudas.trasladoEquipo}>
                <Entrada value={equipo.localNombre} readOnly disabled />
              </Campo>
            ) : (
              <Campo etiqueta={textos.etiquetas.local} error={e.localId}>
                <ElegirConAlta alta="local" name="localId" opciones={locales} inicial={localInicial ?? ''} />
              </Campo>
            )}
            <Campo etiqueta={textos.etiquetas.area} opcional error={e.areaId}>
              <ElegirConAlta
                alta="especialidad"
                name="areaId"
                opcional
                opciones={areas.filter((a) => a.activo || a.id === equipo?.areaId)}
                inicial={equipo?.areaId ?? ''}
              />
            </Campo>
            <Campo etiqueta={textos.etiquetas.codigo} opcional={!equipo} error={e.codigo} ayuda={equipo ? undefined : textos.ayudas.codigoEquipo}>
              <Entrada name="codigo" defaultValue={equipo?.codigo ?? ''} maxLength={30} className="max-w-56" />
            </Campo>
            <Campo etiqueta={textos.etiquetas.estado} error={e.estado}>
              <Selector name="estado" defaultValue={equipo?.estado ?? 'operativo'}>
                {ESTADOS_EQUIPO.map((s) => (
                  <option key={s} value={s}>
                    {ESTADO_EQUIPO[s].texto}
                  </option>
                ))}
              </Selector>
            </Campo>
            <Campo etiqueta={textos.etiquetas.tipo} opcional error={e.tipoId ?? e.tipo}>
              <ElegirConAlta
                alta="tipoEquipo"
                name="tipoId"
                opcional
                opciones={tipos.filter((t) => t.activo || t.id === tipoActual)}
                inicial={tipoActual}
              />
            </Campo>
            <Campo etiqueta={textos.etiquetas.marca} opcional error={e.marca}>
              <Entrada name="marca" defaultValue={equipo?.marca ?? ''} maxLength={60} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.modelo} opcional error={e.modelo}>
              <Entrada name="modelo" defaultValue={equipo?.modelo ?? ''} maxLength={60} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.nroSerie} opcional error={e.nroSerie}>
              <Entrada name="nroSerie" defaultValue={equipo?.nroSerie ?? ''} maxLength={80} />
            </Campo>
            <Campo etiqueta={textos.etiquetas.fechaInstalacion} opcional error={e.fechaInstalacion}>
              <Entrada name="fechaInstalacion" type="date" defaultValue={equipo?.fechaInstalacion ?? ''} className="max-w-56" />
            </Campo>
            <Campo etiqueta={textos.etiquetas.garantiaHasta} opcional error={e.garantiaHasta}>
              <Entrada name="garantiaHasta" type="date" defaultValue={equipo?.garantiaHasta ?? ''} className="max-w-56" />
            </Campo>
            <Campo etiqueta={textos.etiquetas.ubicacionInterna} opcional error={e.ubicacionInterna} className="md:col-span-2">
              <Entrada name="ubicacionInterna" defaultValue={equipo?.ubicacionInterna ?? ''} maxLength={120} placeholder="Por ejemplo: cocina caliente, al fondo" />
            </Campo>
            <Campo etiqueta={textos.etiquetas.notas} opcional error={e.notas} className="md:col-span-2">
              <AreaTexto name="notas" defaultValue={equipo?.notas ?? ''} maxLength={2000} />
            </Campo>
            {!equipo ? <EtiquetaPreimpresa error={e.etiqueta} /> : null}
            <Casilla name="activo" etiqueta={textos.etiquetas.activo} defaultChecked={equipo?.activo ?? true} />
          </div>
        </section>
      </fieldset>

      {editable ? (
        <div>
          <Boton type="submit" icono={<Save className="size-5" />} cargando={guardando}>
            {volver ? textos.botones.guardarYVolver : textos.botones.guardarEquipo}
          </Boton>
        </div>
      ) : null}
    </form>
  );
}

/** Al crear: código de una etiqueta ya impresa (opcional), escrito, con lector o con la cámara. */
function EtiquetaPreimpresa({ error }: { error: string | undefined }) {
  const [codigo, setCodigo] = useState('');
  const leido = useCallback((t: string) => setCodigo(normalizarCodigoQr(t) ?? t.trim()), []);
  return (
    <div className="flex flex-col gap-3 md:col-span-2">
      <Campo etiqueta={textos.etiquetas.etiquetaPreimpresa} opcional ayuda={textos.ayudas.etiquetaPreimpresa} error={error}>
        <Entrada
          name="etiqueta"
          value={codigo}
          onChange={(ev) => setCodigo(ev.target.value)}
          onKeyDown={(ev) => {
            // Los lectores de QR terminan con Enter: que no envíe el formulario.
            if (ev.key === 'Enter') ev.preventDefault();
          }}
          maxLength={300}
          autoComplete="off"
          spellCheck={false}
          className="max-w-md font-mono"
        />
      </Campo>
      <EscanerQr alLeer={leido} />
    </div>
  );
}
