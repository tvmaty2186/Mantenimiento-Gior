'use client';

import { useState } from 'react';
import { CheckCircle2, Undo2, XCircle } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, GrupoBotones, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { cambiarEstado, type EstadoAccion } from './acciones';

type Accion = 'validada' | 'devuelta' | 'cancelada';

/** Validar, devolver o cancelar. Devolver y cancelar piden el motivo antes de confirmar. */
export function AccionesOrden({ id, version, disponibles }: { id: string; version: number; disponibles: Accion[] }) {
  const { estado, enviar, enviando } = useEnvio<EstadoAccion>(cambiarEstado, {});
  const [eligiendo, setEligiendo] = useState<Accion | null>(null);
  const conMotivo = eligiendo === 'devuelta' || eligiendo === 'cancelada';
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      {conMotivo ? (
        <>
          <input type="hidden" name="estado" value={eligiendo} />
          <Campo
            etiqueta={textos.etiquetas.motivoCambio}
            ayuda={eligiendo === 'devuelta' ? textos.ayudas.devolver : textos.ayudas.cancelar}
            error={estado.errores?.motivo}
          >
            <AreaTexto name="motivo" maxLength={500} autoFocus />
          </Campo>
          <GrupoBotones alinear="inicio">
            <Boton variante={eligiendo === 'cancelada' ? 'peligro' : 'principal'} type="submit" cargando={enviando}>
              {eligiendo === 'cancelada' ? textos.botones.cancelarOrden : textos.botones.devolverOt}
            </Boton>
            <Boton variante="terciario" onClick={() => setEligiendo(null)}>
              {textos.botones.volver}
            </Boton>
          </GrupoBotones>
        </>
      ) : (
        <GrupoBotones alinear="inicio">
          {disponibles.includes('validada') ? (
            <Boton type="submit" name="estado" value="validada" icono={<CheckCircle2 className="size-5" />} cargando={enviando}>
              {textos.botones.validar}
            </Boton>
          ) : null}
          {disponibles.includes('devuelta') ? (
            <Boton variante="secundario" icono={<Undo2 className="size-5" />} onClick={() => setEligiendo('devuelta')}>
              {textos.botones.devolver}
            </Boton>
          ) : null}
          {disponibles.includes('cancelada') ? (
            <Boton variante="peligro" icono={<XCircle className="size-5" />} onClick={() => setEligiendo('cancelada')}>
              {textos.botones.cancelarOrden}
            </Boton>
          ) : null}
        </GrupoBotones>
      )}
    </form>
  );
}
