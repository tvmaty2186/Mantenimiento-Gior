'use client';

import { useState } from 'react';
import { ArrowRightLeft, Check, Hammer, MessageSquare, PackageCheck, Send, X, XCircle } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Entrada, Selector, textos, type VarianteBoton } from '@gior/ui';
import type { AccionSolicitud } from '@/lib/datos/tipos';
import { useEnvio } from '@/componentes/useEnvio';
import { TIPO_ENTREGA_HERRAMIENTA } from '@/componentes/estados';
import { Firma } from '../herramientas/Formularios';
import { accionSolicitud, derivarSolicitud, entregarHerramientaSolicitud, prepararEntrega, type EstadoSolicitudForm } from './acciones';

const BOTON: Record<AccionSolicitud, { texto: string; icono: React.ReactNode; variante: VarianteBoton }> = {
  aprobar: { texto: textos.botones.aprobar, icono: <Check className="size-5" />, variante: 'principal' },
  a_panol: { texto: textos.botones.llegoAlPanol, icono: <PackageCheck className="size-5" />, variante: 'principal' },
  a_compras: { texto: textos.botones.pasarACompras, icono: <ArrowRightLeft className="size-5" />, variante: 'secundario' },
  comentar: { texto: textos.botones.comentar, icono: <MessageSquare className="size-5" />, variante: 'secundario' },
  rechazar: { texto: textos.botones.rechazarSolicitud, icono: <X className="size-5" />, variante: 'peligro' },
  cancelar: { texto: textos.botones.cancelarSolicitud, icono: <XCircle className="size-5" />, variante: 'peligro' },
};

/** Lo que hace cada botón rojo: se explica y se confirma antes (informe de prueba del 15/12, ADR 103). */
const CONFIRMAR: Partial<Record<AccionSolicitud, string>> = {
  rechazar: textos.ayudas.confirmarRechazoSolicitud,
  cancelar: textos.ayudas.confirmarCancelarSolicitud,
};

/** Botones según el estado y lo que puede hacer la persona (la base vuelve a controlar todo). */
export function AccionesSolicitud({ id, version, acciones }: { id: string; version: number; acciones: AccionSolicitud[] }) {
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(accionSolicitud.bind(null, id), {});
  const [confirmando, setConfirmando] = useState<AccionSolicitud | null>(null);
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={version} />
      <Campo etiqueta={textos.etiquetas.comentario} opcional ayuda={textos.ayudas.accionesSolicitud} error={estado.errores?.comentario}>
        <AreaTexto name="comentario" maxLength={500} />
      </Campo>
      {confirmando ? (
        <div role="alertdialog" aria-labelledby="confirmar-solicitud" className="flex flex-col gap-3 rounded-md border border-peligro bg-peligro-suave p-4">
          <p id="confirmar-solicitud" className="font-semibold">{CONFIRMAR[confirmando]}</p>
          <div className="flex flex-wrap gap-3">
            <Boton type="submit" name="accion" value={confirmando} variante="peligro" icono={BOTON[confirmando].icono} cargando={enviando}>
              {BOTON[confirmando].texto}
            </Boton>
            <Boton type="button" variante="secundario" onClick={() => setConfirmando(null)} disabled={enviando}>
              {textos.botones.volver}
            </Boton>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          {acciones.map((a) =>
            CONFIRMAR[a] ? (
              <Boton key={a} type="button" variante={BOTON[a].variante} icono={BOTON[a].icono} disabled={enviando} onClick={() => setConfirmando(a)}>
                {BOTON[a].texto}
              </Boton>
            ) : (
              <Boton key={a} type="submit" name="accion" value={a} variante={BOTON[a].variante} icono={BOTON[a].icono} disabled={enviando}>
                {BOTON[a].texto}
              </Boton>
            ),
          )}
        </div>
      )}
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
  items,
}: {
  id: string;
  version: number;
  sitios: Array<{ id: string; nombre: string }>;
  /** Vacío: la empresa no lleva control de stock o no hay artículos del catálogo. */
  depositos: Array<{ id: string; nombre: string }>;
  /** Renglones con algo por entregar: cuánto sale de cada uno (ADR 129). */
  items: Array<{ id: string; descripcion: string; unidad: string; falta: number }>;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(prepararEntrega.bind(null, id), {});
  const [modo, setModo] = useState<'retiro' | 'en_mano'>('retiro');
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={version} />
      {depositos.length > 0 ? <input type="hidden" name="pideDeposito" value="si" /> : null}
      <p className="text-texto-2">{textos.ayudas.entregaParcial}</p>
      <ul className="flex flex-col divide-y divide-borde">
        {items.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2 first:pt-0">
            <input type="hidden" name="itemId" value={i.id} />
            <span className="min-w-0 flex-1 basis-48 [overflow-wrap:anywhere]">
              {i.descripcion}
              <span className="numeros block text-sm text-texto-2">
                {textos.etiquetas.falta}: {i.falta.toLocaleString('es-AR', { maximumFractionDigits: 2 })} {i.unidad}
              </span>
            </span>
            <div className="w-48">
              <Campo etiqueta={textos.etiquetas.cantidadAEntregar} error={estado.errores?.[`cantidad-${i.id}`]}>
                <Entrada
                  aria-label={`${textos.etiquetas.cantidadAEntregar}: ${i.descripcion}`}
                  name={`cantidad-${i.id}`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={i.falta}
                  step="any"
                  defaultValue={i.falta}
                  className="numeros"
                />
              </Campo>
            </div>
          </li>
        ))}
      </ul>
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

type HerramientaDisponible = { id: string; nombre: string; modalidad: 'asignacion' | 'prestamo' | 'ambas'; plazoDias: number };

/** Fecha y hora local para un datetime-local, a N días. */
function enDias(dias: number) {
  const d = new Date(Date.now() + dias * 86_400_000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Entregar una herramienta disponible desde la solicitud: el técnico firma (ADR 097). */
export function EntregarHerramientaSolicitud({
  id,
  version,
  paraNombre,
  herramientas,
}: {
  id: string;
  version: number;
  paraNombre: string;
  herramientas: HerramientaDisponible[];
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoSolicitudForm>(entregarHerramientaSolicitud.bind(null, id), {});
  const e = estado.errores ?? {};
  const [herrId, setHerrId] = useState('');
  const herr = herramientas.find((h) => h.id === herrId);
  const opciones = (['prestamo', 'asignacion'] as const).filter((m) => !herr || herr.modalidad === 'ambas' || herr.modalidad === m);
  const [tipo, setTipo] = useState<'prestamo' | 'asignacion'>('prestamo');
  const tipoValido = opciones.includes(tipo) ? tipo : opciones[0];
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="version" value={version} />
      <p className="text-texto-2">{textos.ayudas.herramientaDesdeSolicitud}</p>
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.herramienta} error={e.herramientaId}>
          <Selector name="herramientaId" value={herrId} onChange={(ev) => setHerrId(ev.target.value)}>
            <option value="">{textos.etiquetas.elegir}</option>
            {herramientas.map((h) => (
              <option key={h.id} value={h.id}>
                {h.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.tipoEntregaHerr} error={e.modalidad}>
          <Selector name="modalidad" value={tipoValido} onChange={(ev) => setTipo(ev.target.value as 'prestamo' | 'asignacion')}>
            {opciones.map((m) => (
              <option key={m} value={m}>
                {TIPO_ENTREGA_HERRAMIENTA[m]}
              </option>
            ))}
          </Selector>
        </Campo>
        {tipoValido === 'prestamo' ? (
          <Campo etiqueta={textos.etiquetas.devolverAntes} error={e.vence}>
            <Entrada name="vence" type="datetime-local" defaultValue={enDias(herr?.plazoDias ?? 7)} key={herrId} />
          </Campo>
        ) : null}
      </div>
      <Firma errores={e} etiquetaNombre={textos.etiquetas.nombreRecibe} nombre={paraNombre} />
      <div>
        <Boton type="submit" icono={<Hammer className="size-5" />} cargando={enviando}>
          {textos.botones.entregarHerramienta}
        </Boton>
      </div>
    </form>
  );
}
