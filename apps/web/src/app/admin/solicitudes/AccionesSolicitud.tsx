'use client';

import { useState } from 'react';
import { ArrowRightLeft, Check, MessageSquare, PackageCheck, Send, X, XCircle } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Selector, textos, type VarianteBoton } from '@gior/ui';
import type { AccionSolicitud } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { accionSolicitud, derivarSolicitud, prepararEntrega, type EstadoSolicitudForm } from './acciones';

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

/**
 * El pañol arma la entrega (ADR 096): para retirar en un sitio (sale del depósito al firmar)
 * o en mano (sale del depósito al registrarla y el técnico confirma en la app).
 */
export function PrepararEntrega({
  id,
  version,
  sitios,
  depositos,
}: {
  id: string;
  version: number;
  sitios: Array<{ id: string; nombre: string }>;
  /** Vacío: la empresa no lleva control de stock o no hay artículos del catálogo. */
  depositos: Array<{ id: string; nombre: string }>;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(prepararEntrega.bind(null, id), {});
  const [modo, setModo] = useState<'retiro' | 'en_mano'>('retiro');
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={version} />
      {depositos.length > 0 ? <input type="hidden" name="pideDeposito" value="si" /> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.comoSeEntrega} ayuda={modo === 'en_mano' ? textos.ayudas.entregaEnMano : textos.ayudas.entregaParaRetirar}>
          <Selector name="modo" value={modo} onChange={(ev) => setModo(ev.target.value === 'en_mano' ? 'en_mano' : 'retiro')}>
            <option value="retiro">{textos.etiquetas.paraRetirar}</option>
            <option value="en_mano">{textos.etiquetas.enMano}</option>
          </Selector>
        </Campo>
        {modo === 'retiro' ? (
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
        ) : null}
        {depositos.length > 0 ? (
          <Campo etiqueta={textos.etiquetas.saleDe} error={estado.errores?.depositoId}>
            <Selector name="depositoId" defaultValue={depositos.length === 1 ? depositos[0]!.id : ''}>
              <option value="">—</option>
              {depositos.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nombre}
                </option>
              ))}
            </Selector>
          </Campo>
        ) : null}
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

/** Pasar la solicitud a otra área (ADR 096): el estado sigue a lo que hace el área. */
export function DerivarSolicitud({ id, version, areas }: { id: string; version: number; areas: Array<{ id: string; nombre: string }> }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(derivarSolicitud.bind(null, id), {});
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={version} />
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.areaDestino} error={estado.errores?.areaId}>
          <Selector name="areaId" defaultValue={areas.length === 1 ? areas[0]!.id : ''}>
            <option value="">—</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.comentario} opcional>
          <Entrada name="comentarioArea" maxLength={500} />
        </Campo>
      </div>
      <div>
        <Boton type="submit" variante="secundario" icono={<ArrowRightLeft className="size-5" />} cargando={enviando}>
          {textos.botones.pasarAOtraArea}
        </Boton>
      </div>
    </form>
  );
}
