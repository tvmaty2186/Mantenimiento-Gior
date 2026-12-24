'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CalendarClock, Check, FileWarning, Pencil, Plus, Save, X } from 'lucide-react';
import { TIPOS_REGLA, miles, type MultaVehiculo, type ReglaVehiculo, type TipoRegla } from '@gior/shared';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Entrada, GrupoBotones, Selector, Ventana, textos, type VarianteBoton } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { cerrarEvento, crearEvento, guardarMulta, guardarRegla, guardarVehiculo, quienTenia, type EstadoVehiculos } from './acciones';

const t = textos.vehiculos;
type Persona = { id: string; nombre: string };
type VehiculoCorto = { id: string; nombre: string; activo: boolean };

/** Botón que abre una ventana con un formulario; al guardar bien se cierra y el resultado queda abajo del botón. */
function BotonConVentana({
  boton, titulo, icono, variante = 'secundario', etiqueta, accion, guardar, children,
}: {
  boton: string;
  titulo: string;
  icono: ReactNode;
  variante?: VarianteBoton;
  etiqueta?: string;
  accion: (previo: EstadoVehiculos, datos: FormData) => Promise<EstadoVehiculos>;
  guardar: string;
  children: (errores: Record<string, string>) => ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  const { estado, enviar, enviando } = useEnvio<EstadoVehiculos>(async (previo, datos) => {
    const r = await accion(previo, datos);
    if (r.ok) setAbierta(false);
    return r;
  }, {});
  const [avisar, setAvisar] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <Boton variante={variante} icono={icono} aria-label={etiqueta} onClick={() => { setAvisar(false); setAbierta(true); }}>
        {boton}
      </Boton>
      {estado.ok && !abierta ? <p role="status" className="text-sm font-semibold text-exito">{estado.mensaje}</p> : null}
      <Ventana abierta={abierta} titulo={titulo} alCerrar={() => setAbierta(false)}>
        <form onSubmit={(e) => { setAvisar(true); enviar(e); }} noValidate className="flex flex-col gap-4">
          {avisar && estado.mensaje && !estado.ok ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
          {children(avisar ? (estado.errores ?? {}) : {})}
          <GrupoBotones>
            <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>{guardar}</Boton>
          </GrupoBotones>
        </form>
      </Ventana>
    </div>
  );
}

export interface VehiculoEditable {
  id: string;
  nombre: string;
  patente: string | null;
  modelo: string | null;
  kilometros: number | null;
  activo: boolean;
  version: number;
}

export function BotonVehiculo({ vehiculo: v }: { vehiculo?: VehiculoEditable }) {
  return (
    <BotonConVentana
      boton={v ? t.editarVehiculo : textos.botones.nuevoVehiculo}
      titulo={v ? v.nombre : textos.botones.nuevoVehiculo}
      icono={v ? <Pencil className="size-5" /> : <Plus className="size-5" />}
      variante={v ? 'secundario' : 'principal'}
      accion={guardarVehiculo}
      guardar={textos.botones.guardarVehiculo}
    >
      {(errores) => (
        <>
          {v ? <><input type="hidden" name="id" value={v.id} /><input type="hidden" name="version" value={v.version} /></> : null}
          <Campo etiqueta={textos.etiquetas.nombre} error={errores.nombre} ayuda="Como le dicen: Kangoo 1">
            <Entrada name="nombre" maxLength={40} defaultValue={v?.nombre} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta={textos.etiquetas.patente} opcional error={errores.patente}>
              <Entrada name="patente" maxLength={12} autoCapitalize="characters" defaultValue={v?.patente ?? ''} />
            </Campo>
            <Campo etiqueta={t.kilometros} opcional error={errores.kilometros}>
              <Entrada name="kilometros" inputMode="numeric" maxLength={9} defaultValue={v?.kilometros != null ? miles(v.kilometros) : ''} />
            </Campo>
          </div>
          <Campo etiqueta={textos.etiquetas.modeloVehiculo} opcional error={errores.modelo}>
            <Entrada name="modelo" maxLength={60} defaultValue={v?.modelo ?? ''} />
          </Campo>
          {v ? <Casilla name="activo" etiqueta={textos.etiquetas.activo} defaultChecked={v.activo} /> : null}
        </>
      )}
    </BotonConVentana>
  );
}

export function BotonMulta({ multa, vehiculoId, vehiculos, tecnicos }: { multa?: MultaVehiculo; vehiculoId?: string; vehiculos: VehiculoCorto[]; tecnicos: Persona[] }) {
  return (
    <BotonConVentana
      boton={multa ? textos.botones.editar : t.cargarMulta}
      titulo={multa ? t.editarMulta : t.cargarMulta}
      icono={multa ? <Pencil className="size-5" /> : <FileWarning className="size-5" />}
      accion={guardarMulta}
      guardar={t.guardarMulta}
      {...(multa ? { etiqueta: `${t.editarMulta}: ${multa.motivo}` } : {})}
    >
      {(errores) => <CamposMulta multa={multa} vehiculoId={vehiculoId} vehiculos={vehiculos} tecnicos={tecnicos} errores={errores} />}
    </BotonConVentana>
  );
}

function CamposMulta({ multa: m, vehiculoId, vehiculos, tecnicos, errores }: {
  multa: MultaVehiculo | undefined;
  vehiculoId: string | undefined;
  vehiculos: VehiculoCorto[];
  tecnicos: Persona[];
  errores: Record<string, string>;
}) {
  const [vehiculo, setVehiculo] = useState(m?.vehiculoId ?? vehiculoId ?? '');
  const [fecha, setFecha] = useState(m?.fecha ?? '');
  const [hora, setHora] = useState(m?.hora?.slice(0, 5) ?? '');
  const [quien, setQuien] = useState(m?.usuarioId ?? '');
  const [tenian, setTenian] = useState<Persona[] | null>(null);
  const primera = useRef(true);
  // Con el vehículo y el día, el sistema dice quién lo tenía. En una multa ya cargada, solo si se cambian.
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      if (m) return;
    }
    if (!vehiculo || !fecha) {
      setTenian(null);
      return;
    }
    let vigente = true;
    void quienTenia(vehiculo, fecha, hora)
      .then((r) => {
        if (!vigente) return;
        const unicos = [...new Map(r.map((x) => [x.id, { id: x.id, nombre: x.nombre }])).values()];
        setTenian(unicos);
        setQuien(unicos.length === 1 ? unicos[0]!.id : '');
      })
      .catch(() => vigente && setTenian(null));
    return () => {
      vigente = false;
    };
  }, [vehiculo, fecha, hora, m]);
  const personas = [...new Map([...tecnicos, ...(m?.usuarioId ? [{ id: m.usuarioId, nombre: m.quien ?? '' }] : []), ...(tenian ?? [])].map((p) => [p.id, p])).values()]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const pista = tenian === null ? null : tenian.length === 0 ? t.noSeSabe
    : tenian.length === 1 ? t.loTeniaEseMomento.replace('{quien}', tenian[0]!.nombre) : t.loTuvieronVarios.replace('{quien}', tenian.map((p) => p.nombre).join(', '));
  return (
    <>
      {m ? <><input type="hidden" name="id" value={m.id} /><input type="hidden" name="version" value={m.version} /></> : null}
      {m ? <input type="hidden" name="vehiculoId" value={vehiculo} /> : (
        <Campo etiqueta={t.vehiculo} error={errores.vehiculoId}>
          <Selector name="vehiculoId" value={vehiculo} onChange={(e) => setVehiculo(e.target.value)}>
            <option value="">{textos.etiquetas.elegir}</option>
            {vehiculos.map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
          </Selector>
        </Campo>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta={t.dia} error={errores.fecha}>
          <Entrada type="date" name="fecha" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </Campo>
        <Campo etiqueta={t.hora} opcional error={errores.hora}>
          <Entrada type="time" name="hora" value={hora} onChange={(e) => setHora(e.target.value)} />
        </Campo>
      </div>
      <Campo etiqueta={t.quienLoLlevaba} {...(pista ? { ayuda: pista } : {})} error={errores.usuarioId}>
        <Selector name="usuarioId" value={quien} onChange={(e) => setQuien(e.target.value)}>
          <option value="">{t.sinDefinir}</option>
          {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </Selector>
      </Campo>
      <Campo etiqueta={t.motivo} error={errores.motivo}>
        <Entrada name="motivo" maxLength={120} defaultValue={m?.motivo} />
      </Campo>
      <Campo etiqueta={t.lugar} opcional error={errores.lugar}>
        <Entrada name="lugar" maxLength={120} defaultValue={m?.lugar ?? ''} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta={t.acta} opcional error={errores.acta}>
          <Entrada name="acta" maxLength={40} defaultValue={m?.acta ?? ''} />
        </Campo>
        <Campo etiqueta={t.importe} opcional error={errores.importe}>
          <Entrada name="importe" inputMode="decimal" maxLength={15} defaultValue={m?.importe != null ? String(m.importe).replace('.', ',') : ''} />
        </Campo>
        <Campo etiqueta={t.vence} opcional error={errores.venceEl}>
          <Entrada type="date" name="venceEl" defaultValue={m?.venceEl ?? ''} />
        </Campo>
        {m ? (
          <Campo etiqueta={t.fechaPago} opcional error={errores.pagadaEn}>
            <Entrada type="date" name="pagadaEn" defaultValue={m.pagadaEn ?? ''} />
          </Campo>
        ) : null}
      </div>
      {m ? <Casilla name="anulada" etiqueta={t.anulada} defaultChecked={m.anulada} /> : <p className="text-sm text-texto-2">{t.multaAyuda}</p>}
    </>
  );
}

export function FormularioEvento({ vehiculoId, loTiene }: { vehiculoId: string; loTiene: string | null }) {
  const [vuelta, setVuelta] = useState(0);
  const { estado, enviar, enviando } = useEnvio<EstadoVehiculos>(async (previo, datos) => {
    const r = await crearEvento(previo, datos);
    if (r.ok) setVuelta((n) => n + 1);
    return r;
  }, {});
  const errores = estado.errores ?? {};
  return (
    <form key={vuelta} onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {estado.mensaje ? <Alerta tono={estado.ok ? 'exito' : 'peligro'}>{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="vehiculoId" value={vehiculoId} />
      <div className="grid gap-4 md:grid-cols-2">
        <Campo etiqueta={t.queHacer} error={errores.titulo}>
          <Entrada name="titulo" maxLength={60} placeholder="Lavar la unidad" />
        </Campo>
        <Campo etiqueta={t.paraCuando} opcional error={errores.venceEl}>
          <Entrada type="date" name="venceEl" />
        </Campo>
      </div>
      <Campo etiqueta={t.detalle} opcional error={errores.detalle}>
        <AreaTexto name="detalle" maxLength={300} rows={2} />
      </Campo>
      <p className="text-sm text-texto-2">{loTiene ? t.leLlega.replace('{quien}', loTiene) : t.leLlegaLibre}</p>
      <GrupoBotones alinear="inicio">
        <Boton type="submit" icono={<CalendarClock className="size-5" />} cargando={enviando}>{t.crearYAvisar}</Boton>
      </GrupoBotones>
    </form>
  );
}

/** "Hecho" y "Cancelar evento" de un pendiente. */
export function BotonesEvento({ id, titulo }: { id: string; titulo: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoVehiculos>((_p, d) => cerrarEvento(id, d.get('como') === 'hecho'), {});
  return (
    <form onSubmit={enviar} className="flex flex-wrap items-center gap-2">
      {estado.mensaje && !estado.ok ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <Boton type="submit" name="como" value="hecho" variante="secundario" icono={<Check className="size-5" />} disabled={enviando} aria-label={`${t.hecho}: ${titulo}`}>
        {t.hecho}
      </Boton>
      <Boton type="submit" name="como" value="cancelado" variante="terciario" icono={<X className="size-5" />} disabled={enviando} aria-label={`${t.cancelarEvento}: ${titulo}`}>
        {t.cancelarEvento}
      </Boton>
    </form>
  );
}

export function BotonRegla({ regla: r, vehiculos }: { regla?: ReglaVehiculo; vehiculos: VehiculoCorto[] }) {
  return (
    <BotonConVentana
      boton={r ? textos.botones.editar : t.nuevoAutomatico}
      titulo={r ? t.editarAutomatico : t.nuevoAutomatico}
      icono={r ? <Pencil className="size-5" /> : <Plus className="size-5" />}
      variante={r ? 'secundario' : 'principal'}
      accion={guardarRegla}
      guardar={t.guardarEvento}
      {...(r ? { etiqueta: `${t.editarAutomatico}: ${r.titulo}` } : {})}
    >
      {(errores) => <CamposRegla regla={r} vehiculos={vehiculos} errores={errores} />}
    </BotonConVentana>
  );
}

function CamposRegla({ regla: r, vehiculos, errores }: { regla: ReglaVehiculo | undefined; vehiculos: VehiculoCorto[]; errores: Record<string, string> }) {
  const [tipo, setTipo] = useState<TipoRegla>(r?.tipo ?? 'cada_km');
  const meses = tipo === 'cada_meses';
  return (
    <>
      {r ? <><input type="hidden" name="id" value={r.id} /><input type="hidden" name="version" value={r.version} /></> : null}
      <Campo etiqueta={t.queHacer} error={errores.titulo}>
        <Entrada name="titulo" maxLength={60} defaultValue={r?.titulo} placeholder="Cambio de aceite" />
      </Campo>
      <Campo etiqueta={t.cuandoToca} error={errores.tipo}>
        <Selector name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoRegla)}>
          {TIPOS_REGLA.map((x) => <option key={x} value={x}>{t[x]}</option>)}
        </Selector>
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta={meses ? t.cuantosMeses : t.cuantosKm} error={errores.valor}>
          <Entrada name="valor" inputMode="numeric" maxLength={9} defaultValue={r ? miles(r.valor) : ''} />
        </Campo>
        <Campo etiqueta={meses ? t.avisarDiasAntes : t.avisarKmAntes} opcional error={errores.avisoAntes}>
          <Entrada name="avisoAntes" inputMode="numeric" maxLength={9} defaultValue={r ? miles(r.avisoAntes) : ''} />
        </Campo>
      </div>
      <Campo etiqueta={t.paraCual} error={errores.vehiculoId}>
        <Selector name="vehiculoId" defaultValue={r?.vehiculoId ?? ''}>
          <option value="">{t.todos}</option>
          {vehiculos.filter((v) => v.activo || v.id === r?.vehiculoId).map((v) => <option key={v.id} value={v.id}>{v.nombre}</option>)}
        </Selector>
      </Campo>
      {r ? <Casilla name="activo" etiqueta={textos.etiquetas.activo} defaultChecked={r.activo} /> : null}
    </>
  );
}

