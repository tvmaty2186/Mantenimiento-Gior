'use client';

import { useCallback, useState } from 'react';
import { RefreshCw, Tag } from 'lucide-react';
import { normalizarCodigoQr } from '@gior/shared';
import { Alerta, Boton, Campo, Entrada, GrupoBotones, textos } from '@gior/ui';
import { EscanerQr } from '@/componentes/EscanerQr';
import { useEnvio } from '@/componentes/useEnvio';
import { asignarEtiqueta, type EstadoFormulario } from './acciones';

/** Asignar una etiqueta ya impresa (escaneada o escrita) o generar una nueva. */
export function EtiquetaEquipo({ equipo }: { equipo: { id: string; version: number; codigoQr: string } }) {
  const { estado, enviar, enviando } = useEnvio<EstadoFormulario>(asignarEtiqueta, {});
  const [codigo, setCodigo] = useState('');
  const leido = useCallback((t: string) => setCodigo(normalizarCodigoQr(t) ?? t.trim()), []);
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="id" value={equipo.id} />
      <input type="hidden" name="version" value={equipo.version} />
      <p className="text-texto-2">
        {textos.etiquetas.codigoActual}: <span className="font-mono font-semibold text-texto [overflow-wrap:anywhere]">{equipo.codigoQr}</span>
      </p>
      <Campo etiqueta={textos.etiquetas.codigoEtiqueta} ayuda={textos.ayudas.etiquetaEquipo} error={estado.errores?.codigo}>
        <Entrada
          name="codigo"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          maxLength={300}
          autoComplete="off"
          spellCheck={false}
          className="max-w-md font-mono"
        />
      </Campo>
      <EscanerQr alLeer={leido} />
      <GrupoBotones alinear="inicio">
        <Boton type="submit" name="accion" value="asignar" icono={<Tag className="size-5" />} cargando={enviando}>
          {textos.botones.asignarEtiqueta}
        </Boton>
        <Boton type="submit" name="accion" value="generar" variante="terciario" icono={<RefreshCw className="size-5" />} disabled={enviando}>
          {textos.botones.generarEtiqueta}
        </Boton>
      </GrupoBotones>
    </form>
  );
}
