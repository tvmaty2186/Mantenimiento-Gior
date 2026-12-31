'use client';

import { useState, type ComponentProps } from 'react';
import { CalendarPlus, Check, Hammer, MapPin, PackageCheck, RefreshCw, RotateCcw, Save, Undo2, X } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Desplegable, Entrada, PanelFirma, Selector, cx, textos } from '@gior/ui';
import { ESTADOS_DEVOLUCION, type EstadoDevolucion, type EstadoHerramienta, type Herramienta, type TipoEntregaHerramienta } from '@/lib/datos/tipos';
import { ESTADO_DEVOLUCION, ESTADO_HERRAMIENTA, TIPO_ENTREGA_HERRAMIENTA } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { CampoFoto } from '@/componentes/foto/CampoFoto';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import type { TipoCrear } from '@/componentes/crear/useCrear';
import {
  cambiarEstadoHerramienta,
  deshacerDevolucion,
  devolverHerramienta,
  entregarHerramienta,
  extenderPrestamo,
  guardarHerramienta,
  moverHerramienta,
  responderMasDias,
  type EstadoHerramientaForm,
} from './acciones';

type Lugar = { id: string; nombre: string };

/** Lista de lugares o técnicos con búsqueda (ADR 058). */
function ElegirUno({
  name,
  opciones,
  inicial = '',
  alta,
  ...resto
}: { name: string; opciones: Lugar[]; inicial?: string; alta: TipoCrear } & Pick<
  ComponentProps<typeof Desplegable>,
  'id' | 'aria-describedby' | 'aria-invalid'
>) {
  // `resto`: id y aria que pone Campo, para que la etiqueta nombre a la lista.
  const [id, setId] = useState(inicial);
  return (
    <DesplegableConAlta {...resto} alta={alta} name={name} opciones={opciones} valor={id ? [id] : []} alCambiar={(ids) => setId(ids[0] ?? '')} />
  );
}

/** Alta o edición de los datos de una herramienta. Al crearla se elige dónde se guarda; entregarla es otra cosa. */
export function FormularioHerramienta({ herramienta, lugares }: { herramienta?: Herramienta; lugares: Lugar[] }) {
  const { estado, enviar, enviando } = useEnvio<EstadoHerramientaForm>(guardarHerramienta, {});
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {herramienta ? (
        <>
          <input type="hidden" name="id" value={herramienta.id} />
          <input type="hidden" name="version" value={herramienta.version} />
        </>
      ) : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.codigo} ayuda={textos.ayudas.codigoHerramienta} error={e.codigo}>
          <Entrada name="codigo" maxLength={30} autoCapitalize="characters" autoComplete="off" defaultValue={herramienta?.codigo ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.nombreHerramienta} error={e.nombre}>
          <Entrada name="nombre" maxLength={120} autoComplete="off" defaultValue={herramienta?.nombre ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.marca} opcional error={e.marca}>
          <Entrada name="marca" maxLength={60} defaultValue={herramienta?.marca ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.nroSerie} opcional error={e.nroSerie}>
          <Entrada name="nroSerie" maxLength={60} autoComplete="off" defaultValue={herramienta?.nroSerie ?? ''} />
        </Campo>
        {herramienta ? null : (
          <Campo etiqueta={textos.etiquetas.lugarHerramienta} ayuda={textos.ayudas.lugarHerramienta} error={e.depositoId}>
            <ElegirUno name="depositoId" alta="deposito" opciones={lugares} inicial={lugares.length === 1 ? lugares[0]!.id : ''} />
          </Campo>
        )}
      </div>
      <Campo etiqueta={textos.etiquetas.notas} opcional error={e.notas}>
        <AreaTexto name="notas" maxLength={500} defaultValue={herramienta?.notas ?? ''} />
      </Campo>
      {herramienta ? null : <CampoFoto ayuda={textos.ayudas.fotoHerramienta} error={e.foto} />}
      <div>
        <Boton type="submit" icono={herramienta ? <Save className="size-5" /> : <Hammer className="size-5" />} cargando={enviando}>
          {herramienta ? textos.botones.guardar : textos.botones.crearHerramienta}
        </Boton>
      </div>
    </form>
  );
}

/** Cambiar dónde se guarda (solo si nadie la tiene). */
export function MoverHerramienta({ id, version, lugares }: { id: string; version: number; lugares: Lugar[] }) {
  const { estado, enviar, enviando } = useEnvio<EstadoHerramientaForm>(moverHerramienta.bind(null, id, version), {});
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.nuevoLugar} error={e.depositoId}>
          <ElegirUno name="depositoId" alta="deposito" opciones={lugares} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.motivo} opcional error={e.comentario}>
          <Entrada name="comentario" maxLength={300} autoComplete="off" />
        </Campo>
      </div>
      <div>
        <Boton type="submit" variante="secundario" icono={<MapPin className="size-5" />} cargando={enviando}>
          {textos.botones.moverHerramienta}
        </Boton>
      </div>
    </form>
  );
}

/** Entregar: elegir técnico y asignación o préstamo (con fecha). El técnico la firma en su app (ADR 159). */
export function EntregarHerramienta({
  id,
  venceSugerido,
  tecnicos,
}: {
  id: string;
  /** Valor para el campo de fecha y hora (plazo de la herramienta). */
  venceSugerido: string;
  tecnicos: Array<{ id: string; nombre: string }>;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoHerramientaForm>(entregarHerramienta.bind(null, id), {});
  const e = estado.errores ?? {};
  const opciones: TipoEntregaHerramienta[] = ['prestamo', 'asignacion'];
  const [tipo, setTipo] = useState<TipoEntregaHerramienta>('prestamo');
  const [tecnico, setTecnico] = useState('');
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.tecnico} error={e.tecnicoId}>
          <Desplegable name="tecnicoId" opciones={tecnicos} valor={tecnico ? [tecnico] : []} alCambiar={(ids) => setTecnico(ids[0] ?? '')} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.tipoEntregaHerr} ayuda={textos.ayudas.modalidadHerramienta} error={e.modalidad}>
          <Selector name="modalidad" value={tipo} onChange={(ev) => setTipo(ev.target.value as TipoEntregaHerramienta)}>
            {opciones.map((m) => (
              <option key={m} value={m}>
                {TIPO_ENTREGA_HERRAMIENTA[m]}
              </option>
            ))}
          </Selector>
        </Campo>
        {tipo === 'prestamo' ? (
          <Campo etiqueta={textos.etiquetas.devolverAntes} ayuda={textos.ayudas.devolverAntes} error={e.vence}>
            <Entrada name="vence" type="datetime-local" defaultValue={venceSugerido} />
          </Campo>
        ) : null}
        <Campo etiqueta={textos.etiquetas.motivo} opcional error={e.motivo}>
          <Entrada name="motivo" maxLength={300} autoComplete="off" />
        </Campo>
      </div>
      <p className="text-texto-2">{textos.ayudas.firmaEnLaApp}</p>
      <div>
        <Boton type="submit" icono={<PackageCheck className="size-5" />} cargando={enviando}>
          {textos.botones.entregarHerramienta}
        </Boton>
      </div>
    </form>
  );
}

/**
 * Devolución: cómo volvió (sin nada elegido: hay que mirarla y elegir – ADR 184) y nota. El técnico la firma acá si está
 * en el mostrador, o en su app (ADR 160), salvo que no la haya devuelto o nunca haya firmado que la recibió.
 */
export function DevolverHerramienta({
  id,
  asignacionId,
  confirmada,
  avisoAuditoria,
}: {
  id: string;
  asignacionId: string;
  confirmada: boolean;
  /** "Dañada", "Incompleta", "Perdida" según la última auditoría; null si estaba bien. */
  avisoAuditoria: string | null;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoHerramientaForm>(devolverHerramienta.bind(null, id, asignacionId, confirmada), {});
  const e = estado.errores ?? {};
  const [como, setComo] = useState<EstadoDevolucion | ''>('');
  const [firmaAqui, setFirmaAqui] = useState(false);
  const puedeFirmar = confirmada && como !== 'no_devuelta';
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {avisoAuditoria ? <Alerta tono="alerta">{textos.oficina.avisoAuditoria.replace('{estado}', avisoAuditoria)}</Alerta> : null}
      <fieldset className="flex flex-col gap-2" aria-describedby={e.estadoDevolucion ? `${asignacionId}-error` : undefined}>
        <legend className="mb-1 text-base font-semibold">{textos.etiquetas.comoVolvio}</legend>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {ESTADOS_DEVOLUCION.map((x) => (
            <label
              key={x}
              className={cx(
                'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2',
                como === x ? 'border-marca bg-marca-suave font-semibold' : e.estadoDevolucion ? 'border-peligro' : 'border-borde',
              )}
            >
              <input type="radio" name="estadoDevolucion" value={x} checked={como === x} onChange={() => setComo(x)} className="size-5 accent-[var(--color-marca)]" />
              {ESTADO_DEVOLUCION[x]}
            </label>
          ))}
        </div>
        <p className="text-sm text-texto-2">{textos.ayudas.comoVolvio}</p>
        {e.estadoDevolucion ? (
          <p id={`${asignacionId}-error`} role="alert" className="text-sm font-semibold text-peligro">{e.estadoDevolucion}</p>
        ) : null}
      </fieldset>
      <Campo etiqueta={textos.etiquetas.notas} opcional={como === 'ok' || como === ''} error={e.nota}>
        <Entrada name="nota" maxLength={300} autoComplete="off" />
      </Campo>
      {como === 'no_devuelta' ? null : !confirmada ? (
        <p className="text-texto-2">{textos.ayudas.devolucionSinFirma}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <Casilla etiqueta={textos.oficina.firmaDevolucionAqui} checked={firmaAqui} onChange={(ev) => setFirmaAqui(ev.target.checked)} />
          {firmaAqui && puedeFirmar ? (
            <>
              <input type="hidden" name="firmaAqui" value="1" />
              <PanelFirma name="firma" etiqueta={textos.oficina.firmaDelTecnico} textoBorrar={textos.botones.borrarFirma} error={e.firma} />
            </>
          ) : (
            <p className="text-texto-2">{textos.ayudas.firmaDevolucion}</p>
          )}
        </div>
      )}
      <div>
        <Boton type="submit" icono={<Undo2 className="size-5" />} cargando={enviando}>
          {textos.botones.registrarDevolucion}
        </Boton>
      </div>
    </form>
  );
}

/** Deshacer la última devolución (ADR 184): vuelve a quedar a cargo del técnico y se registra de nuevo. */
export function DeshacerDevolucion({ id, asignacionId }: { id: string; asignacionId: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoHerramientaForm>(deshacerDevolucion.bind(null, id, asignacionId), {});
  return (
    <form onSubmit={enviar} className="flex flex-wrap items-center gap-3">
      <Boton type="submit" variante="secundario" tamano="compacto" icono={<RotateCcw className="size-4" />} cargando={enviando}>
        {textos.oficina.deshacerDevolucion}
      </Boton>
      {estado.mensaje ? <span className="font-semibold text-peligro">{estado.mensaje}</span> : null}
    </form>
  );
}

export function ExtenderPrestamo({ id, asignacionId, venceSugerido }: { id: string; asignacionId: string; venceSugerido: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoHerramientaForm>(extenderPrestamo.bind(null, id, asignacionId), {});
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.nuevaDevolucion} error={e.vence}>
          <Entrada name="vence" type="datetime-local" defaultValue={venceSugerido} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.motivo} opcional error={e.motivo}>
          <Entrada name="motivo" maxLength={300} autoComplete="off" />
        </Campo>
      </div>
      <div>
        <Boton type="submit" variante="secundario" icono={<CalendarPlus className="size-5" />} cargando={enviando}>
          {textos.botones.extenderPrestamo}
        </Boton>
      </div>
    </form>
  );
}

/** El técnico pidió tenerla más días (ADR 193): se le dan con un toque, o se le dice que no y por qué. */
export function PedidoMasDias({ id, asignacionId, titulo, motivo }: { id: string; asignacionId: string; titulo: string; motivo: string | null }) {
  const { estado, enviar, enviando } = useEnvio<EstadoHerramientaForm>(responderMasDias.bind(null, id, asignacionId), {});
  const [no, setNo] = useState(false);
  return (
    <form onSubmit={enviar} noValidate aria-labelledby="pide-mas-dias" className="flex flex-col gap-4 rounded-lg border-2 border-alerta bg-alerta-suave p-5 shadow-sm">
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-alerta text-sobre-marca">
          <CalendarPlus className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 id="pide-mas-dias" className="text-xl font-semibold">{titulo}</h2>
          {motivo ? <p className="[overflow-wrap:anywhere]">«{motivo}»</p> : null}
        </div>
      </div>
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {no ? (
        <Campo etiqueta={textos.oficina.porQueNo} ayuda={textos.oficina.porQueNoAyuda} opcional>
          <Entrada name="comentario" maxLength={200} autoComplete="off" autoFocus />
        </Campo>
      ) : null}
      <input type="hidden" name="dar" value={no ? '0' : '1'} />
      <div className="flex flex-wrap gap-3">
        {no ? (
          <>
            <Boton key="avisar" type="submit" variante="peligro" icono={<X className="size-5" />} cargando={enviando}>{textos.oficina.avisarQueNo}</Boton>
            <Boton key="volver" type="button" variante="secundario" onClick={() => setNo(false)}>{textos.botones.cancelar}</Boton>
          </>
        ) : (
          <>
            <Boton key="dar" type="submit" icono={<Check className="size-5" />} cargando={enviando}>{textos.oficina.darMasDias}</Boton>
            <Boton key="no" type="button" variante="secundario" icono={<X className="size-5" />} onClick={() => setNo(true)}>{textos.oficina.noDarMasDias}</Boton>
          </>
        )}
      </div>
    </form>
  );
}

/** Estado de una herramienta que nadie tiene. */
export function CambiarEstado({ id, version, actual }: { id: string; version: number; actual: EstadoHerramienta }) {
  const { estado, enviar, enviando } = useEnvio<EstadoHerramientaForm>(cambiarEstadoHerramienta.bind(null, id, version), {});
  const e = estado.errores ?? {};
  const opciones = (['disponible', 'en_reparacion', 'baja', 'extraviada'] as const).filter((x) => x !== actual);
  const [elegido, setElegido] = useState<string>(opciones[0] ?? '');
  const [seguro, setSeguro] = useState(false);
  // Dar de baja no se deshace fácil: se confirma con una casilla (informe de prueba del 15/12).
  const esBaja = elegido === 'baja';
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.nuevoEstadoHerr} error={e.estado}>
          <Selector name="estado" value={elegido} onChange={(ev) => { setElegido(ev.target.value); setSeguro(false); }}>
            {opciones.map((x) => (
              <option key={x} value={x}>
                {ESTADO_HERRAMIENTA[x].texto}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.motivo} error={e.comentario}>
          <Entrada name="comentario" maxLength={300} autoComplete="off" />
        </Campo>
      </div>
      {esBaja ? (
        <Casilla etiqueta={textos.etiquetas.confirmoBaja} checked={seguro} onChange={(ev) => setSeguro(ev.target.checked)} />
      ) : null}
      <div>
        <Boton type="submit" variante={esBaja ? 'peligro' : 'secundario'} icono={<RefreshCw className="size-5" />} cargando={enviando} disabled={esBaja && !seguro}>
          {textos.botones.cambiarEstadoHerr}
        </Boton>
      </div>
    </form>
  );
}
