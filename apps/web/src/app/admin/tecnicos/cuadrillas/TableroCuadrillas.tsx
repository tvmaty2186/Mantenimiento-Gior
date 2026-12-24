'use client';

import { useState, type DragEvent, type MouseEvent } from 'react';
import { EllipsisVertical, GripVertical, Plus, Truck, Users } from 'lucide-react';
import { colorCuadrilla, vigentes, type Cuadrilla, type CuadrillasDelDia, type IntegranteCuadrilla } from '@gior/shared';
import { Boton, Insignia, cx, textos } from '@gior/ui';
import { BotonIcono } from '@/componentes/BotonIcono';
import { ChapaCuadrilla, nombreCuadrilla } from '@/componentes/cuadrillas/ChapaCuadrilla';
import { useCuadrillas } from '@/componentes/cuadrillas/useCuadrillas';
import { horaDe } from '@/lib/fechas';

type Arrastrado = { usuarioId: string; integranteId: string | null; cuadrillaId: string | null };

/** Las cuadrillas de un día (ADR 154): una tarjeta por cuadrilla y abajo los que están sueltos. Se arrastran o con el menú. */
export function TableroCuadrillas({ dia, editable }: { dia: CuadrillasDelDia; editable: boolean }) {
  const c = useCuadrillas(dia);
  const [arrastrado, setArrastrado] = useState<Arrastrado | null>(null);
  const [encima, setEncima] = useState<string | null>(null);
  const activas = editable ? dia.cuadrillas.filter((x) => !x.terminadaEn) : dia.cuadrillas;
  const terminadas = editable ? dia.cuadrillas.filter((x) => x.terminadaEn) : [];

  const soltar = (destino: string | null) => {
    const a = arrastrado;
    setArrastrado(null);
    setEncima(null);
    if (!a || a.cuadrillaId === destino) return;
    if (destino) c.sumar(destino, [a.usuarioId]);
    else if (a.integranteId) c.sacar(a.integranteId);
  };
  /** Zona donde se suelta un técnico: "sueltos" o una cuadrilla. */
  const zona = (destino: string | null) => {
    const clave = destino ?? 'sueltos';
    return {
      onDragOver: (e: DragEvent) => {
        if (!arrastrado || arrastrado.cuadrillaId === destino) return;
        e.preventDefault();
        setEncima(clave);
      },
      onDragLeave: (e: DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEncima((x) => (x === clave ? null : x));
      },
      onDrop: (e: DragEvent) => {
        e.preventDefault();
        soltar(destino);
      },
    };
  };
  const arrastrar = (a: Arrastrado) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', a.usuarioId);
      setArrastrado(a);
    },
    onDragEnd: () => {
      setArrastrado(null);
      setEncima(null);
    },
  });
  const menuDe = (id: string, nombre: string) => ({
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      c.abrirMenu(id, nombre, { x: e.clientX, y: e.clientY });
    },
  });
  const tresPuntos = (id: string, nombre: string) => (
    <BotonIcono
      etiqueta={`${textos.botones.accionesCuadrilla}: ${nombre}`}
      icono={<EllipsisVertical className="size-5" />}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        c.abrirMenu(id, nombre, { x: r.left, y: r.bottom + 4 });
      }}
    />
  );

  return (
    <div className={cx('flex flex-col gap-6', c.enviando && 'opacity-70')} aria-busy={c.enviando || undefined}>
      {c.piezas}
      {editable ? (
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <Boton icono={<Users className="size-5" />} onClick={() => c.elegir({ modo: 'armar', elegidos: [] })}>
            {textos.botones.armarCuadrilla}
          </Boton>
          <p className="hidden text-sm text-texto-2 lg:block">{textos.ayudas.cuadrillasArrastrar}</p>
        </div>
      ) : null}

      {activas.length === 0 ? (
        <p className="hoja p-5 text-texto-2">{textos.mensajes.sinCuadrillasDia}</p>
      ) : (
        <ul className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {activas.map((x) => {
            const gente = editable ? vigentes(x) : x.integrantes;
            const recibe = arrastrado !== null && arrastrado.cuadrillaId !== x.id;
            return (
              <li
                key={x.id}
                aria-label={nombreCuadrilla(x.numero)}
                className={cx('hoja flex flex-col gap-3 border-t-8 p-4', encima === x.id && 'bg-marca-suave')}
                style={{ borderTopColor: colorCuadrilla(x.numero) }}
                {...(editable ? zona(x.id) : {})}
              >
                <Cabeza c={x} />
                <ul className="flex flex-col divide-y divide-borde">
                  {gente.map((i) => {
                    const mueve = editable && i.gestionable;
                    return (
                      <li
                        key={i.id}
                        className={cx('flex min-h-14 items-center gap-2 py-2', mueve && 'cursor-grab')}
                        {...(mueve ? { ...arrastrar({ usuarioId: i.usuarioId, integranteId: i.id, cuadrillaId: x.id }), ...menuDe(i.usuarioId, i.nombre) } : {})}
                      >
                        {mueve ? <GripVertical aria-hidden="true" className="hidden size-5 shrink-0 text-texto-2 lg:block" /> : null}
                        <Integrante i={i} pasado={!editable} />
                        {mueve ? tresPuntos(i.usuarioId, i.nombre) : null}
                      </li>
                    );
                  })}
                </ul>
                {recibe ? <p className="rounded border-2 border-dashed border-borde p-3 text-center text-sm text-texto-2">{textos.mensajes.soltarAca}</p> : null}
                {editable ? (
                  <div className="flex flex-wrap gap-2">
                    {c.conVehiculos ? (
                      <Boton variante="secundario" icono={<Truck className="size-5" />} onClick={() => c.vehiculoDeCuadrilla(x)}>
                        {x.vehiculo ? textos.botones.cambiarVehiculo : textos.botones.elegirVehiculo}
                      </Boton>
                    ) : null}
                    <Boton variante="secundario" icono={<Plus className="size-5" />} onClick={() => c.elegir({ modo: 'sumar', cuadrillaId: x.id, numero: x.numero })}>
                      {textos.botones.sumarAAlguien}
                    </Boton>
                    {gente.every((i) => i.gestionable) ? (
                      <Boton variante="terciario" onClick={() => c.terminar(x.id)}>
                        {textos.botones.terminarCuadrilla}
                      </Boton>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {editable ? (
        <section aria-labelledby="sin-cuadrilla" className={cx('hoja flex flex-col gap-3 p-5', encima === 'sueltos' && 'bg-marca-suave')} {...zona(null)}>
          <h2 id="sin-cuadrilla" className="text-xl font-semibold">
            {textos.titulos.sinCuadrilla} <span className="numeros text-texto-2">({dia.sueltos.length})</span>
          </h2>
          {arrastrado?.cuadrillaId ? <p className="rounded border-2 border-dashed border-borde p-3 text-center text-sm text-texto-2">{textos.mensajes.soltarParaSacar}</p> : null}
          {dia.sueltos.length === 0 ? (
            <p className="text-texto-2">{textos.mensajes.todosEnCuadrilla}</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {dia.sueltos.map((s) => (
                <li
                  key={s.id}
                  className="flex min-h-14 cursor-grab items-center gap-2 rounded border border-borde bg-fondo px-3 py-2"
                  {...arrastrar({ usuarioId: s.id, integranteId: null, cuadrillaId: null })}
                  {...menuDe(s.id, s.nombre)}
                >
                  <GripVertical aria-hidden="true" className="hidden size-5 shrink-0 text-texto-2 lg:block" />
                  <span className="flex min-w-0 flex-1 flex-col [overflow-wrap:anywhere]">
                    <span className="font-semibold">{s.nombre}</span>
                    {s.vehiculo ? <span className="text-sm text-texto-2">{s.vehiculo.nombre}{s.vehiculo.pendiente ? ` · ${textos.vehiculos.faltaQueReciba.replace('{quien}', s.nombre)}` : ''}</span> : null}
                  </span>
                  {tresPuntos(s.id, s.nombre)}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {terminadas.length > 0 ? (
        <section aria-labelledby="terminadas" className="hoja flex flex-col gap-3 p-5">
          <h2 id="terminadas" className="text-xl font-semibold">{textos.titulos.cuadrillasTerminadas}</h2>
          <ul className="flex flex-col divide-y divide-borde">
            {terminadas.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <ChapaCuadrilla numero={x.numero} />
                <span className="numeros min-w-0 [overflow-wrap:anywhere]">
                  {x.integrantes.map((i) => `${i.nombre}${horario(i)}`).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function horario(i: IntegranteCuadrilla): string {
  if (!i.desde) return '';
  if (!i.hasta) return ` ${textos.etiquetas.desdeHora.replace('{hora}', horaDe(i.desde))}`;
  return ` ${textos.etiquetas.desdeHasta.replace('{desde}', horaDe(i.desde)).replace('{hasta}', horaDe(i.hasta))}`;
}

function Cabeza({ c }: { c: Cuadrilla }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <ChapaCuadrilla numero={c.numero} />
      <p className="numeros text-sm text-texto-2 [overflow-wrap:anywhere]">
        {textos.etiquetas.armadaPor.replace('{quien}', c.armadaPor).replace('{hora}', horaDe(c.creadoEn))}
      </p>
      {c.vehiculo ? (
        <p className="flex items-center gap-2 [overflow-wrap:anywhere]">
          <Truck aria-hidden="true" className="size-5 shrink-0 text-texto-2" />
          <span>
            <span className="font-semibold">{c.vehiculo.nombre}</span>
            {c.vehiculo.conductor ? ` · ${(c.vehiculo.pendiente ? textos.vehiculos.faltaQueReciba : textos.etiquetas.loTiene).replace('{quien}', c.vehiculo.conductor)}` : null}
          </span>
        </p>
      ) : null}
    </div>
  );
}

function Integrante({ i, pasado }: { i: IntegranteCuadrilla; pasado: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
      <span className="font-semibold [overflow-wrap:anywhere]">{i.nombre}</span>
      {pasado ? (
        <span className="numeros text-sm text-texto-2 first-letter:uppercase">{horario(i).trim() || textos.estados.cuadrillaFalta}</span>
      ) : i.estado === 'confirmado' ? (
        <span className="flex flex-wrap items-center gap-2">
          <Insignia tono="exito">{textos.estados.cuadrillaConfirmada}</Insignia>
          {i.desde ? <span className="numeros text-sm text-texto-2">{textos.etiquetas.desdeHora.replace('{hora}', horaDe(i.desde))}</span> : null}
        </span>
      ) : (
        <Insignia tono="alerta">{textos.estados.cuadrillaFalta}</Insignia>
      )}
    </div>
  );
}
