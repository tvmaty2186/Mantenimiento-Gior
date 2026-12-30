'use client';

import { useEffect, useState, type DragEvent, type MouseEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { EllipsisVertical, GripVertical, TriangleAlert, Truck, Users } from 'lucide-react';
import { colorCuadrilla, cuadrillaDe, nombresJuntos, type CuadrillasDelDia, type EscenaEnVivo, type GrupoEnVivo, type PersonaEnVivo, type PuntoEscena } from '@gior/shared';
import { Boton, cx, filtrar, ordenar, textos, valoresDistintos, type OrdenColumna } from '@gior/ui';
import { BotonEnlace } from '@/componentes/BotonEnlace';
import Link from '@/componentes/Enlace';
import { BotonIcono } from '@/componentes/BotonIcono';
import { Mapa } from '@/componentes/Mapa';
import { nombreCuadrilla } from '@/componentes/cuadrillas/ChapaCuadrilla';
import { COLOR_SUELTO, CaraTecnico, DibujoLocal, DibujoTecnico, DibujoVehiculo, colorCartel, textoHace } from '@/componentes/cuadrillas/dibujos';
import { useCuadrillas } from '@/componentes/cuadrillas/useCuadrillas';
import { codigoOrden } from '@/componentes/estados';
import { horaDe } from '@/lib/fechas';
import { FichaEnVivo } from './FichaEnVivo';
import { FiltrosTecnicos, type ColumnaLista, type VistaLista } from './FiltrosTecnicos';

const REFRESCO_MS = 30_000;
/** Cuántos se dibujan en la puerta; del resto queda el nombre en la barra de su cuadrilla. */
const EN_LA_PUERTA = 4;
const RUTA = '/admin/tecnicos/en-vivo';
const t = textos.etiquetas;
const colorDe = (numero: number | null) => (numero === null ? COLOR_SUELTO : colorCuadrilla(numero));
const corto = (nombre: string) => nombre.split(' ')[0]!;
const PUNTO: Record<PersonaEnVivo['estado'], string> = { lugar: 'bg-[#15803d]', viaje: 'bg-[#d97706]', detenido: 'bg-[#d97706]', sin_senal: 'bg-[#9ca3af]' };

/** El orden de la lista queda guardado en este navegador; los filtros no: lo que pasa en vivo cambia todo el tiempo. */
const CLAVE_ORDEN = 'gior.en-vivo.tecnicos.orden';
/** Estados para ordenar y filtrar, de los que están trabajando a los que no se sabe. */
const ESTADOS_LISTA = [t.enUnLocal, textos.estados.enViaje, textos.estados.detenido, textos.estados.sinSenal, t.sinUbicacionHoy];
const nivelEstado = (p: PersonaEnVivo) => (p.estado === 'lugar' ? 0 : p.estado === 'viaje' ? 1 : p.estado === 'detenido' ? 2 : p.haceMin !== null ? 3 : 4);

export function textoEstado(p: PersonaEnVivo): string {
  const hace = textoHace(p.haceMin);
  if (p.estado === 'lugar') return p.lugar!.nombre;
  if (p.estado === 'viaje') return `${t.enViaje} · ${hace}`;
  if (p.estado === 'detenido') return t.detenidoHace.replace('{hace}', hace);
  return p.haceMin === null ? t.sinUbicacionHoy : t.sinSenalHace.replace('{hace}', p.haceMin < 120 ? hace : `hace ${Math.floor(p.haceMin / 60)} h`);
}

/** Cuadrillas en vivo (ADR 155): la lista de técnicos, la calle con los locales y la ficha de cada uno. */
export function PantallaEnVivo({
  dia,
  escena,
  logos,
  vista,
  fecha,
  submenu,
  veTickets,
  cargaVehiculos,
}: {
  dia: CuadrillasDelDia;
  escena: EscenaEnVivo;
  logos: Record<string, string>;
  vista: 'dibujo' | 'mapa';
  fecha: string;
  submenu: ReactNode;
  veTickets: boolean;
  cargaVehiculos: boolean;
}) {
  const router = useRouter();
  const c = useCuadrillas(dia);
  const [ficha, setFicha] = useState<string | null>(null);
  const [arrastrado, setArrastrado] = useState<string | null>(null);
  const [encima, setEncima] = useState<string | null>(null);

  const [filtrando, setFiltrando] = useState(false);
  const [vistaLista, setVistaLista] = useState<VistaLista>({ orden: [], filtros: {} });
  useEffect(() => {
    try {
      const v = localStorage.getItem(CLAVE_ORDEN);
      if (v) setVistaLista({ orden: JSON.parse(v) as OrdenColumna[], filtros: {} });
    } catch {
      // Sin preferencias guardadas: por cuadrilla y nombre.
    }
  }, []);
  const cambiarLista = (v: VistaLista) => {
    setVistaLista(v);
    try {
      localStorage.setItem(CLAVE_ORDEN, JSON.stringify(v.orden));
    } catch {
      // Sin almacenamiento: dura hasta recargar.
    }
  };

  // Se actualiza sola, salvo mientras la persona está moviendo o eligiendo algo.
  const quieta = arrastrado !== null || filtrando || c.ocupado || c.enviando;
  useEffect(() => {
    if (quieta) return;
    const refrescar = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    const reloj = window.setInterval(refrescar, REFRESCO_MS);
    document.addEventListener('visibilitychange', refrescar);
    return () => {
      window.clearInterval(reloj);
      document.removeEventListener('visibilitychange', refrescar);
    };
  }, [quieta, router]);

  const cuadrilla = (id: string | null) => dia.cuadrillas.find((x) => x.id === id) ?? null;
  const numeroDe = (id: string) => cuadrillaDe(dia, id)?.cuadrilla.numero ?? null;

  const terminarArrastre = () => {
    setArrastrado(null);
    setEncima(null);
  };
  const arrastrar = (p: { id: string; nombre: string }) =>
    c.gestiona(p.id)
      ? {
          draggable: true,
          onDragStart: (e: DragEvent) => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', p.id);
            setArrastrado(p.id);
          },
          onDragEnd: terminarArrastre,
          onContextMenu: (e: MouseEvent) => {
            e.preventDefault();
            c.abrirMenu(p.id, p.nombre, { x: e.clientX, y: e.clientY });
          },
        }
      : {};
  /** Soltar sobre un grupo: a su cuadrilla o, si es uno que anda solo, arma una con los dos. */
  const recibe = (g: GrupoEnVivo) => arrastrado !== null && !g.personas.some((p) => p.id === arrastrado) && (g.cuadrillaId ? cuadrillaDe(dia, arrastrado)?.cuadrilla.id !== g.cuadrillaId : c.gestiona(g.personas[0]!.id));
  const textoSoltar = (g: GrupoEnVivo) => (g.numero !== null ? t.moverACuadrilla.replace('{n}', String(g.numero)) : t.armarCon.replace('{nombre}', corto(g.personas[0]!.nombre)));
  const zona = (clave: string, vale: boolean, alSoltar: (id: string) => void) => ({
    onDragOver: (e: DragEvent) => {
      if (!vale) return;
      e.preventDefault();
      setEncima(clave);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEncima((x) => (x === clave ? null : x));
    },
    onDrop: (e: DragEvent) => {
      if (!vale || !arrastrado) return;
      e.preventDefault();
      const id = arrastrado;
      terminarArrastre();
      alSoltar(id);
    },
  });
  const zonaGrupo = (g: GrupoEnVivo) =>
    zona(g.clave, recibe(g), (id) => (g.cuadrillaId ? c.sumar(g.cuadrillaId, [id]) : c.armar([g.personas[0]!.id, id])));

  const menuGrupo = (g: GrupoEnVivo, claro = false) => {
    const x = cuadrilla(g.cuadrillaId);
    const uno = g.personas[0]!;
    const nombre = x ? nombreCuadrilla(x.numero) : uno.nombre;
    if (!g.personas.some((p) => c.gestiona(p.id))) return null;
    return (
      <BotonIcono
        etiqueta={`${textos.botones.accionesCuadrilla}: ${nombre}`}
        icono={<EllipsisVertical className="size-5" />}
        className={claro ? undefined : 'border-white/50 bg-transparent !text-white hover:!bg-white/20'}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const punto = { x: r.left, y: r.bottom + 4 };
          if (x) c.abrirMenuCuadrilla(x, punto);
          else c.abrirMenu(uno.id, uno.nombre, punto);
        }}
      />
    );
  };

  // Una cuadrilla con integrantes en lugares distintos se marca "(separados)" (auditoría de diseño, hallazgo 13).
  const vecesCuadrilla = new Map<number, number>();
  for (const pto of escena.puntos) for (const g of [...pto.grupos, ...pto.enCamino]) if (g.numero !== null) vecesCuadrilla.set(g.numero, (vecesCuadrilla.get(g.numero) ?? 0) + 1);
  const separada = (n: number | null) => n !== null && (vecesCuadrilla.get(n) ?? 0) > 1;
  const tituloCuadrilla = (n: number) => (separada(n) ? textos.etiquetas.cuadrillaSeparada.replace('{cuadrilla}', nombreCuadrilla(n)) : nombreCuadrilla(n));

  /** Barra del color de la cuadrilla: quiénes, qué hacen y en qué andan. */
  const barra = (g: GrupoEnVivo) => (
    <div
      key={g.clave}
      className={cx('flex min-h-12 items-center gap-2 rounded-lg py-1 pl-3 pr-1 text-white shadow', encima === g.clave && 'outline-4 outline-offset-2 outline-dashed outline-acento')}
      style={{ backgroundColor: colorDe(g.numero) }}
      {...zonaGrupo(g)}
    >
      <p className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
        {encima === g.clave ? (
          <span className="font-semibold">{textoSoltar(g)}</span>
        ) : (
          <>
            <span className="numeros flex items-center gap-1 font-semibold">
              {separada(g.numero) ? <TriangleAlert aria-hidden className="size-4 shrink-0" /> : null}
              {`${g.numero !== null ? tituloCuadrilla(g.numero) : textos.titulos.sinCuadrilla} · ${nombresJuntos(g.personas.map((p) => corto(p.nombre)))}`}
            </span>
            <span className="numeros block">
              {[g.orden ? `${codigoOrden(g.orden.numero)} · ${g.orden.titulo}` : null, g.vehiculo ? null : g.vehiculoAparte ? t.vaConOtros : textos.botones.sinVehiculo].filter(Boolean).join(' · ') || g.vehiculo?.nombre}
            </span>
          </>
        )}
      </p>
      {menuGrupo(g)}
    </div>
  );

  const enPie = (p: PersonaEnVivo, numero: number | null, gris = false) => (
    <span key={p.id} className={cx('relative flex min-w-11 flex-col items-center', c.gestiona(p.id) && 'cursor-grab')} {...arrastrar(p)}>
      <DibujoTecnico id={p.id} color={colorDe(numero)} gris={gris} className="h-24 w-auto max-w-full drop-shadow" />
      <span aria-hidden="true" title={corto(p.nombre)} className="relative -mt-3 max-w-[min(6rem,100%)] truncate rounded-full bg-fondo px-2 text-xs font-semibold leading-5 text-texto shadow">
        {corto(p.nombre)}
      </span>
      <button type="button" onClick={() => setFicha(p.id)} aria-label={t.fichaDe.replace('{nombre}', p.nombre)} className="absolute inset-0 cursor-[inherit] rounded" />
    </span>
  );
  const vehiculo = (g: GrupoEnVivo, clase: string) =>
    g.vehiculo ? (
      <span key={`v-${g.clave}`} className="flex shrink-0 flex-col items-center">
        <DibujoVehiculo color={colorDe(g.numero)} className={clase} />
        <span className="relative -mt-2 whitespace-nowrap rounded-full bg-fondo px-2 text-xs font-semibold leading-5 text-texto shadow">{g.vehiculo.nombre}</span>
      </span>
    ) : null;

  const punto = (p: PuntoEscena) => {
    const [fondo, texto] = colorCartel(p.lugar.marca, p.lugar.clase === 'sitio');
    const gente = p.grupos.flatMap((g) => g.personas.map((x) => ({ x, g })));
    const llegadas = gente.flatMap(({ x }) => (x.desde ? [x.desde] : [])).sort();
    const unico = p.grupos.length === 1 ? p.grupos[0]! : null;
    const chip = gente.length > 0
      ? { clase: 'bg-exito-suave text-exito', texto: llegadas[0] ? t.desdeCorto.replace('{hora}', horaDe(llegadas[0])) : t.aca }
      : p.enCamino.length > 0
        ? { clase: 'bg-alerta-suave text-alerta', texto: textos.estados.enCamino }
        : { clase: 'bg-superficie-2 text-texto-2', texto: textos.estados.sinNadie };
    return (
      <li
        key={p.lugar.id}
        aria-label={p.lugar.nombre}
        className={cx('flex min-w-0 flex-col rounded-xl p-2', unico && encima === unico.clave && 'bg-acento/20')}
        {...(unico ? zonaGrupo(unico) : {})}
      >
        <div className="flex min-h-11 items-center justify-between gap-2 rounded-lg bg-fondo px-3 py-1 shadow">
          <h3 className="min-w-0 font-semibold [overflow-wrap:anywhere]">{p.lugar.nombre}</h3>
          <span className={cx('numeros shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-sm font-semibold', chip.clase)}>{chip.texto}</span>
        </div>
        <div className="relative mt-2">
          <DibujoLocal cartel={p.lugar.marca ?? p.lugar.nombre} logo={p.lugar.marca ? (logos[p.lugar.marca] ?? null) : null} fondo={fondo} texto={texto} />
          {gente.length > 0 ? (
            <div className="absolute inset-x-2 bottom-1 flex items-end justify-center gap-1">
              {gente.slice(0, EN_LA_PUERTA).map(({ x, g }) => enPie(x, g.numero))}
              {gente.length > EN_LA_PUERTA ? <span className="mb-1 rounded-full bg-fondo px-2 text-sm font-semibold text-texto shadow">{t.masPersonas.replace('{n}', String(gente.length - EN_LA_PUERTA))}</span> : null}
              {gente.length <= 3 ? p.grupos.map((g) => vehiculo(g, gente.length > 2 || p.grupos.filter((y) => y.vehiculo).length > 1 ? 'h-11 w-auto' : 'h-16 w-auto')) : null}
            </div>
          ) : null}
        </div>
        <div className="mt-1 flex flex-col gap-1">
          {p.grupos.map(barra)}
          {p.enCamino.map((g) => (
            <p key={g.clave} className="numeros rounded-lg border-l-8 bg-fondo px-3 py-2 text-sm text-texto shadow [overflow-wrap:anywhere]" style={{ borderLeftColor: colorDe(g.numero) }}>
              <span className="font-semibold">{g.numero !== null ? tituloCuadrilla(g.numero) : g.personas[0]!.nombre}</span>
              {g.orden ? ` · ${codigoOrden(g.orden.numero)} · ${g.orden.titulo}` : null}
            </p>
          ))}
          {gente.length > 0 && p.grupos.some((g) => g.vehiculo) && gente.length > 3 ? (
            <p className="flex items-center gap-2 rounded-lg bg-fondo px-3 py-2 text-sm text-texto shadow">
              <Truck aria-hidden="true" className="size-5 shrink-0 text-texto-2" />
              {nombresJuntos(p.grupos.flatMap((g) => (g.vehiculo ? [g.vehiculo.nombre] : [])))}
            </p>
          ) : null}
          {p.pedidos > 0 ? (
            <p className="rounded-lg bg-fondo px-3 py-2 text-sm font-semibold text-alerta shadow">
              {p.pedidos === 1 ? textos.mensajes.pedidoSinAsignar : textos.mensajes.pedidosSinAsignar.replace('{n}', String(p.pedidos))}
            </p>
          ) : null}
        </div>
      </li>
    );
  };

  const enLaCalle = (g: GrupoEnVivo) => {
    const hace = Math.min(...g.personas.map((p) => p.haceMin ?? 0));
    const destino = g.orden ? escena.puntos.find((p) => p.lugar.id === g.orden!.localId)?.lugar.nombre : null;
    return (
      <li key={g.clave} aria-label={g.numero !== null ? nombreCuadrilla(g.numero) : g.personas[0]!.nombre} className="flex min-w-0 max-w-full items-center gap-2">
        {g.vehiculo ? (
          <DibujoVehiculo color={colorDe(g.numero)} className="hidden h-16 w-auto shrink-0 sm:block" />
        ) : (
          <span className="hidden shrink-0 sm:flex">
            {g.personas.slice(0, 2).map((p) => (
              <DibujoTecnico key={p.id} id={p.id} color={colorDe(g.numero)} className="h-20 w-auto" />
            ))}
          </span>
        )}
        <div
          className={cx('flex min-w-0 items-center gap-2 rounded-lg border-l-8 bg-fondo py-2 pl-2 pr-1 text-texto shadow', encima === g.clave && 'outline-4 outline-offset-2 outline-dashed outline-acento')}
          style={{ borderLeftColor: colorDe(g.numero) }}
          {...zonaGrupo(g)}
        >
          {g.personas.map((p) => (
            <button key={p.id} type="button" className="shrink-0 rounded-full" aria-label={t.fichaDe.replace('{nombre}', p.nombre)} onClick={() => setFicha(p.id)} {...arrastrar(p)}>
              <CaraTecnico id={p.id} color={colorDe(g.numero)} />
            </button>
          ))}
          <p className="min-w-0 text-sm [overflow-wrap:anywhere]">
            <span className="numeros block font-semibold">
              {encima === g.clave ? textoSoltar(g) : [g.numero !== null ? nombreCuadrilla(g.numero) : null, nombresJuntos(g.personas.map((p) => corto(p.nombre)))].filter(Boolean).join(' · ')}
            </span>
            <span className="numeros block text-texto-2">
              {[
                g.vehiculo?.nombre ?? (g.vehiculoAparte ? t.vaConOtros : textos.botones.sinVehiculo),
                destino ? (g.personas.length > 1 ? t.vanA : t.vaA).replace('{lugar}', destino) : null,
                g.personas.every((p) => p.estado === 'detenido') ? t.detenidoHace.replace('{hace}', textoHace(hace)) : textoHace(hace),
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </p>
          {menuGrupo(g, true)}
        </div>
      </li>
    );
  };

  const porDefecto = [...escena.personas].sort((a, b) => (numeroDe(a.id) ?? 999) - (numeroDe(b.id) ?? 999) || a.nombre.localeCompare(b.nombre, 'es'));
  const columna = (c: Omit<ColumnaLista<PersonaEnVivo>, 'valores'>, valores?: string[]): ColumnaLista<PersonaEnVivo> => ({ ...c, valores: valores ?? valoresDistintos(porDefecto, c) });
  const columnas = [
    columna({ id: 'nombre', titulo: textos.etiquetas.nombre, valor: (p) => p.nombre }),
    columna({ id: 'estado', titulo: textos.etiquetas.estado, tipo: 'numero', valor: nivelEstado, texto: (p) => ESTADOS_LISTA[nivelEstado(p)]! }, ESTADOS_LISTA),
    columna({
      id: 'cuadrilla',
      titulo: t.cuadrilla,
      tipo: 'numero',
      valor: (p) => numeroDe(p.id),
      texto: (p) => {
        const n = numeroDe(p.id);
        return n === null ? textos.titulos.sinCuadrilla : nombreCuadrilla(n);
      },
    }),
  ];
  const enLista = ordenar(filtrar(porDefecto, columnas, vistaLista.filtros), columnas, vistaLista.orden);

  const conGente = escena.puntos.filter((p) => p.grupos.length > 0);
  const esperan = escena.puntos.filter((p) => p.grupos.length === 0);
  const grilla = 'grid gap-x-3 gap-y-4 p-3 sm:grid-cols-[repeat(auto-fill,minmax(19rem,1fr))]';
  const cuenta = escena.cuenta;
  const abierta = escena.personas.find((p) => p.id === ficha) ?? null;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold sm:text-2xl">{textos.titulos.enVivo}</h1>
          <p className="numeros text-texto-2">{`${fecha} · ${t.seActualizaSolo}`}</p>
        </div>
        <ul className="flex flex-wrap gap-2">
          {[
            { id: 'lugar', color: PUNTO.lugar, texto: t.enLocalesN.replace('{n}', String(cuenta.lugar)) },
            { id: 'viaje', color: PUNTO.viaje, texto: t.enViajeN.replace('{n}', String(cuenta.viaje)) },
            { id: 'sin', color: PUNTO.sin_senal, texto: t.sinSenalN.replace('{n}', String(cuenta.sinSenal)) },
            ...(cuenta.vehiculos > 0 ? [{ id: 'veh', color: null, texto: t.vehiculosEnUso.replace('{n}', String(cuenta.vehiculosEnUso)).replace('{total}', String(cuenta.vehiculos)) }] : []),
          ].map((x) => (
            <li key={x.id} className="numeros inline-flex min-h-9 items-center gap-2 rounded-full border border-borde bg-fondo px-3 text-sm font-semibold">
              {x.color ? <span aria-hidden="true" className={cx('size-2.5 rounded-full', x.color)} /> : <Truck aria-hidden="true" className="size-4 text-texto-2" />}
              {x.texto}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {submenu}
        <div className="flex flex-wrap gap-2">
          {cargaVehiculos ? (
            <BotonEnlace href="/admin/vehiculos" variante="secundario" icono={<Truck className="size-5" />}>
              {textos.titulos.vehiculos}
            </BotonEnlace>
          ) : null}
          <Boton variante="secundario" icono={<Users className="size-5" />} onClick={() => c.elegir({ modo: 'armar', elegidos: [] })}>
            {textos.botones.armarCuadrilla}
          </Boton>
          <nav aria-label={`${textos.botones.dibujo} / ${textos.botones.mapa}`} className="flex rounded border border-borde bg-fondo">
            {(['dibujo', 'mapa'] as const).map((v) => (
              <Link
                key={v}
                href={v === 'mapa' ? `${RUTA}?ver=mapa` : RUTA}
                aria-current={vista === v ? 'page' : undefined}
                className={cx('inline-flex min-h-11 items-center px-4 font-semibold sm:min-h-10', vista === v ? 'bg-marca text-sobre-marca' : 'text-texto hover:bg-marca-suave')}
              >
                {textos.botones[v]}
              </Link>
            ))}
          </nav>
        </div>
      </div>
      {c.piezas}

      <div className={cx('flex flex-col gap-4 lg:flex-row lg:items-start', c.enviando && 'opacity-70')} aria-busy={c.enviando || undefined}>
        <div className="min-w-0 flex-1 lg:order-2">
          {vista === 'mapa' ? (
            <div className="hoja p-4">
              <Mapa
                etiqueta={textos.titulos.enVivo}
                zonas={escena.puntos.map(({ lugar, pedidos }) => ({ id: lugar.id, nombre: lugar.nombre, lat: lugar.lat, lng: lugar.lng, radioM: lugar.radioM, clases: [lugar.clase === 'sitio' ? 'otro' : 'local'], asistencia: pedidos }))}
                marcadores={escena.personas.flatMap((p) => {
                  if (!p.posicion) return [];
                  const n = numeroDe(p.id);
                  return [{ id: p.id, nombre: n === null ? p.nombre : `${p.nombre} · ${nombreCuadrilla(n)}`, lat: p.posicion.lat, lng: p.posicion.lng, atenuado: p.estado === 'sin_senal', color: colorDe(n) }];
                })}
                alto="h-[26rem] lg:h-[40rem]"
              />
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-borde bg-escena">
              {conGente.length > 0 ? <ul className={grilla}>{conGente.map(punto)}</ul> : <p className="m-3 rounded-lg bg-fondo p-4 text-texto-2">{textos.mensajes.nadieEnLocales}</p>}
              <section aria-label={textos.titulos.enLaCalle} className="border-y-8 border-vereda bg-[#59606c] p-3">
                {escena.calle.length > 0 ? (
                  <ul className="flex flex-wrap items-center gap-x-8 gap-y-3">{escena.calle.map(enLaCalle)}</ul>
                ) : (
                  <p className="flex min-h-14 items-center text-white">{textos.mensajes.nadieEnLaCalle}</p>
                )}
                <div aria-hidden="true" className="mt-3 h-1" style={{ background: 'repeating-linear-gradient(90deg,#fde68a 0 34px,transparent 34px 58px)' }} />
              </section>
              {esperan.length > 0 ? <ul className={grilla}>{esperan.map(punto)}</ul> : null}
              {escena.otrosConPedidos > 0 ? (
                <p className="mx-5 mb-4 rounded-lg bg-fondo px-3 py-2 text-texto shadow">
                  {textos.mensajes.otrosConPedidos.replace('{n}', String(escena.otrosConPedidos))}{' '}
                  {veTickets ? (
                    <Link href="/admin/tickets?estado=pendientes" className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4 sm:min-h-0">
                      {textos.titulos.tickets}
                    </Link>
                  ) : null}
                </p>
              ) : null}
            </div>
          )}
          {escena.sinSenal.length > 0 ? (
            <section aria-labelledby="sin-senal" className="hoja mt-4 flex flex-col gap-3 p-4">
              <h2 id="sin-senal" className="text-lg font-semibold">{textos.titulos.cuadrillasSinSenal}</h2>
              <div className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(19rem,1fr))]">{escena.sinSenal.map(barra)}</div>
            </section>
          ) : null}
        </div>

        <section
          aria-labelledby="lista-tecnicos"
          className={cx('hoja flex shrink-0 flex-col p-3 lg:order-1 lg:w-80', encima === 'lista' && 'bg-marca-suave')}
          {...zona('lista', arrastrado !== null && cuadrillaDe(dia, arrastrado) !== null, (id) => {
            const x = cuadrillaDe(dia, id);
            if (x) c.sacar(x.integrante.id);
          })}
        >
          <h2 id="lista-tecnicos" className="px-1 text-lg font-semibold">{textos.titulos.tecnicos}</h2>
          <p className="px-1 pb-2 text-sm text-texto-2">{encima === 'lista' ? textos.mensajes.soltarParaSacar : textos.ayudas.enVivoTecnicos}</p>
          {escena.personas.length === 0 ? <p className="p-1 text-texto-2">{textos.mensajes.sinTecnicosEnVivo}</p> : (
            <FiltrosTecnicos columnas={columnas} vista={vistaLista} alCambiar={cambiarLista} alAbrir={setFiltrando} visibles={enLista.length} total={escena.personas.length} />
          )}
          {escena.personas.length > 0 && enLista.length === 0 ? <p className="px-1 py-3 text-texto-2">{textos.mensajes.sinResultados}</p> : null}
          <ul className="flex flex-col divide-y divide-borde">
            {enLista.map((p) => {
                const n = numeroDe(p.id);
                return (
                  <li key={p.id} className={cx('flex min-h-16 items-center gap-1 py-1', c.gestiona(p.id) && 'cursor-grab')} {...arrastrar(p)}>
                    <GripVertical aria-hidden="true" className="hidden size-4 shrink-0 text-texto-2 lg:block" />
                    <span className="relative flex min-w-0 flex-1 items-center gap-3 rounded p-1 hover:bg-superficie">
                      <CaraTecnico id={p.id} color={n === null ? '#9ca3af' : colorCuadrilla(n)} gris={p.estado === 'sin_senal'} />
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        <span className="block font-semibold">{p.nombre}</span>
                        <span className="numeros flex items-center gap-1.5 text-sm text-texto-2">
                          <span aria-hidden="true" className={cx('size-2.5 shrink-0 rounded-full', PUNTO[p.estado])} />
                          <span className="min-w-0">{textoEstado(p)}</span>
                        </span>
                      </span>
                      <button type="button" onClick={() => setFicha(p.id)} aria-label={t.fichaDe.replace('{nombre}', p.nombre)} className="absolute inset-0 cursor-[inherit] rounded" />
                    </span>
                    {c.gestiona(p.id) ? (
                      <BotonIcono
                        etiqueta={`${textos.botones.accionesCuadrilla}: ${p.nombre}`}
                        icono={<EllipsisVertical className="size-5" />}
                        className="border-transparent"
                        onClick={(e) => {
                          const r = e.currentTarget.getBoundingClientRect();
                          c.abrirMenu(p.id, p.nombre, { x: r.left, y: r.bottom + 4 });
                        }}
                      />
                    ) : null}
                  </li>
                );
              })}
          </ul>
        </section>
      </div>

      <FichaEnVivo
        persona={abierta}
        dia={dia}
        gestiona={abierta !== null && c.gestiona(abierta.id)}
        alCerrar={() => setFicha(null)}
        alCuadrilla={(p, lugar) => {
          setFicha(null);
          c.abrirMenu(p.id, p.nombre, lugar);
        }}
        alVehiculo={(p) => {
          setFicha(null);
          c.vehiculoDe(p.id);
        }}
        alSacar={(integranteId) => {
          setFicha(null);
          c.sacar(integranteId);
        }}
      />
    </>
  );
}
