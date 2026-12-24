'use client';

import { useMemo, useState, useTransition, type ReactNode } from 'react';
import { UserMinus, Users } from 'lucide-react';
import { colorCuadrilla, cuadrillaDe, nombresJuntos, vigentes, type CuadrillasDelDia } from '@gior/shared';
import { Alerta, Boton, Entrada, Ventana, textos } from '@gior/ui';
import { armarCuadrilla, sacarDeCuadrilla, sumarACuadrilla, terminarCuadrilla, type EstadoCuadrillas } from '@/app/admin/tecnicos/cuadrillas/acciones';
import { MenuFlotante, type ItemMenuFlotante, type PuntoMenu } from './MenuFlotante';
import { nombreCuadrilla } from './ChapaCuadrilla';

type Elegir = { modo: 'armar'; elegidos: string[] } | { modo: 'sumar'; cuadrillaId: string; numero: number };

/**
 * Lo que se puede hacer con las cuadrillas de un día (ADR 154): el mismo menú y las mismas ventanas en la tabla de
 * Técnicos y en la pantalla Cuadrillas. `piezas` va una vez en la pantalla (aviso del resultado, menú y ventana).
 */
export function useCuadrillas(dia: CuadrillasDelDia, alTerminar?: () => void) {
  const [estado, setEstado] = useState<EstadoCuadrillas>({});
  const [enviando, iniciar] = useTransition();
  const [menu, setMenu] = useState<{ punto: PuntoMenu; id: string; nombre: string } | null>(null);
  const [ventana, setVentana] = useState<Elegir | null>(null);

  const correr = (accion: () => Promise<EstadoCuadrillas>) =>
    iniciar(async () => {
      const r = await accion();
      setEstado(r);
      if (r.ok) {
        setVentana(null);
        alTerminar?.();
      }
    });
  const armar = (ids: string[]) => correr(() => armarCuadrilla(ids, dia.fecha));
  const sumar = (cuadrillaId: string, ids: string[]) => correr(() => sumarACuadrilla(cuadrillaId, ids));
  const sacar = (integranteId: string) => correr(() => sacarDeCuadrilla(integranteId));
  const terminar = (cuadrillaId: string) => correr(() => terminarCuadrilla(cuadrillaId));
  const elegir = (v: Elegir) => {
    setEstado({});
    setVentana(v);
  };

  // Todos los técnicos que se pueden mover, con la cuadrilla en la que están.
  const tecnicos = useMemo(() => {
    const mapa = new Map(dia.sueltos.map((s) => [s.id, { id: s.id, nombre: s.nombre, numero: null as number | null, cuadrillaId: null as string | null }]));
    for (const c of dia.cuadrillas) {
      if (c.terminadaEn) continue;
      for (const i of vigentes(c)) if (i.gestionable) mapa.set(i.usuarioId, { id: i.usuarioId, nombre: i.nombre, numero: c.numero, cuadrillaId: c.id });
    }
    return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [dia]);

  const itemsDe = (id: string): ItemMenuFlotante[] => {
    const actual = cuadrillaDe(dia, id);
    const otras = dia.cuadrillas.filter((c) => !c.terminadaEn && c.id !== actual?.cuadrilla.id && vigentes(c).length > 0);
    return [
      {
        id: 'armar',
        texto: actual ? textos.botones.armarOtraCuadrilla : textos.botones.armarCuadrilla,
        icono: <Users className="size-5" />,
        alElegir: () => elegir({ modo: 'armar', elegidos: [id] }),
      },
      ...otras.map((c, i) => ({
        id: c.id,
        ...(i === 0 ? { grupo: actual ? textos.etiquetas.moverA : textos.etiquetas.sumarA } : {}),
        texto: `${nombreCuadrilla(c.numero)}: ${nombresJuntos(vigentes(c).map((x) => x.nombre))}`,
        icono: <span className="size-4 rounded-full" style={{ backgroundColor: colorCuadrilla(c.numero) }} />,
        alElegir: () => sumar(c.id, [id]),
      })),
      ...(actual
        ? [{ id: 'sacar', texto: textos.botones.sacarDeCuadrilla, icono: <UserMinus className="size-5" />, peligro: true, alElegir: () => sacar(actual.integrante.id) }]
        : []),
    ];
  };

  const abrirMenu = (id: string, nombre: string, punto: PuntoMenu) => {
    if (tecnicos.some((t) => t.id === id)) setMenu({ id, nombre, punto });
  };

  const piezas: ReactNode = (
    <>
      {estado.mensaje && !ventana ? <Alerta tono={estado.ok ? 'exito' : 'peligro'}>{estado.mensaje}</Alerta> : null}
      {menu ? <MenuFlotante titulo={menu.nombre} punto={menu.punto} items={itemsDe(menu.id)} alCerrar={() => setMenu(null)} /> : null}
      <Ventana
        abierta={ventana !== null}
        titulo={ventana?.modo === 'sumar' ? `${textos.etiquetas.sumarA} ${nombreCuadrilla(ventana.numero)}` : textos.titulos.armarCuadrilla}
        alCerrar={() => setVentana(null)}
      >
        {ventana ? (
          <ElegirTecnicos
            tecnicos={ventana.modo === 'sumar' ? tecnicos.filter((t) => t.cuadrillaId !== ventana.cuadrillaId) : tecnicos}
            iniciales={ventana.modo === 'armar' ? ventana.elegidos : []}
            minimo={ventana.modo === 'armar' ? 2 : 1}
            boton={ventana.modo === 'armar' ? textos.botones.armarCuadrilla : textos.botones.sumar}
            enviando={enviando}
            error={estado.ok ? undefined : estado.mensaje}
            alListo={(ids) => (ventana.modo === 'armar' ? armar(ids) : sumar(ventana.cuadrillaId, ids))}
          />
        ) : null}
      </Ventana>
    </>
  );

  return { piezas, enviando, abrirMenu, elegir, armar, sumar, sacar, terminar, gestiona: (id: string) => tecnicos.some((t) => t.id === id) };
}

/** Lista con tildes: cada técnico y, si ya está en una, en qué cuadrilla. */
function ElegirTecnicos({
  tecnicos,
  iniciales,
  minimo,
  boton,
  enviando,
  error,
  alListo,
}: {
  tecnicos: Array<{ id: string; nombre: string; numero: number | null }>;
  iniciales: string[];
  minimo: number;
  boton: string;
  enviando: boolean;
  error: string | undefined;
  alListo: (ids: string[]) => void;
}) {
  const [elegidos, setElegidos] = useState(iniciales);
  const [buscado, setBuscado] = useState('');
  const visibles = tecnicos.filter((t) => t.nombre.toLowerCase().includes(buscado.trim().toLowerCase()));
  return (
    <div className="flex flex-col gap-4">
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      <p className="text-sm text-texto-2">{textos.ayudas.armarCuadrilla}</p>
      {tecnicos.length > 8 ? (
        <Entrada type="search" aria-label={textos.etiquetas.buscarCompanero} placeholder={textos.etiquetas.buscarCompanero} value={buscado} onChange={(e) => setBuscado(e.target.value)} />
      ) : null}
      <fieldset className="flex max-h-80 flex-col overflow-y-auto rounded border border-borde">
        <legend className="sr-only">{textos.etiquetas.quienesVan}</legend>
        {visibles.map((t) => (
          <label key={t.id} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-borde px-3 py-2 last:border-b-0 hover:bg-superficie">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-marca"
              checked={elegidos.includes(t.id)}
              onChange={(e) => setElegidos((x) => (e.target.checked ? [...x, t.id] : x.filter((y) => y !== t.id)))}
            />
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold [overflow-wrap:anywhere]">{t.nombre}</span>
              {t.numero !== null ? <span className="text-sm text-texto-2">{textos.etiquetas.estaEnCuadrilla.replace('{n}', String(t.numero))}</span> : null}
            </span>
          </label>
        ))}
        {visibles.length === 0 ? <p className="p-3 text-texto-2">{textos.mensajes.sinResultados}</p> : null}
      </fieldset>
      {minimo > 1 && elegidos.length < minimo ? <p className="text-sm text-texto-2">{textos.mensajes.elegiDosTecnicos}</p> : null}
      <div className="flex justify-end">
        <Boton cargando={enviando} disabled={elegidos.length < minimo} onClick={() => alListo(elegidos)}>
          {boton}
        </Boton>
      </div>
    </div>
  );
}
