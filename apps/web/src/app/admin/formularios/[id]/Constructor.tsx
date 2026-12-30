'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type FocusEvent, type ReactNode } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CirclePlus,
  CloudAlert,
  CloudCheck,
  Copy,
  Eye,
  GripHorizontal,
  LoaderCircle,
  Monitor,
  Pencil,
  RotateCcw,
  Rows2,
  Send,
  Smartphone,
  Trash2,
  Undo2,
} from 'lucide-react';
import {
  INFO_TIPO_CAMPO,
  LIMITES_FORMULARIO,
  abrirBorrador,
  cambiarTipoCampo,
  completarBorrador,
  duplicarCampo,
  nuevoCampo,
  nuevoId,
  todosLosCampos,
  validarDefinicion,
  validarRespuesta,
  type Campo as CampoFormulario,
  type DefinicionFormulario,
  type ProblemaDefinicion,
  type Seccion,
  type TipoCampo,
  type Valores,
} from '@gior/shared';
import { Alerta, Boton, Campo, Desplegable, GrupoBotones, Insignia, Selector, cx, textos } from '@gior/ui';
import { USOS_FORMULARIO, type Formulario, type UsoFormulario } from '@/lib/datos/tipos';
import { ESTADO_FORMULARIO, TEXTO_USO } from '@/componentes/estados';
import { BotonIcono } from '@/componentes/BotonIcono';
import { BotonVolver } from '@/componentes/BotonVolver';
import type { ItemMenuFlotante } from '@/componentes/cuadrillas/MenuFlotante';
import { BotonMenu } from '@/componentes/formularios/BotonMenu';
import { EditorCampo, TextoQueCrece } from '@/componentes/formularios/EditorCampo';
import { MuestraPregunta } from '@/componentes/formularios/MuestraPregunta';
import { useArrastre } from '@/componentes/formularios/useArrastre';
import { VistaFormulario } from '@/componentes/formularios/VistaFormulario';
import { archivarFormulario, duplicarFormulario, guardarFormulario, publicarFormulario } from '../acciones';

type Aviso = { tono: 'exito' | 'peligro' | 'info'; texto: string } | null;
export type ParteFormulario = 'configuracion' | 'preguntas' | 'uso';

interface Contenido {
  datos: { nombre: string; descripcion: string; areaId: string; uso: UsoFormulario; tiposEquipo: string[] };
  def: DefinicionFormulario;
}

/** Se guarda solo cuando se deja de escribir este rato. */
const ESPERA_GUARDADO = 1500;
const MAX_DESHACER = 50;
/** Tarjeta elegida cuando es la del nombre y la descripción. */
const TITULO = 'titulo';

const pocosDatos = (d: Contenido['datos']) => ({
  nombre: d.nombre.trim() ? undefined : textos.editor.faltaNombre,
  tiposEquipo: d.uso === 'equipo' && d.tiposEquipo.length === 0 ? textos.editor.faltaTipoEquipo : undefined,
});

/**
 * Editor de formularios (ADR 175): una columna de tarjetas sobre un fondo suave. Solo la tarjeta elegida muestra controles;
 * las demás se ven como las va a ver quien completa. Los cambios se guardan solos en el borrador; Publicar es aparte.
 */
export function Constructor({
  formulario,
  areas,
  tiposEquipo = [],
  puedeEditar,
  puedePublicar,
  parteInicial,
  avisos,
  dondeSeUsa,
  versiones,
  eliminar: zonaEliminar,
}: {
  formulario: Formulario;
  areas: Array<{ id: string; nombre: string }>;
  /** Tipos de equipo cargados en la empresa (para "Para qué se usa"). */
  tiposEquipo?: string[];
  puedeEditar: boolean;
  puedePublicar: boolean;
  parteInicial: ParteFormulario;
  avisos: ReactNode;
  dondeSeUsa: ReactNode;
  versiones: ReactNode;
  eliminar: ReactNode;
}) {
  const [contenido, setContenido] = useState<Contenido>(() => ({
    datos: {
      nombre: formulario.nombre,
      descripcion: formulario.descripcion ?? '',
      areaId: formulario.areaId ?? '',
      uso: formulario.uso ?? 'general',
      tiposEquipo: formulario.tiposEquipo ?? [],
    },
    def: abrirBorrador(formulario.borrador),
  }));
  const { datos, def } = contenido;
  const [parte, setParte] = useState(parteInicial);
  const [modo, setModo] = useState<'editar' | 'vista'>(puedeEditar ? 'editar' : 'vista');
  /** Tarjeta elegida: el id de una pregunta o de una sección, o el título. */
  const [elegida, setElegida] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [intento, setIntento] = useState(false);
  const [problemasServidor, setProblemasServidor] = useState<ProblemaDefinicion[]>([]);
  const [pendiente, iniciar] = useTransition();
  const [accion, setAccion] = useState<string | null>(null);

  const tiposDisponibles = useMemo(
    () => [...new Set([...tiposEquipo, ...datos.tiposEquipo])].sort((x, y) => x.localeCompare(y, 'es')),
    [tiposEquipo, datos.tiposEquipo],
  );

  // ------------------------------------------------------------------ deshacer
  const [historia, setHistoria] = useState<Contenido[]>([]);
  const ultimoCambio = useRef(0);
  /** Lo escrito de corrido se deshace junto; un cambio suelto (agregar, borrar, mover), solo. */
  const cambiar = (f: (c: Contenido) => Contenido, suelto = false) => {
    const ahora = Date.now();
    if (suelto || ahora - ultimoCambio.current > 1000) setHistoria((h) => [...h.slice(1 - MAX_DESHACER), contenido]);
    ultimoCambio.current = suelto ? 0 : ahora;
    setAviso(null);
    setProblemasServidor([]);
    setContenido(f);
  };
  const deshacer = () => {
    const previo = historia.at(-1);
    if (!previo) return;
    ultimoCambio.current = 0;
    setHistoria((h) => h.slice(0, -1));
    setContenido(previo);
  };

  // ------------------------------------------------------------------ se guarda solo
  const clave = useMemo(() => JSON.stringify(contenido), [contenido]);
  const [guardado, setGuardado] = useState(clave);
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const sucio = clave !== guardado;
  const actual = useRef({ contenido, clave });
  const guardadoRef = useRef(clave);
  /** Últimos datos generales completos: si se borra el nombre, se guarda lo demás con el anterior. */
  const datosCompletos = useRef(datos);
  const version = useRef(formulario.version);
  const enCurso = useRef<Promise<boolean> | null>(null);
  useEffect(() => {
    actual.current = { contenido, clave };
    const falta = pocosDatos(contenido.datos);
    datosCompletos.current = {
      ...contenido.datos,
      ...(falta.nombre ? { nombre: datosCompletos.current.nombre } : {}),
      ...(falta.tiposEquipo ? { uso: datosCompletos.current.uso, tiposEquipo: datosCompletos.current.tiposEquipo } : {}),
    };
  }, [contenido, clave]);
  // Publicar o archivar también suman una versión del registro.
  useEffect(() => {
    version.current = Math.max(version.current, formulario.version);
  }, [formulario.version]);

  const guardarYa = useCallback(async (): Promise<boolean> => {
    while (enCurso.current) await enCurso.current;
    const foto = actual.current;
    if (foto.clave === guardadoRef.current) return true;
    const listo = validarDefinicion(completarBorrador(foto.contenido.def));
    if (!listo.ok) return false;
    const envio = (async () => {
      setGuardando(true);
      try {
        const r = await guardarFormulario({ id: formulario.id, version: version.current, datos: datosCompletos.current, definicion: listo.definicion });
        if (!r.ok) {
          setFallo(r.mensaje);
          return false;
        }
        version.current = Math.max(version.current, r.version ?? version.current + 1);
        guardadoRef.current = foto.clave;
        setGuardado(foto.clave);
        setFallo(null);
        return true;
      } catch {
        setFallo(textos.editor.noSeGuardo);
        return false;
      } finally {
        setGuardando(false);
      }
    })();
    enCurso.current = envio;
    const ok = await envio;
    enCurso.current = null;
    return ok;
  }, [formulario.id]);

  useEffect(() => {
    if (!sucio || !puedeEditar) return;
    const espera = window.setTimeout(() => void guardarYa(), ESPERA_GUARDADO);
    return () => window.clearTimeout(espera);
  }, [clave, sucio, puedeEditar, guardarYa]);

  // Al ir a otra pantalla o dejar la app en segundo plano, se guarda en el momento.
  useEffect(() => {
    if (!puedeEditar) return;
    const alOcultar = () => {
      if (document.visibilityState === 'hidden') void guardarYa();
    };
    document.addEventListener('visibilitychange', alOcultar);
    return () => {
      document.removeEventListener('visibilitychange', alOcultar);
      void guardarYa();
    };
  }, [guardarYa, puedeEditar]);
  useEffect(() => {
    if (!sucio) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [sucio]);

  // ------------------------------------------------------------------ qué falta
  // Lo que impide guardar se marca enseguida; lo que falta escribir, recién al querer publicar.
  const impiden = useMemo(() => {
    const v = validarDefinicion(completarBorrador(def));
    return v.ok ? [] : v.problemas;
  }, [def]);
  const faltan = useMemo(() => {
    const v = validarDefinicion(def);
    return v.ok ? [] : v.problemas;
  }, [def]);
  const problemas = intento && faltan.length > 0 ? faltan : impiden.length > 0 ? impiden : problemasServidor;
  const problemasDe = (ref: string) => problemas.filter((p) => p.ref === ref);
  const conocidos = new Set([...def.secciones.map((s) => s.id), ...todosLosCampos(def).map((c) => c.id)]);
  const sueltos = problemas.filter((p) => !p.ref || !conocidos.has(p.ref));
  const faltaDato = pocosDatos(datos);

  // ------------------------------------------------------------------ cambios en la definición
  const cambiarDatos = (d: Partial<Contenido['datos']>) => cambiar((c) => ({ ...c, datos: { ...c.datos, ...d } }));
  const cambiarSecciones = (f: (s: Seccion[]) => Seccion[], suelto = false) =>
    cambiar((c) => ({ ...c, def: { ...c.def, secciones: f(c.def.secciones) } }), suelto);
  const cambiarCampo = (n: CampoFormulario) =>
    cambiarSecciones((ss) => ss.map((s) => ({ ...s, campos: s.campos.map((x) => (x.id === n.id ? n : x)) })));

  /** Opciones de cada pregunta, por si pasa por un tipo sin opciones y vuelve. */
  const recordadas = useRef(new Map<string, Array<{ id: string; texto: string }>>());
  const cambiarTipo = (c: CampoFormulario, tipo: TipoCampo) => {
    const opciones = 'opciones' in c.config ? c.config.opciones : 'items' in c.config ? c.config.items : null;
    if (opciones) recordadas.current.set(c.id, opciones);
    cambiar((x) => ({ ...x, def: cambiarTipoCampo(x.def, c.id, tipo, recordadas.current.get(c.id)) }), true);
  };

  // Después de agregar algo, el cursor va ahí.
  const lienzo = useRef<HTMLDivElement>(null);
  const [enfocar, setEnfocar] = useState<string | null>(null);
  useEffect(() => {
    if (!enfocar) return;
    const el = lienzo.current?.querySelector<HTMLElement>(enfocar);
    el?.focus({ preventScroll: true });
    el?.closest('[data-tarjeta]')?.scrollIntoView({ block: 'center' });
    setEnfocar(null);
  }, [enfocar]);

  const elegir = (id: string) => {
    if (elegida === id) return;
    setElegida(id);
    window.requestAnimationFrame(() => {
      const texto = lienzo.current?.querySelector<HTMLElement>(`[data-texto-pregunta="${id}"]`);
      // Con el dedo no se abre el teclado solo: taparía la mitad de la tarjeta.
      if (window.matchMedia('(pointer: fine)').matches) texto?.focus({ preventScroll: true });
      // Al cerrarse la de arriba, esta puede quedar tapada por la barra.
      texto?.closest('[data-tarjeta]')?.scrollIntoView({ block: 'nearest' });
    });
  };

  /** Va debajo de la pregunta elegida; si no hay ninguna, al final de la sección elegida o de la última. */
  const agregarPregunta = (enSeccion?: string) => {
    const previa = todosLosCampos(def).find((c) => c.id === elegida);
    const nueva = nuevoCampo(previa?.tipo ?? 'opcion_unica');
    const donde =
      enSeccion ??
      def.secciones.find((s) => s.id === elegida || s.campos.some((c) => c.id === elegida))?.id ??
      (elegida === TITULO ? def.secciones[0]!.id : def.secciones.at(-1)!.id);
    cambiarSecciones(
      (ss) =>
        ss.map((s) => {
          if (s.id !== donde) return s;
          const i = s.campos.findIndex((c) => c.id === elegida);
          return i < 0 ? { ...s, campos: [...s.campos, nueva] } : { ...s, campos: [...s.campos.slice(0, i + 1), nueva, ...s.campos.slice(i + 1)] };
        }),
      true,
    );
    setElegida(nueva.id);
    setEnfocar(`[data-texto-pregunta="${nueva.id}"]`);
  };

  const agregarSeccion = () => {
    const nueva: Seccion = { id: nuevoId('s'), titulo: '', campos: [] };
    const i = def.secciones.findIndex((s) => s.id === elegida || s.campos.some((c) => c.id === elegida));
    const lugar = i < 0 ? def.secciones.length : i + 1;
    cambiarSecciones((ss) => [...ss.slice(0, lugar), nueva, ...ss.slice(lugar)], true);
    setElegida(nueva.id);
    setEnfocar(`[data-texto-seccion="${nueva.id}"]`);
  };

  const duplicar = (c: CampoFormulario) => {
    const copia = duplicarCampo(c);
    cambiarSecciones(
      (ss) =>
        ss.map((s) => {
          const i = s.campos.findIndex((x) => x.id === c.id);
          return i < 0 ? s : { ...s, campos: [...s.campos.slice(0, i + 1), copia, ...s.campos.slice(i + 1)] };
        }),
      true,
    );
    setElegida(copia.id);
    setEnfocar(`[data-texto-pregunta="${copia.id}"]`);
  };

  // Al eliminar preguntas, también se quitan las condiciones que dependían de ellas.
  const sinCondiciones = (ss: Seccion[], quitados: Set<string>) =>
    ss.map((s) => ({
      ...s,
      campos: s.campos.map((x) => {
        if (!x.condicion || !quitados.has(x.condicion.campo)) return x;
        const { condicion: _c, ...resto } = x;
        return resto as CampoFormulario;
      }),
    }));

  const eliminar = (id: string) => {
    const lista = todosLosCampos(def);
    const i = lista.findIndex((c) => c.id === id);
    cambiarSecciones((ss) => sinCondiciones(ss.map((s) => ({ ...s, campos: s.campos.filter((x) => x.id !== id) })), new Set([id])), true);
    setElegida((lista[i + 1] ?? lista[i - 1])?.id ?? null);
  };

  const eliminarSeccion = (id: string) => {
    const quitados = new Set(def.secciones.find((s) => s.id === id)?.campos.map((c) => c.id));
    cambiarSecciones((ss) => sinCondiciones(ss.filter((s) => s.id !== id), quitados), true);
    setElegida(null);
  };

  // Sube o baja una pregunta; en el borde de una sección pasa a la sección vecina.
  const moverCampo = (id: string, d: -1 | 1) =>
    cambiarSecciones((ss) => {
      const copia = ss.map((s) => ({ ...s, campos: [...s.campos] }));
      const si = copia.findIndex((s) => s.campos.some((c) => c.id === id));
      const campos = copia[si]!.campos;
      const ci = campos.findIndex((c) => c.id === id);
      const vecina = copia[si + d];
      if (ci + d >= 0 && ci + d < campos.length) {
        const [c] = campos.splice(ci, 1);
        campos.splice(ci + d, 0, c!);
      } else if (vecina) {
        const [c] = campos.splice(ci, 1);
        if (d === -1) vecina.campos.push(c!);
        else vecina.campos.unshift(c!);
      }
      return copia;
    }, true);

  const moverSeccion = (i: number, d: -1 | 1) =>
    cambiarSecciones((ss) => {
      const copia = [...ss];
      const [s] = copia.splice(i, 1);
      copia.splice(i + d, 0, s!);
      return copia;
    }, true);

  // Soltar sobre el título de una sección la pone primera en esa sección.
  const { arrastrado, destino, empezar } = useArrastre('data-soltar', (id, d) => {
    const c = todosLosCampos(def).find((x) => x.id === id);
    if (!c) return;
    cambiarSecciones(
      (ss) =>
        ss
          .map((s) => ({ ...s, campos: s.campos.filter((x) => x.id !== id) }))
          .map((s, si, todas) => {
            if (s.id === d.id) {
              // Antes del título de una sección: al final de la anterior.
              if (d.antes && si > 0) return s;
              return { ...s, campos: [c, ...s.campos] };
            }
            if (d.antes && todas[si + 1]?.id === d.id) return { ...s, campos: [...s.campos, c] };
            const i = s.campos.findIndex((x) => x.id === d.id);
            if (i < 0) return s;
            const lugar = i + (d.antes ? 0 : 1);
            return { ...s, campos: [...s.campos.slice(0, lugar), c, ...s.campos.slice(lugar)] };
          }),
      true,
    );
  });

  // ------------------------------------------------------------------ acciones con el servidor
  const ejecutar = (nombre: string, f: () => Promise<void>) => {
    setAccion(nombre);
    setAviso(null);
    iniciar(async () => {
      await f();
      setAccion(null);
    });
  };

  const verParte = (p: ParteFormulario) => {
    setParte(p);
    if (puedeEditar) setModo('editar');
    window.history.replaceState(null, '', `?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(window.location.search)), ver: p })}`);
  };

  const publicar = () => {
    setIntento(true);
    if (faltaDato.tiposEquipo) return verParte('configuracion');
    if (faltan.length > 0 || faltaDato.nombre) {
      verParte('preguntas');
      setElegida(faltaDato.nombre ? TITULO : (faltan.find((p) => p.ref)?.ref ?? null));
      setAviso({ tono: 'peligro', texto: textos.editor.revisarParaPublicar });
      return;
    }
    ejecutar('publicar', async () => {
      if (!(await guardarYa())) return;
      const r = await publicarFormulario(formulario.id, version.current);
      if (r.ok) {
        setIntento(false);
        setAviso({ tono: 'exito', texto: `${textos.mensajes.formularioPublicado} ${r.numero}.` });
      } else {
        if (r.problemas) setProblemasServidor(r.problemas);
        setAviso({ tono: 'peligro', texto: r.mensaje });
      }
    });
  };

  const archivar = (archivarlo: boolean) =>
    ejecutar('archivar', async () => {
      if (puedeEditar && !(await guardarYa())) return;
      const r = await archivarFormulario(formulario.id, version.current, archivarlo);
      setAviso(
        r.ok
          ? { tono: 'exito', texto: archivarlo ? textos.mensajes.formularioArchivado : textos.mensajes.formularioReactivado }
          : { tono: 'peligro', texto: r.mensaje },
      );
    });

  const duplicarTodo = () =>
    ejecutar('duplicar', async () => {
      if (!(await guardarYa())) return;
      const r = await duplicarFormulario(formulario.id);
      if (r && !r.ok) setAviso({ tono: 'peligro', texto: r.mensaje });
    });

  // ------------------------------------------------------------------ pantalla
  const estado = ESTADO_FORMULARIO[formulario.estado];
  const campos = todosLosCampos(def);
  const archivado = formulario.estado === 'archivado';
  const hayQuePublicar = campos.length > 0 && (formulario.estado !== 'publicado' || formulario.cambiosSinPublicar || sucio);
  const menu: ItemMenuFlotante[] = [
    ...(puedeEditar ? [{ id: 'duplicar', texto: textos.botones.duplicar, icono: <Copy />, alElegir: duplicarTodo }] : []),
    ...(puedePublicar
      ? [
          {
            id: 'archivar',
            texto: archivado ? textos.botones.reactivar : textos.botones.archivar,
            icono: archivado ? <RotateCcw /> : <Archive />,
            alElegir: () => archivar(!archivado),
          },
        ]
      : []),
  ];

  // La barra del editor queda fija justo debajo de la del sistema (que en el celular no es fija).
  const [tope, setTope] = useState(0);
  useEffect(() => {
    const barra = document.querySelector<HTMLElement>('[data-barra-fija]');
    if (!barra) return;
    const medir = () => setTope(getComputedStyle(barra).position === 'sticky' ? barra.offsetHeight : 0);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(barra);
    window.addEventListener('resize', medir);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, []);

  const PARTES: Array<{ id: ParteFormulario; texto: string }> = [
    { id: 'configuracion', texto: textos.editor.configuracion },
    { id: 'preguntas', texto: textos.editor.preguntas },
    { id: 'uso', texto: textos.titulos.dondeSeUsa },
  ];
  const editando = parte === 'preguntas' && modo === 'editar';
  const BARRA_AGREGAR = [
    { texto: textos.editor.pregunta, etiqueta: textos.botones.agregarPregunta, Icono: CirclePlus, alTocar: () => agregarPregunta(), destacado: true, tope: campos.length >= LIMITES_FORMULARIO.campos },
    { texto: textos.editor.seccion, etiqueta: textos.botones.agregarSeccion, Icono: Rows2, alTocar: agregarSeccion, destacado: false, tope: def.secciones.length >= LIMITES_FORMULARIO.secciones },
  ];

  return (
    <div className="-mx-4 -my-6 flex flex-col bg-marca-suave sm:-mx-6 lg:-mx-8" style={{ '--tope-tarjeta': `${tope + 112}px` } as CSSProperties}>
      <div className="z-30 sticky border-b border-borde bg-fondo shadow-sm" style={{ top: tope }}>
        <div className="flex flex-wrap items-center gap-x-0.5 gap-y-1 px-2 pt-2 sm:gap-x-3 sm:px-4 lg:px-6">
          <BotonVolver soloFlecha />
          <h1 className="sr-only min-w-0 truncate text-lg font-semibold sm:not-sr-only sm:max-w-[45%]" title={datos.nombre}>
            {datos.nombre || formulario.nombre}
          </h1>
          <span className="flex flex-wrap items-center gap-2 max-sm:hidden">
            <Insignia tono={estado.tono}>{estado.texto}</Insignia>
            {formulario.versionPublicada ? (
              <span className="whitespace-nowrap text-sm text-texto-2">
                {textos.etiquetas.version} {formulario.versionPublicada}
              </span>
            ) : null}
            {formulario.estado === 'publicado' && (formulario.cambiosSinPublicar || sucio) ? <Insignia tono="alerta">{textos.estados.conCambios}</Insignia> : null}
          </span>
          {puedeEditar ? (
            <EstadoGuardado
              estado={guardando ? 'guardando' : fallo || impiden.length > 0 ? 'fallo' : faltaDato.nombre || faltaDato.tiposEquipo ? 'falta' : sucio ? 'sucio' : 'guardado'}
            />
          ) : null}
          <div className="ml-auto flex items-center sm:gap-1">
            {puedeEditar ? (
              <>
                <BotonIcono etiqueta={textos.botones.deshacer} icono={<Undo2 />} className="border-transparent bg-transparent" disabled={historia.length === 0 || pendiente} onClick={deshacer} />
                <BotonIcono
                  etiqueta={textos.botones.vistaPrevia}
                  icono={<Eye />}
                  aria-pressed={parte === 'preguntas' && modo === 'vista'}
                  className="border-transparent bg-transparent aria-pressed:bg-marca-suave aria-pressed:text-marca"
                  onClick={() => {
                    const ver = !(parte === 'preguntas' && modo === 'vista');
                    verParte('preguntas');
                    setModo(ver ? 'vista' : 'editar');
                  }}
                />
              </>
            ) : null}
            {puedePublicar && !archivado ? (
              <Boton
                onClick={publicar}
                disabled={!hayQuePublicar || pendiente}
                cargando={accion === 'publicar'}
                // Apagado, dice por qué (ADR 184).
                title={!hayQuePublicar ? (campos.length === 0 ? textos.oficina.publicarSinPreguntas : textos.oficina.publicarSinCambios) : textos.ayudas.publicar}
                className="sm:mx-1"
              >
                {textos.botones.publicar}
              </Boton>
            ) : null}
            <BotonMenu etiqueta={textos.editor.opcionesFormulario} titulo={datos.nombre || formulario.nombre} items={menu} />
          </div>
        </div>
        <div role="tablist" aria-label={textos.editor.partes} className="flex flex-wrap justify-center gap-x-1 px-2 sm:gap-x-4">
          {PARTES.map((p, i) => (
            <button
              key={p.id}
              id={`parte-${p.id}`}
              type="button"
              role="tab"
              aria-selected={parte === p.id}
              aria-controls="contenido-parte"
              tabIndex={parte === p.id ? 0 : -1}
              onClick={() => verParte(p.id)}
              onKeyDown={(e) => {
                const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                if (!d) return;
                const otra = PARTES[(i + d + PARTES.length) % PARTES.length]!;
                verParte(otra.id);
                document.getElementById(`parte-${otra.id}`)?.focus();
              }}
              className={cx(
                'h-11 whitespace-nowrap border-b-[3px] px-2 font-semibold sm:px-3',
                parte === p.id ? 'border-marca text-marca' : 'border-transparent text-texto-2 hover:text-texto',
              )}
            >
              {p.texto}
            </button>
          ))}
        </div>
      </div>

      <div
        id="contenido-parte"
        role="tabpanel"
        aria-labelledby={`parte-${parte}`}
        ref={lienzo}
        className={cx('min-h-[calc(100dvh-18rem)] px-3 py-6 sm:px-6 lg:grid lg:grid-cols-[5.75rem_minmax(0,48rem)_5.75rem] lg:justify-center lg:gap-4')}
      >
        <div className="mx-auto flex w-full min-w-0 max-w-[48rem] flex-col gap-3 lg:col-start-2">
          {avisos}
          {archivado ? <Alerta tono="alerta">{textos.mensajes.archivadoAviso}</Alerta> : null}
          {aviso ? <Alerta tono={aviso.tono}>{aviso.texto}</Alerta> : null}
          {fallo ? (
            <Alerta tono="peligro">
              <div className="flex flex-wrap items-center gap-3">
                <span className="min-w-0">{fallo}</span>
                <Boton variante="secundario" tamano="compacto" onClick={() => void guardarYa()} cargando={guardando}>
                  {textos.editor.reintentar}
                </Boton>
              </div>
            </Alerta>
          ) : impiden.length > 0 ? (
            <Alerta tono="peligro">{textos.editor.revisarParaGuardar}</Alerta>
          ) : null}
          {sueltos.length > 0 ? (
            <Alerta tono="peligro">
              <ul className="list-disc pl-5">
                {sueltos.map((p, i) => (
                  <li key={i}>{p.mensaje}</li>
                ))}
              </ul>
            </Alerta>
          ) : null}

          {parte === 'uso' ? dondeSeUsa : null}

          {parte === 'configuracion' ? (
            <>
              {puedeEditar ? (
                <section aria-label={textos.editor.configuracion} className="flex flex-col gap-5 rounded-lg border border-borde bg-fondo p-5 sm:p-6">
                  <Campo etiqueta={textos.etiquetas.area} opcional>
                    <Selector value={datos.areaId} onChange={(e) => cambiarDatos({ areaId: e.target.value })}>
                      <option value="">—</option>
                      {areas.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.nombre}
                        </option>
                      ))}
                    </Selector>
                  </Campo>
                  <Campo etiqueta={textos.etiquetas.usoFormulario} ayuda={textos.ayudas.usoFormulario}>
                    <Selector value={datos.uso} onChange={(e) => cambiarDatos({ uso: e.target.value as UsoFormulario })}>
                      {USOS_FORMULARIO.map((u) => (
                        <option key={u} value={u}>
                          {TEXTO_USO[u]}
                        </option>
                      ))}
                    </Selector>
                  </Campo>
                  {datos.uso === 'equipo' ? (
                    tiposDisponibles.length === 0 ? (
                      <p className="text-texto-2">{textos.mensajes.sinTiposEquipo}</p>
                    ) : (
                      // Desplegable con buscador: con 80 tipos, las casillas ocupaban media pantalla.
                      <Campo etiqueta={textos.etiquetas.tiposEquipo} error={faltaDato.tiposEquipo}>
                        <Desplegable
                          name="tiposEquipo"
                          multiple
                          opciones={tiposDisponibles.map((t) => ({ id: t, nombre: t }))}
                          valor={datos.tiposEquipo}
                          alCambiar={(v) => cambiarDatos({ tiposEquipo: v })}
                        />
                      </Campo>
                    )
                  ) : null}
                  {campos.length === 0 ? (
                    <div>
                      <Boton icono={<ArrowRight className="size-5" />} onClick={() => verParte('preguntas')}>
                        {textos.editor.irAPreguntas}
                      </Boton>
                    </div>
                  ) : null}
                </section>
              ) : null}
              {versiones}
              {zonaEliminar}
            </>
          ) : null}

          {parte === 'preguntas' && modo === 'vista' ? (
            <>
              {puedeEditar ? (
                <div>
                  <Boton variante="secundario" icono={<Pencil className="size-5" />} onClick={() => setModo('editar')}>
                    {textos.editor.seguirEditando}
                  </Boton>
                </div>
              ) : null}
              <VistaPrevia definicion={def} />
            </>
          ) : null}

          {editando ? (
            <div data-lista-arrastre="" className="flex min-w-0 flex-col gap-3">
              <Tarjeta elegida={elegida === TITULO} className="gap-1! border-t-8 border-t-marca py-4!" onFocus={() => setElegida(TITULO)}>
                <TextoQueCrece
                  aria-label={textos.editor.nombre}
                  aria-invalid={faltaDato.nombre ? true : undefined}
                  placeholder={textos.editor.nombre}
                  value={datos.nombre}
                  maxLength={120}
                  alCambiar={(v) => cambiarDatos({ nombre: v })}
                  className="border-0 border-b border-transparent bg-transparent py-2 text-2xl font-semibold hover:border-borde focus:border-marca sm:text-3xl"
                />
                {faltaDato.nombre ? <p className="text-sm font-semibold text-peligro">{faltaDato.nombre}</p> : null}
                <TextoQueCrece
                  aria-label={textos.editor.descripcion}
                  placeholder={textos.editor.sinDescripcion}
                  value={datos.descripcion}
                  maxLength={500}
                  alCambiar={(v) => cambiarDatos({ descripcion: v })}
                  className="min-h-11 border-0 border-b border-transparent bg-transparent py-2 text-base text-texto-2 hover:border-borde focus:border-marca"
                />
              </Tarjeta>

              {def.secciones.map((s, si) => {
                const n = si + 1;
                const nombre = s.titulo || `${textos.editor.seccion} ${n}`;
                const suyosSeccion = problemasDe(s.id);
                return (
                  <section key={s.id} aria-label={nombre} className="mt-3 flex min-w-0 flex-col gap-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="self-start rounded-t-lg bg-marca px-4 py-1.5 text-sm font-semibold text-sobre-marca">
                        {textos.editor.seccionDe.replace('{n}', String(n)).replace('{total}', String(def.secciones.length))}
                      </span>
                      <Tarjeta
                        soltar={s.id}
                        linea={destino?.id === s.id ? (destino.antes ? 'arriba' : 'abajo') : null}
                        elegida={elegida === s.id}
                        conProblema={suyosSeccion.length > 0}
                        className="rounded-tl-none border-t-4 border-t-marca py-2!"
                        // Solo al escribir: si se eligiera al tocar los tres puntos, la pregunta abierta se cierra, la página se corre y el menú también se cierra.
                        onFocus={(e) => e.target instanceof HTMLTextAreaElement && setElegida(s.id)}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <TextoQueCrece
                            aria-label={textos.editor.tituloSeccion.replace('{n}', String(n))}
                            placeholder={textos.editor.tituloSeccion.replace('{n}', String(n))}
                            data-texto-seccion={s.id}
                            value={s.titulo}
                            maxLength={LIMITES_FORMULARIO.tituloSeccion}
                            alCambiar={(v) => cambiarSecciones((ss) => ss.map((x) => (x.id === s.id ? { ...x, titulo: v } : x)))}
                            className="min-h-11 flex-1 border-0 border-b border-transparent bg-transparent py-2 text-xl font-semibold hover:border-borde focus:border-marca"
                          />
                          <BotonMenu
                            etiqueta={`${textos.editor.opcionesSeccion}: ${nombre}`}
                            titulo={nombre}
                            items={[
                              ...(si > 0 ? [{ id: 'subir', texto: textos.botones.subir, icono: <ArrowUp />, alElegir: () => moverSeccion(si, -1) }] : []),
                              ...(n < def.secciones.length ? [{ id: 'bajar', texto: textos.botones.bajar, icono: <ArrowDown />, alElegir: () => moverSeccion(si, 1) }] : []),
                              ...(def.secciones.length > 1 ? [{ id: 'eliminar', texto: textos.botones.eliminar, icono: <Trash2 />, peligro: true, alElegir: () => eliminarSeccion(s.id) }] : []),
                            ]}
                          />
                        </div>
                        <Problemas lista={suyosSeccion} />
                      </Tarjeta>
                    </div>

                    {s.campos.length === 0 ? (
                      <div className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-borde-campo px-4 py-6 text-center">
                        <p className="text-texto-2">{textos.mensajes.seccionVacia}</p>
                        <Boton icono={<CirclePlus className="size-5" />} onClick={() => agregarPregunta(s.id)}>
                          {textos.botones.agregarPregunta}
                        </Boton>
                      </div>
                    ) : null}

                    {s.campos.map((c) => {
                      const posicion = campos.findIndex((x) => x.id === c.id);
                      const suyos = problemasDe(c.id);
                      const abierta = elegida === c.id;
                      const titulo = c.etiqueta || textos.editor.sinTitulo;
                      const puedeSubir = posicion > 0 || si > 0;
                      const puedeBajar = posicion < campos.length - 1 || si < def.secciones.length - 1;
                      return (
                        <Tarjeta
                          key={c.id}
                          soltar={c.id}
                          linea={destino?.id === c.id ? (destino.antes ? 'arriba' : 'abajo') : null}
                          elegida={abierta}
                          conProblema={suyos.length > 0}
                          className={cx(abierta ? 'pt-1' : 'cursor-pointer p-0! hover:shadow-md', arrastrado === c.id && 'opacity-50')}
                        >
                          {abierta ? (
                            <>
                              <button
                                type="button"
                                data-mango={c.id}
                                aria-label={textos.editor.mover.replace('{que}', titulo)}
                                title={textos.editor.moverAyuda}
                                onPointerDown={empezar(c.id)}
                                onKeyDown={(e) => {
                                  const d = e.key === 'ArrowUp' && puedeSubir ? -1 : e.key === 'ArrowDown' && puedeBajar ? 1 : 0;
                                  if (!d) return;
                                  e.preventDefault();
                                  moverCampo(c.id, d);
                                  setEnfocar(`[data-mango="${c.id}"]`);
                                }}
                                className="flex h-11 w-20 cursor-grab touch-none items-center justify-center self-center rounded text-texto-2 hover:text-texto sm:h-7"
                              >
                                <GripHorizontal aria-hidden="true" className="size-5" />
                              </button>
                              <EditorCampo
                                campo={c}
                                anteriores={campos.slice(0, posicion)}
                                alCambiar={cambiarCampo}
                                alCambiarTipo={(t) => cambiarTipo(c, t)}
                                alDuplicar={() => duplicar(c)}
                                alEliminar={() => eliminar(c.id)}
                                mover={{
                                  subir: puedeSubir ? () => moverCampo(c.id, -1) : undefined,
                                  bajar: puedeBajar ? () => moverCampo(c.id, 1) : undefined,
                                }}
                              />
                              <Problemas lista={suyos} />
                            </>
                          ) : (
                            <div
                              role="button"
                              tabIndex={0}
                              aria-label={`${textos.botones.editar}: ${titulo}`}
                              onClick={() => elegir(c.id)}
                              onKeyDown={(e) => {
                                if (e.key !== 'Enter' && e.key !== ' ') return;
                                e.preventDefault();
                                elegir(c.id);
                              }}
                              className="flex min-w-0 flex-col gap-4 rounded-lg px-4 py-5 sm:px-6"
                            >
                              <div className="flex min-w-0 flex-col gap-1">
                                <p className={cx('text-lg [overflow-wrap:anywhere]', !c.etiqueta && 'text-texto-2')}>
                                  {titulo}
                                  {/* Nunca solo un asterisco (doc 11 §4.2, ADR 184). */}
                                  {c.obligatorio ? <span className="ml-2 align-middle text-sm font-semibold text-texto-2">{textos.etiquetas.obligatoria}</span> : null}
                                </p>
                                {c.ayuda ? <p className="text-sm text-texto-2 [overflow-wrap:anywhere]">{c.ayuda}</p> : null}
                              </div>
                              <MuestraPregunta campo={c} />
                              {c.condicion ? (
                                <span className="self-start">
                                  <Insignia tono="neutro">{textos.estados.condicional}</Insignia>
                                </span>
                              ) : null}
                              <Problemas lista={suyos} />
                            </div>
                          )}
                        </Tarjeta>
                      );
                    })}
                  </section>
                );
              })}
            </div>
          ) : null}
        </div>

        {editando ? (
          // En la computadora, al costado; en el celular, fija abajo. Tapa a propósito lo que pasa por debajo (data-flotante).
          <div className="max-lg:sticky max-lg:bottom-0 max-lg:z-20 max-lg:-mx-3 max-lg:-mb-6 max-lg:mt-4 max-lg:sm:-mx-6" data-flotante="">
            <div
              role="group"
              aria-label={textos.editor.agregar}
              className="flex border-borde bg-fondo max-lg:border-t max-lg:shadow-[0_-2px_8px_rgb(0_0_0/0.08)] lg:sticky lg:flex-col lg:rounded-lg lg:border lg:p-1 lg:shadow-md"
              style={{ top: tope + 120 }}
            >
              {BARRA_AGREGAR.map(({ texto, etiqueta, Icono, alTocar, destacado, tope: lleno }) => (
                <button
                  key={etiqueta}
                  type="button"
                  aria-label={etiqueta}
                  title={etiqueta}
                  disabled={lleno}
                  onClick={alTocar}
                  className={cx(
                    'flex min-h-14 flex-1 items-center justify-center gap-2 rounded px-2 font-semibold hover:bg-marca-suave disabled:cursor-not-allowed disabled:opacity-40 lg:min-h-16 lg:flex-col lg:gap-1 lg:text-sm',
                    destacado ? 'text-marca' : 'text-texto-2',
                  )}
                >
                  <Icono aria-hidden="true" className="size-6" />
                  {texto}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Tarjeta blanca del editor. La elegida lleva la raya de color a la izquierda. */
function Tarjeta({
  elegida,
  conProblema = false,
  soltar,
  linea = null,
  className,
  onFocus,
  children,
}: {
  elegida: boolean;
  conProblema?: boolean;
  /** Id con el que recibe lo que se arrastra. */
  soltar?: string;
  /** Dónde va a quedar lo que se está arrastrando. */
  linea?: 'arriba' | 'abajo' | null;
  className?: string;
  onFocus?: (e: FocusEvent<HTMLDivElement>) => void;
  children: ReactNode;
}) {
  return (
    <div
      data-tarjeta=""
      data-elegida={elegida || undefined}
      data-soltar={soltar}
      onFocus={onFocus}
      className={cx(
        'relative flex min-w-0 scroll-mb-20 scroll-mt-(--tope-tarjeta) flex-col gap-3 rounded-lg border bg-fondo px-4 py-5 sm:px-6',
        conProblema ? 'border-peligro' : 'border-borde',
        elegida && 'shadow-md before:absolute before:-bottom-px before:-left-px before:-top-px before:w-1.5 before:rounded-l-lg before:bg-acento',
        className,
      )}
    >
      {linea ? <span aria-hidden="true" className={cx('absolute inset-x-0 h-1 rounded bg-acento', linea === 'arriba' ? '-top-2.5' : '-bottom-2.5')} /> : null}
      {children}
    </div>
  );
}

function Problemas({ lista }: { lista: ProblemaDefinicion[] }) {
  if (lista.length === 0) return null;
  return (
    <ul className="list-disc pl-5 text-sm font-semibold text-peligro">
      {lista.map((p, i) => (
        <li key={i}>{p.mensaje}</li>
      ))}
    </ul>
  );
}

const ESTADOS_GUARDADO = {
  guardado: { texto: textos.editor.guardado, Icono: CloudCheck, clase: 'text-texto-2' },
  sucio: { texto: textos.editor.guardando, Icono: LoaderCircle, clase: 'text-texto-2' },
  guardando: { texto: textos.editor.guardando, Icono: LoaderCircle, clase: 'text-texto-2' },
  falta: { texto: textos.editor.faltaCompletar, Icono: CloudAlert, clase: 'text-alerta' },
  fallo: { texto: textos.editor.sinGuardar, Icono: CloudAlert, clase: 'text-peligro' },
};

function EstadoGuardado({ estado }: { estado: keyof typeof ESTADOS_GUARDADO }) {
  const { texto, Icono, clase } = ESTADOS_GUARDADO[estado];
  return (
    <span role="status" className={cx('inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold', clase)}>
      <Icono aria-hidden="true" className="size-5 shrink-0" />
      {/* En un celular muy angosto queda solo la nube: con el texto, la barra pasaría a dos renglones. */}
      <span className="max-[24rem]:sr-only">{texto}</span>
    </span>
  );
}

/** Vista previa con respuestas de prueba: computadora o celular, y "Probar envío". */
function VistaPrevia({ definicion }: { definicion: DefinicionFormulario }) {
  const [tamano, setTamano] = useState<'computadora' | 'celular'>('computadora');
  const [valores, setValores] = useState<Valores>({});
  const [resultado, setResultado] = useState<ReturnType<typeof validarRespuesta> | null>(null);
  const noConforme = validarRespuesta(definicion, valores, 'borrador').noConforme;
  return (
    <section aria-labelledby="vista-previa" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="vista-previa" className="text-xl font-semibold">{textos.titulos.vistaPrevia}</h2>
          <p className="text-texto-2">{textos.ayudas.vistaPrevia}</p>
        </div>
        <div role="group" aria-label={textos.titulos.vistaPrevia} className="flex flex-wrap gap-2">
          <Boton
            variante={tamano === 'computadora' ? 'principal' : 'secundario'}
            tamano="compacto"
            icono={<Monitor className="size-5" />}
            aria-pressed={tamano === 'computadora'}
            onClick={() => setTamano('computadora')}
          >
            {textos.botones.computadora}
          </Boton>
          <Boton
            variante={tamano === 'celular' ? 'principal' : 'secundario'}
            tamano="compacto"
            icono={<Smartphone className="size-5" />}
            aria-pressed={tamano === 'celular'}
            onClick={() => setTamano('celular')}
          >
            {textos.botones.celular}
          </Boton>
        </div>
      </div>
      <div
        data-prueba="vista-previa"
        className={cx(
          'w-full rounded-md border border-borde bg-fondo p-5',
          tamano === 'celular' && 'mx-auto max-w-[390px] rounded-[2rem] border-[10px] border-texto-2 p-4',
        )}
      >
        <div className="flex flex-col gap-6">
          <VistaFormulario
            definicion={definicion}
            valores={valores}
            errores={resultado?.errores ?? {}}
            alCambiar={(id, v) => {
              setValores((x) => ({ ...x, [id]: v }));
              setResultado((r) => (r ? { ...r, errores: Object.fromEntries(Object.entries(r.errores).filter(([k]) => k !== id)) } : r));
            }}
            datosDePrueba
          />
          {noConforme ? <Alerta tono="alerta">{textos.mensajes.noConforme}</Alerta> : null}
          {resultado ? (
            <Alerta tono={resultado.ok ? 'exito' : 'peligro'}>
              {resultado.ok ? textos.mensajes.envioOk : textos.mensajes.envioConErrores}
            </Alerta>
          ) : null}
          <GrupoBotones>
            <Boton
              variante="terciario"
              onClick={() => {
                setValores({});
                setResultado(null);
              }}
            >
              {textos.botones.borrarRespuestas}
            </Boton>
            <Boton icono={<Send className="size-5" />} onClick={() => setResultado(validarRespuesta(definicion, valores, 'enviar'))}>
              {textos.botones.probarEnvio}
            </Boton>
          </GrupoBotones>
        </div>
      </div>
    </section>
  );
}
