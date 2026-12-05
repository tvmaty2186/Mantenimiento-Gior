'use client';

import { useActionState, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, GrupoBotones, Selector, textos } from '@gior/ui';
import { crearRol, type EstadoNuevoRol } from './acciones';

/** Alta de rol en la misma página (no en una ventana emergente), con opción de copiar permisos. */
export function NuevoRol({ roles }: { roles: { id: string; nombre: string }[] }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion, enviando] = useActionState<EstadoNuevoRol, FormData>(crearRol, {});

  useEffect(() => {
    if (estado.ok) setAbierto(false);
  }, [estado]);

  if (!abierto) {
    return (
      <div className="flex flex-col gap-3">
        {estado.ok ? <Alerta tono="exito">El rol se creó. Ahora podés definir sus permisos en la tabla.</Alerta> : null}
        <div>
          <Boton icono={<Plus className="size-5" />} onClick={() => setAbierto(true)}>
            {textos.botones.crearRol}
          </Boton>
        </div>
      </div>
    );
  }

  return (
    <section aria-labelledby="nuevo-rol" className="rounded-xl border border-borde bg-superficie p-5">
      <h2 id="nuevo-rol" className="text-xl font-semibold">{textos.titulos.nuevoRol}</h2>
      <form action={accion} className="mt-4 flex flex-col gap-5" noValidate>
        {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        <div className="grid gap-5 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.nombreRol} error={estado.errores?.nombre}>
            <Entrada name="nombre" maxLength={60} required autoFocus />
          </Campo>
          <Campo etiqueta={textos.etiquetas.copiarDe} opcional ayuda="Arranca con los mismos permisos que ese rol.">
            <Selector name="copiarDe" defaultValue="">
              <option value="">Sin permisos</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta={textos.etiquetas.descripcion} opcional error={estado.errores?.descripcion} className="md:col-span-2">
            <Entrada name="descripcion" maxLength={250} />
          </Campo>
        </div>
        <GrupoBotones>
          <Boton variante="secundario" onClick={() => setAbierto(false)}>
            {textos.botones.cancelar}
          </Boton>
          <Boton type="submit" cargando={enviando}>
            {textos.botones.crear}
          </Boton>
        </GrupoBotones>
      </form>
    </section>
  );
}
