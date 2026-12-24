'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { ExternalLink, Footprints, Glasses, Hammer, Hand, HardHat, Headphones, LocateFixed, ShieldCheck, Shirt, Truck, UserMinus, Users, type LucideIcon } from 'lucide-react';
import { colorCuadrilla, companerosDe, cuadrillaDe, nombresJuntos, type CuadrillasDelDia, type PersonaEnVivo } from '@gior/shared';
import { Alerta, Boton, Insignia, Ventana, cx, textos } from '@gior/ui';
import { pedirUbicacion, type EstadoSeguimiento } from '@/app/admin/seguimiento/acciones';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import Link from '@/componentes/Enlace';
import { nombreCuadrilla } from '@/componentes/cuadrillas/ChapaCuadrilla';
import { COLOR_SUELTO, DibujoTecnico, textoHace } from '@/componentes/cuadrillas/dibujos';
import { codigoOrden } from '@/componentes/estados';
import { horaDe } from '@/lib/fechas';
import { datosFicha, type DatosFichaEnVivo, type SolapaFicha } from './acciones';
import { textoEstado } from './PantallaEnVivo';

const t = textos.etiquetas;
const SOLAPAS: Record<SolapaFicha['id'], { texto: string; vacio: string }> = {
  hoy: { texto: t.solapaHoy, vacio: textos.mensajes.nadaHoy },
  herramientas: { texto: t.solapaHerramientas, vacio: textos.mensajes.noTieneACargo },
  ropa: { texto: t.solapaRopa, vacio: textos.mensajes.nadaRecibido },
  epp: { texto: t.solapaEpp, vacio: textos.mensajes.nadaRecibido },
  historial: { texto: t.solapaHistorial, vacio: textos.mensajes.nadaHistorial },
};
const POR_NOMBRE: Array<[RegExp, LucideIcon]> = [
  [/casco/i, HardHat], [/guante/i, Hand], [/antiparra|lente|anteojo|gafa/i, Glasses], [/audi|orej/i, Headphones],
  [/bot[ií]n|calzado|zapat|borceg/i, Footprints], [/chaleco|remera|pantal|campera|buzo|camisa|ropa/i, Shirt],
];
const iconoDe = (solapa: SolapaFicha['id'], nombre: string): LucideIcon | null =>
  solapa === 'herramientas' ? Hammer : solapa === 'ropa' || solapa === 'epp' ? (POR_NOMBRE.find(([r]) => r.test(nombre))?.[1] ?? (solapa === 'ropa' ? Shirt : ShieldCheck)) : null;

/** La ficha que se abre al tocar un técnico: dónde está, con quién, en qué anda y qué tiene (ADR 155). */
export function FichaEnVivo({
  persona,
  alCerrar,
  ...resto
}: {
  persona: PersonaEnVivo | null;
  dia: CuadrillasDelDia;
  gestiona: boolean;
  alCerrar: () => void;
  alCuadrilla: (p: PersonaEnVivo, lugar: { x: number; y: number }) => void;
  alVehiculo: (p: PersonaEnVivo) => void;
  alSacar: (integranteId: string) => void;
}) {
  const [datos, setDatos] = useState<{ id: string; ficha: DatosFichaEnVivo | null } | null>(null);
  const id = persona?.id ?? null;
  useEffect(() => {
    if (!id) return;
    let vigente = true;
    datosFicha(id)
      .then((ficha) => vigente && setDatos({ id, ficha }))
      .catch(() => vigente && setDatos({ id, ficha: null }));
    return () => {
      vigente = false;
    };
  }, [id]);
  const ficha = datos && datos.id === id ? datos.ficha : undefined;
  const c = persona ? cuadrillaDe(resto.dia, persona.id)?.cuadrilla : null;
  return (
    <Ventana
      abierta={persona !== null}
      titulo={persona?.nombre ?? ''}
      alCerrar={alCerrar}
      ancha
      cabecera={{
        antes: persona ? (
          <span className="block h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-[#f4eef3] pt-1">
            <DibujoTecnico id={persona.id} color={c ? colorCuadrilla(c.numero) : COLOR_SUELTO} recorte="2 0 56 68" className="h-full w-full" />
          </span>
        ) : null,
        abajo: ficha ? <p className="numeros">{[ficha.especialidades, ficha.turno].filter(Boolean).join(' · ')}</p> : null,
      }}
    >
      {persona ? <Contenido key={persona.id} persona={persona} ficha={ficha} {...resto} /> : null}
    </Ventana>
  );
}

function Contenido({
  persona: p,
  ficha,
  dia,
  gestiona,
  alCuadrilla,
  alVehiculo,
  alSacar,
}: {
  persona: PersonaEnVivo;
  ficha: DatosFichaEnVivo | null | undefined;
  dia: CuadrillasDelDia;
  gestiona: boolean;
  alCuadrilla: (p: PersonaEnVivo, lugar: { x: number; y: number }) => void;
  alVehiculo: (p: PersonaEnVivo) => void;
  alSacar: (integranteId: string) => void;
}) {
  const [elegida, setElegida] = useState<SolapaFicha['id'] | null>(null);
  const [pedido, setPedido] = useState<EstadoSeguimiento | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const suya = cuadrillaDe(dia, p.id);
  const c = suya?.cuadrilla;
  const vehiculo = c ? c.vehiculo : dia.sueltos.find((s) => s.id === p.id)?.vehiculo;
  const con = c ? nombresJuntos(companerosDe(c, p.id)) : '';
  const solapa = ficha?.solapas.find((s) => s.id === elegida) ?? ficha?.solapas[0];

  const pedir = async () => {
    setPidiendo(true);
    const f = new FormData();
    f.set('tecnicoId', p.id);
    try {
      setPedido(await pedirUbicacion({}, f));
    } finally {
      setPidiendo(false);
    }
  };

  return (
    <>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Dato titulo={textos.etiquetas.cuadrillaHoy} color={c ? colorCuadrilla(c.numero) : COLOR_SUELTO} valor={c ? nombreCuadrilla(c.numero) : textos.titulos.sinCuadrilla} detalle={con ? t.conQuien.replace('{quienes}', con) : null} />
        <Dato
          titulo={t.dondeEsta}
          color={p.estado === 'lugar' ? '#15803d' : p.estado === 'sin_senal' ? '#9ca3af' : '#d97706'}
          valor={p.estado === 'viaje' ? t.enViaje : textoEstado(p)}
          detalle={p.estado === 'sin_senal' ? null : [p.desde ? t.llegoALas.replace('{hora}', horaDe(p.desde)) : null, p.estado === 'detenido' ? null : textoHace(p.haceMin)].filter(Boolean).join(' · ')}
        />
        <Dato titulo={p.orden && !p.orden.enCurso ? t.tieneHoy : t.haciendo} color="#017e84" valor={p.orden ? codigoOrden(p.orden.numero) : '—'} detalle={p.orden?.titulo ?? null} />
        <Dato
          titulo={t.vehiculo}
          color="#a16207"
          valor={vehiculo?.nombre ?? textos.botones.sinVehiculo}
          detalle={vehiculo ? [vehiculo.conductor ? (vehiculo.pendiente ? textos.vehiculos.faltaQueReciba : t.loTiene).replace('{quien}', vehiculo.conductor) : null, vehiculo.patente].filter(Boolean).join(' · ') : null}
        />
      </dl>

      {ficha === undefined ? <p role="status" className="text-texto-2">{textos.mensajes.cargandoFicha}</p> : null}
      {ficha && solapa ? (
        <div className="flex flex-col gap-3">
          <div role="tablist" aria-label={p.nombre} className="flex flex-wrap gap-2">
            {ficha.solapas.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                id={`solapa-${s.id}`}
                aria-selected={s.id === solapa.id}
                aria-controls="panel-ficha"
                onClick={() => setElegida(s.id)}
                className={cx('min-h-11 rounded-full border px-4 font-semibold sm:min-h-10', s.id === solapa.id ? 'border-marca bg-marca text-sobre-marca' : 'border-borde bg-fondo hover:bg-marca-suave')}
              >
                {SOLAPAS[s.id].texto}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="panel-ficha" aria-labelledby={`solapa-${solapa.id}`} tabIndex={0} className="max-h-80 overflow-y-auto">
            {solapa.renglones.length === 0 ? <p className="py-2 text-texto-2">{SOLAPAS[solapa.id].vacio}</p> : null}
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {solapa.renglones.map((r) => {
                const Icono = iconoDe(solapa.id, r.titulo);
                return (
                  <li key={r.id} className="flex min-w-0 items-center gap-3 rounded-lg border border-borde p-3">
                    {Icono ? (
                      <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-marca-suave text-marca">
                        <Icono className="size-6" />
                      </span>
                    ) : null}
                    <div className="flex min-w-0 flex-col items-start gap-1 [overflow-wrap:anywhere]">
                      {r.href ? (
                        <Link href={r.href} className="numeros inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0">
                          {r.titulo}
                        </Link>
                      ) : (
                        <span className="numeros font-semibold">{r.titulo}</span>
                      )}
                      {r.detalle ? <span className="numeros text-sm text-texto-2">{r.detalle}</span> : null}
                      {r.alerta ? <Insignia tono="peligro">{r.alerta}</Insignia> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            {solapa.faltan?.length ? (
              <p className="mt-3 [overflow-wrap:anywhere]">
                <span className="font-semibold text-alerta">{t.noRecibio}:</span> {solapa.faltan.join(', ')}.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {pedido ? <Alerta tono={pedido.exito ? 'exito' : pedido.aviso ? 'alerta' : 'peligro'}>{pedido.exito ?? pedido.aviso ?? pedido.mensaje}</Alerta> : null}
      <div className="flex flex-wrap gap-2 border-t border-borde pt-4">
        {gestiona ? (
          <>
            <Boton
              icono={<Users className="size-5" />}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                alCuadrilla(p, { x: r.left, y: r.top });
              }}
            >
              {c ? textos.botones.cambiarDeCuadrilla : textos.botones.armarCuadrilla}
            </Boton>
            <Boton variante="secundario" icono={<Truck className="size-5" />} onClick={() => alVehiculo(p)}>
              {vehiculo ? textos.botones.cambiarVehiculo : textos.botones.elegirVehiculo}
            </Boton>
            {suya ? (
              <Boton variante="secundario" icono={<UserMinus className="size-5" />} onClick={() => alSacar(suya.integrante.id)}>
                {textos.botones.sacarDeCuadrilla}
              </Boton>
            ) : null}
          </>
        ) : null}
        <Boton variante="secundario" icono={<LocateFixed className="size-5" />} cargando={pidiendo} onClick={() => void pedir()}>
          {textos.botones.pedirUbicacion}
        </Boton>
        {ficha?.verFicha ? (
          <BotonEnlace href={`/admin/tecnicos/${encodeURIComponent(p.id)}`} variante="secundario" icono={<ExternalLink className="size-5" />}>
            {textos.botones.verFichaCompleta}
          </BotonEnlace>
        ) : null}
      </div>
    </>
  );
}

function Dato({ titulo, color, valor, detalle }: { titulo: string; color: string; valor: ReactNode; detalle: string | null }) {
  return (
    <div className="flex min-w-0 flex-col rounded-lg border border-l-8 border-borde px-3 py-2 [overflow-wrap:anywhere]" style={{ borderLeftColor: color }}>
      <dt className="text-sm text-texto-2">{titulo}</dt>
      <dd className="numeros font-semibold">{valor}</dd>
      {detalle ? <dd className="numeros text-sm text-texto-2">{detalle}</dd> : null}
    </div>
  );
}
