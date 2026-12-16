'use client';

import { Save } from 'lucide-react';
import { Alerta, Boton, Casilla, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarControlStock, type EstadoControlStock } from './acciones';

/** Mi empresa › Control de stock (ADR 083): sin control, los artículos se entregan igual y queda el registro firmado. */
export function ControlStock({ usaStock }: { usaStock: boolean }) {
  const { estado, enviar, enviando } = useEnvio<EstadoControlStock>(guardarControlStock, {});
  return (
    <section aria-labelledby="control-stock" className="hoja flex flex-col gap-4 p-5">
      <h2 id="control-stock" className="text-xl font-semibold">{textos.titulos.controlStock}</h2>
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        <Casilla name="usaStock" value="si" defaultChecked={usaStock} etiqueta={textos.etiquetas.usoControlStock} ayuda={textos.ayudas.controlStock} />
        <Link href="/admin/importar" className="inline-flex min-h-11 items-center self-start font-semibold text-marca underline underline-offset-4">
          {textos.botones.irAImportar}
        </Link>
        <div>
          <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
            {textos.botones.guardar}
          </Boton>
        </div>
      </form>
    </section>
  );
}
