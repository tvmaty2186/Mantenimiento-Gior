'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarMarca, type EstadoMarca } from './acciones';

const MAXIMO_LOGO = 1024 * 1024;

/** Nombre y logo del sistema (ADR 039). */
export function FormularioMarca({ nombre, version, conLogo }: { nombre: string; version: number; conLogo: boolean }) {
  const { estado, enviar, enviando } = useEnvio<EstadoMarca>(guardarMarca.bind(null, version), {});
  const [errorLogo, setErrorLogo] = useState<string | null>(null);
  const e = estado.errores ?? {};
  return (
    <form
      onSubmit={(ev) => {
        const logo = new FormData(ev.currentTarget).get('logo');
        if (logo instanceof File && logo.size > MAXIMO_LOGO) {
          ev.preventDefault();
          setErrorLogo(textos.mensajes.logoPesado);
          return;
        }
        setErrorLogo(null);
        enviar(ev);
      }}
      noValidate
      className="flex flex-col gap-5"
    >
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.nombreSistema} error={e.nombre}>
          <Entrada name="nombre" maxLength={40} autoComplete="off" defaultValue={nombre} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.logoNuevo} opcional ayuda={textos.ayudas.logoNuevo} error={errorLogo ?? e.logo}>
          <Entrada
            type="file"
            name="logo"
            accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
            className="py-2 file:mr-3 file:rounded file:border-0 file:bg-marca-suave file:px-3 file:font-semibold file:text-marca"
            onChange={() => setErrorLogo(null)}
          />
        </Campo>
      </div>
      {conLogo ? <Casilla name="quitarLogo" value="si" etiqueta={textos.etiquetas.quitarLogo} /> : null}
      <div>
        <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
          {textos.botones.guardar}
        </Boton>
      </div>
    </form>
  );
}
