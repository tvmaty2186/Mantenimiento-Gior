'use client';

import { ArrowRightLeft, Check, MessageSquare, PackageCheck, Send, X, XCircle } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Selector, textos, type VarianteBoton } from '@gior/ui';
import type { AccionSolicitud } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { accionSolicitud, prepararEntrega, type EstadoSolicitudForm } from './acciones';

const BOTON: Record<AccionSolicitud, { texto: string; icono: React.ReactNode; variante: VarianteBoton }> = {
  aprobar: { texto: textos.botones.aprobar, icono: <Check className="size-5" />, variante: 'principal' },
  a_panol: { texto: textos.botones.llegoAlPanol, icono: <PackageCheck className="size-5" />, variante: 'principal' },
  a_compras: { texto: textos.botones.pasarACompras, icono: <ArrowRightLeft className="size-5" />, variante: 'secundario' },
  comentar: { texto: textos.botones.comentar, icono: <MessageSquare className="size-5" />, variante: 'secundario' },
  rechazar: { texto: textos.botones.rechazar, icono: <X className="size-5" />, variante: 'peligro' },
  cancelar: { texto: textos.botones.cancelarSolicitud, icono: <XCircle className="size-5" />, variante: 'peligro' },
};

/** Botones según el estado y lo que puede hacer la persona (la base vuelve a controlar todo). */
export function AccionesSolicitud({ id, version, acciones }: { id: string; version: number; acciones: AccionSolicitud[] }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(accionSolicitud.bind(null, id), {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={version} />
      <Campo etiqueta={textos.etiquetas.comentario} opcional ayuda={textos.ayudas.accionesSolicitud} error={estado.errores?.comentario}>
        <AreaTexto name="comentario" maxLength={500} />
      </Campo>
      <div className="flex flex-wrap gap-3">
        {acciones.map((a) => (
          <Boton key={a} type="submit" name="accion" value={a} variante={BOTON[a].variante} icono={BOTON[a].icono} disabled={enviando}>
            {BOTON[a].texto}
          </Boton>
        ))}
      </div>
    </form>
  );
}

/** El pañol elige dónde retira el técnico y arma la entrega. */
export function PrepararEntrega({ id, version, sitios }: { id: string; version: number; sitios: Array<{ id: string; nombre: string }> }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(prepararEntrega.bind(null, id), {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={version} />
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.retiraEn} error={estado.errores?.sitioId}>
          <Selector name="sitioId" defaultValue={sitios.length === 1 ? sitios[0]!.id : ''}>
            <option value="">—</option>
            {sitios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.nota} opcional>
          <Entrada name="nota" maxLength={500} />
        </Campo>
      </div>
      <div>
        <Boton type="submit" icono={<Send className="size-5" />} cargando={enviando}>
          {textos.botones.prepararEntrega}
        </Boton>
      </div>
    </form>
  );
}
