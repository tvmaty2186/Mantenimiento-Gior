'use client';

import { useState } from 'react';
import { CheckCheck, Handshake, Repeat, UserX } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Desplegable, Entrada, GrupoBotones, Ventana, textos } from '@gior/ui';
import { BotonesContacto } from '@/componentes/BotonesContacto';
import { useEnvio } from '@/componentes/useEnvio';
import type { EstadoOrden, Proveedor, ProveedorOrden } from '@/lib/datos/tipos';
import { fechaHora } from '@/lib/fechas';
import { asignarProveedor, terminarProveedor, type EstadoAccion } from './acciones';

const t = textos.proveedores;
const CON_FINAL: EstadoOrden[] = ['asignada', 'pausada', 'devuelta'];

/** Proveedor que hace la OT (ADR 164): elegirlo, llamarlo, registrar que terminó, cambiarlo o quitarlo. */
export function SeccionProveedor({
  orden,
  deLaOt,
  proveedores,
  areas,
  puedeAsignar,
  administra,
}: {
  orden: { id: string; version: number; estado: EstadoOrden; titulo: string; localNombre: string; areaId: string | null };
  /** El actual (sin fecha de salida) y los anteriores. */
  deLaOt: ProveedorOrden[];
  /** Los que esta persona puede ver: todos o solo los habilitados. */
  proveedores: Proveedor[];
  areas: Array<{ id: string; nombre: string }>;
  puedeAsignar: boolean;
  administra: boolean;
}) {
  const asignar = useEnvio<EstadoAccion>(asignarProveedor, {});
  const quitar = useEnvio<EstadoAccion>(asignarProveedor, {});
  const terminar = useEnvio<EstadoAccion>(terminarProveedor, {});
  const [cambiando, setCambiando] = useState(false);
  const [terminando, setTerminando] = useState(false);
  const [elegido, setElegido] = useState('');
  const actual = deLaOt.find((p) => !p.hasta);
  const anteriores = deLaOt.filter((p) => p.hasta);
  const ficha = proveedores.find((p) => p.id === actual?.proveedorId);
  const nombreArea = new Map(areas.map((a) => [a.id, a.nombre]));
  const especialidades = (p: Proveedor) => p.especialidades.map((id) => nombreArea.get(id) ?? '').filter(Boolean);
  // Quien asigna en sus locales no cambia al que eligió coordinación: no está entre los suyos.
  const ajeno = puedeAsignar && !!actual && !ficha;
  const paraElegir = proveedores.filter((p) => p.activo && p.id !== actual?.proveedorId);
  const deLaEspecialidad = (p: Proveedor) => !!orden.areaId && p.especialidades.includes(orden.areaId);
  const hayDeLaEspecialidad = paraElegir.some(deLaEspecialidad);
  const opciones = [...paraElegir]
    .sort((a, b) => Number(deLaEspecialidad(b)) - Number(deLaEspecialidad(a)) || a.nombre.localeCompare(b.nombre, 'es'))
    .map((p) => ({ id: p.id, nombre: p.nombre, motivos: especialidades(p), ...(hayDeLaEspecialidad ? { sugerida: deLaEspecialidad(p) } : {}) }));
  const ocultos = (
    <>
      <input type="hidden" name="id" value={orden.id} />
      <input type="hidden" name="version" value={orden.version} />
    </>
  );
  const mensaje = asignar.estado.mensaje && !asignar.estado.ok ? asignar.estado.mensaje : quitar.estado.mensaje && !quitar.estado.ok ? quitar.estado.mensaje : null;

  return (
    <div className="flex flex-col gap-4">
      {mensaje ? <Alerta tono="peligro">{mensaje}</Alerta> : null}
      {actual ? (
        <div className="flex flex-wrap items-start gap-4">
          <span aria-hidden="true" className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-marca text-sobre-marca">
            <Handshake className="size-6" />
          </span>
          <div className="flex min-w-48 flex-1 flex-col gap-1 [overflow-wrap:anywhere]">
            <p className="text-lg font-semibold">{actual.nombre}</p>
            {ficha ? <p>{[especialidades(ficha).join(', '), ficha.telefono].filter(Boolean).join(' · ')}</p> : null}
            {ficha?.notas ? <p className="text-texto-2">{ficha.notas}</p> : null}
            {actual.motivo ? <p>{actual.motivo}</p> : null}
          </div>
          {ficha ? (
            <div className="flex flex-wrap gap-2">
              <BotonesContacto nombre={actual.nombre} telefono={ficha.telefono} mensaje={t.hola.replace('{local}', orden.localNombre).replace('{titulo}', orden.titulo)} />
            </div>
          ) : null}
        </div>
      ) : puedeAsignar && paraElegir.length > 0 ? (
        <p className="text-texto-2">{t.ninguno}</p>
      ) : null}

      {puedeAsignar && actual ? (
        <div className="flex flex-wrap gap-2">
          {CON_FINAL.includes(orden.estado) ? (
            <Boton icono={<CheckCheck className="size-5" />} onClick={() => setTerminando(true)}>
              {t.termino}
            </Boton>
          ) : null}
          {!ajeno && !cambiando && opciones.length > 0 ? (
            <Boton variante="secundario" icono={<Repeat className="size-5" />} onClick={() => setCambiando(true)}>
              {t.cambiar}
            </Boton>
          ) : null}
          {!ajeno ? (
            <form onSubmit={quitar.enviar}>
              {ocultos}
              <input type="hidden" name="quitar" value="1" />
              <Boton type="submit" variante="secundario" icono={<UserX className="size-5" />} cargando={quitar.enviando}>
                {t.quitar}
              </Boton>
            </form>
          ) : null}
        </div>
      ) : null}
      {ajeno ? <p className="text-sm text-texto-2">{t.deCoordinacion}</p> : null}

      {puedeAsignar && !ajeno && (!actual || cambiando) ? (
        opciones.length === 0 ? (
          <p className="text-texto-2">{administra ? t.sinCargados : t.sinHabilitados}</p>
        ) : (
          <form onSubmit={asignar.enviar} noValidate className="flex flex-col gap-4">
            {ocultos}
            <div className="grid items-start gap-4 md:grid-cols-2">
              <Campo etiqueta={t.elegir} error={asignar.estado.errores?.proveedor}>
                <Desplegable name="proveedor" opciones={opciones} valor={elegido ? [elegido] : []} alCambiar={(ids) => setElegido(ids[0] ?? '')} textoVacio={textos.etiquetas.elegirUna} />
              </Campo>
              <Campo etiqueta={t.motivo} opcional error={asignar.estado.errores?.motivo}>
                <Entrada name="motivo" maxLength={300} />
              </Campo>
            </div>
            <div>
              <Boton type="submit" variante={actual ? 'principal' : 'secundario'} icono={<Handshake className="size-5" />} cargando={asignar.enviando}>
                {t.asignar}
              </Boton>
            </div>
          </form>
        )
      ) : null}

      {anteriores.length > 0 ? (
        <p className="text-sm text-texto-2 [overflow-wrap:anywhere]">
          {t.anteriores}: {anteriores.map((p) => `${p.nombre} (${fechaHora(p.desde)})`).join(', ')}
        </p>
      ) : null}

      <Ventana abierta={terminando} titulo={t.termino} alCerrar={() => setTerminando(false)}>
        <form onSubmit={terminar.enviar} noValidate className="flex flex-col gap-4">
          {terminar.estado.mensaje ? <Alerta tono="peligro">{terminar.estado.mensaje}</Alerta> : null}
          {ocultos}
          <Campo etiqueta={t.queHizo} ayuda={t.queHizoAyuda} error={terminar.estado.errores?.comentario}>
            <AreaTexto name="comentario" maxLength={400} />
          </Campo>
          <GrupoBotones>
            <Boton type="submit" icono={<CheckCheck className="size-5" />} cargando={terminar.enviando}>
              {t.termino}
            </Boton>
          </GrupoBotones>
        </form>
      </Ventana>
    </div>
  );
}
