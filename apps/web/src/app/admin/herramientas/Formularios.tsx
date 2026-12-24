'use client';

import { useState, type ComponentProps } from 'react';
import { CalendarPlus, Hammer, MapPin, PackageCheck, RefreshCw, Save, Undo2 } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Desplegable, Entrada, PanelFirma, Selector, textos } from '@gior/ui';
import { ESTADOS_DEVOLUCION, type EstadoDevolucion, type EstadoHerramienta, type Herramienta, type TipoEntregaHerramienta } from '@/lib/datos/tipos';
import { ESTADO_DEVOLUCION, ESTADO_HERRAMIENTA, TIPO_ENTREGA_HERRAMIENTA } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import type { TipoCrear } from '@/componentes/crear/useCrear';
import {
  cambiarEstadoHerramienta,
  devolverHerramienta,
  entregarHerramienta,
  extenderPrestamo,
  guardarHerramienta,
  moverHerramienta,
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

/** Nombre y firma (trazo o "firmo escribiendo mi nombre"). */
export function Firma({ errores, etiquetaNombre, nombre }: { errores: Record<string, string>; etiquetaNombre: string; nombre: string }) {
  const [escrita, setEscrita] = useState(false);
  return (
    <>
      <Campo etiqueta={etiquetaNombre} error={errores.nombre}>
        <Entrada name="nombre" maxLength={120} defaultValue={nombre} autoComplete="off" />
      </Campo>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-base font-semibold">{textos.etiquetas.firma}</legend>
        <PanelFirma
          name="firma"
          etiqueta={textos.etiquetas.firma}
          textoBorrar={textos.botones.borrarFirma}
          error={escrita ? undefined : errores.firma}
          deshabilitado={escrita}
        />
        <Casilla
          name="firmaEscrita"
          value="si"
          etiqueta={textos.etiquetas.firmarConNombre}
          ayuda={textos.ayudas.firmarConNombre}
          checked={escrita}
          onChange={(ev) => setEscrita(ev.target.checked)}
        />
      </fieldset>
    </>
  );
}

/** Entregar: elegir técnico y asignación o préstamo (con fecha). El técnico la firma en su app (ADR 158). */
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
          <DesplegableConAlta alta="persona" name="tecnicoId" opciones={tecnicos} valor={tecnico ? [tecnico] : []} alCambiar={(ids) => setTecnico(ids[0] ?? '')} />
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

/** Devolución: cómo volvió, nota y firma del técnico (sin firma si no la devolvió o si nunca firmó que la recibió). */
export function DevolverHerramienta({ id, asignacionId, tecnicoNombre, confirmada }: { id: string; asignacionId: string; tecnicoNombre: string; confirmada: boolean }) {
  const { estado, enviar, enviando } = useEnvio<EstadoHerramientaForm>(devolverHerramienta.bind(null, id, asignacionId, confirmada), {});
  const e = estado.errores ?? {};
  const [como, setComo] = useState<EstadoDevolucion>('ok');
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.comoVolvio} ayuda={textos.ayudas.comoVolvio} error={e.estadoDevolucion}>
          <Selector name="estadoDevolucion" value={como} onChange={(ev) => setComo(ev.target.value as EstadoDevolucion)}>
            {ESTADOS_DEVOLUCION.map((x) => (
              <option key={x} value={x}>
                {ESTADO_DEVOLUCION[x]}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.notas} opcional={como === 'ok'} error={e.nota}>
          <Entrada name="nota" maxLength={300} autoComplete="off" />
        </Campo>
      </div>
      {como === 'no_devuelta' ? null : !confirmada ? (
        <p className="text-texto-2">{textos.ayudas.devolucionSinFirma}</p>
      ) : <Firma errores={e} etiquetaNombre={textos.etiquetas.nombreDevuelve} nombre={tecnicoNombre} />}
      <div>
        <Boton type="submit" icono={<Undo2 className="size-5" />} cargando={enviando}>
          {textos.botones.registrarDevolucion}
        </Boton>
      </div>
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
