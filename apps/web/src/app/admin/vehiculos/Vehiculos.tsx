'use client';

import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Save, Truck } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, GrupoBotones, Insignia, textos } from '@gior/ui';
import type { VehiculoDeLista } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarVehiculo, type EstadoVehiculo } from './acciones';

function Campos({ v, errores }: { v?: VehiculoDeLista; errores: Record<string, string> }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Campo etiqueta={textos.etiquetas.nombre} error={errores.nombre} ayuda="Como le dicen: Kangoo 1">
        <Entrada name="nombre" maxLength={40} defaultValue={v?.nombre} />
      </Campo>
      <Campo etiqueta={textos.etiquetas.patente} error={errores.patente}>
        <Entrada name="patente" maxLength={12} autoCapitalize="characters" defaultValue={v?.patente ?? ''} />
      </Campo>
      <Campo etiqueta={textos.etiquetas.modeloVehiculo} error={errores.modelo}>
        <Entrada name="modelo" maxLength={60} defaultValue={v?.modelo ?? ''} />
      </Campo>
    </div>
  );
}

export function NuevoVehiculo() {
  // Al guardar bien, los campos quedan vacíos para cargar el siguiente.
  const [vuelta, setVuelta] = useState(0);
  const { estado, enviar, enviando } = useEnvio<EstadoVehiculo>(async (previo, datos) => {
    const r = await guardarVehiculo(previo, datos);
    if (r.ok) setVuelta((n) => n + 1);
    return r;
  }, {});
  return (
    <form key={vuelta} onSubmit={enviar as (e: FormEvent<HTMLFormElement>) => void} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono={estado.ok ? 'exito' : 'peligro'}>{estado.mensaje}</Alerta> : null}
      <Campos errores={estado.errores ?? {}} />
      <GrupoBotones alinear="inicio">
        <Boton type="submit" icono={<Plus className="size-5" />} cargando={enviando}>
          {textos.botones.nuevoVehiculo}
        </Boton>
      </GrupoBotones>
    </form>
  );
}

export function FilaVehiculo({ vehiculo: v, loTiene }: { vehiculo: VehiculoDeLista; loTiene: string | null }) {
  const [editando, setEditando] = useState(false);
  const { estado, enviar, enviando } = useEnvio<EstadoVehiculo>(async (previo, datos) => {
    const r = await guardarVehiculo(previo, datos);
    if (r.ok) setEditando(false);
    return r;
  }, {});
  if (!editando) {
    return (
      <li aria-label={v.nombre} className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-marca-suave text-marca">
          <Truck className="size-6" />
        </span>
        <span className="flex min-w-32 flex-1 flex-col [overflow-wrap:anywhere]">
          <span className="font-semibold">{v.nombre}</span>
          <span className="numeros text-sm text-texto-2">{[v.modelo, v.patente].filter(Boolean).join(' · ') || '—'}</span>
        </span>
        {!v.activo ? (
          <Insignia tono="neutro">{textos.estados.inactivo}</Insignia>
        ) : loTiene ? (
          <span className="font-semibold">{textos.etiquetas.loTiene.replace('{quien}', loTiene)}</span>
        ) : (
          <Insignia tono="exito">{textos.etiquetas.libre}</Insignia>
        )}
        <Boton variante="terciario" tamano="compacto" icono={<Pencil className="size-4" />} onClick={() => setEditando(true)} aria-label={`${textos.botones.editar} ${v.nombre}`}>
          {textos.botones.editar}
        </Boton>
      </li>
    );
  }
  return (
    <li className="px-4 py-4">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        <input type="hidden" name="id" value={v.id} />
        <input type="hidden" name="version" value={v.version} />
        <Campos v={v} errores={estado.errores ?? {}} />
        <Casilla name="activo" etiqueta={textos.etiquetas.activo} defaultChecked={v.activo} />
        <GrupoBotones alinear="inicio">
          <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
            {textos.botones.guardarVehiculo}
          </Boton>
          <Boton variante="terciario" onClick={() => setEditando(false)} disabled={enviando}>
            {textos.botones.cancelar}
          </Boton>
        </GrupoBotones>
      </form>
    </li>
  );
}
