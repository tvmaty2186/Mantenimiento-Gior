import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  armarRecorrido,
  cantidadMaterial,
  colorCuadrilla,
  diaEditable,
  dondeTarea,
  duracionCorta,
  horaLatina,
  materialesValidos,
  nombresJuntos,
  sumarDias,
  validarTarea,
  type InformeDiario,
  type MaterialTarea,
  type TareaDiaria,
} from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { SelectorUnidad } from '@/components/selector-unidad';
import { PieRenglonAbierto, RenglonConfirmado, useRenglones } from '@/components/renglon-material';
import { lineaMaterial, problemaMaterial } from '@/utils/renglones';
import { EstadoCola } from '@/components/estado-cola';
import { Insignia } from '@/components/insignia';
import { TarjetaCuadrilla } from '@/components/tarjeta-cuadrilla';
import { HojaInferior } from '@/components/hoja-inferior';
import { useConfirmar } from '@/components/confirmar';
import { Esqueleto } from '@/components/esqueleto';
import { esSinConexion } from '@/utils/errores';
import { codigoOrden } from '@/utils/ordenes';
import { codigoSolicitud } from '@/utils/materiales';
import { Seccion, estilosSeccion } from '@/components/seccion';
import { agregarTarea, borrarTarea, editarTarea, miInforme, salirDeTarea } from '@/lib/informe';
import { useCola } from '@/lib/cola';
import { misLocales } from '@/lib/inicio';
import { useSesion } from '@/lib/sesion';
import { localesParaVisita, miVisitaAbierta } from '@/lib/visitas';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { leerNumero } from '@/utils/numeros';
import { problemasEnCola } from '@/utils/cola';
import { codigoTicket, diaMes, estadoProblema, mensajeProblema } from '@/utils/problemas';
import { fechaLarga } from '@/utils/inicio';
import { ESTADO_SOLICITUD, hoyArgentina, type EstadoSolicitud } from '@/utils/materiales';
import { ESTADO_ORDEN, type EstadoOrden } from '@/utils/ordenes';
import { localesParaElegir, type LocalParaVisita } from '@/utils/visitas';

type MaterialEditado = { descripcion: string; cantidad: string; unidad: string };
type Edicion = {
  id: string | null;
  version: number;
  localId: string | null;
  lugar: string;
  descripcion: string;
  otro: boolean;
  materiales: MaterialEditado[];
  /** Compañeros con los que la hizo y, si no la cargó él, quién (ADR 154). */
  con: string[];
  cargadaPor: string | null;
};

/** Lo que escribió el técnico, listo para la base; null si alguno no vale (ADR 150). */
function materialesDeEdicion(lista: readonly MaterialEditado[]): MaterialTarea[] | null {
  const llenos = lista.filter((m) => m.descripcion.trim() || m.cantidad.trim());
  const salida: MaterialTarea[] = [];
  for (const m of llenos) {
    const n = leerNumero(m.cantidad);
    if (typeof n !== 'number') return null;
    salida.push({ descripcion: m.descripcion.trim(), unidad: m.unidad.trim() || 'u', cantidad: n });
  }
  return materialesValidos(salida) ? salida : null;
}


/**
 * Informe diario (ADR 144): las OT del día salen solas, las llegadas y salidas también; el técnico suma las otras
 * tareas que hizo (dónde y qué). Hoy y ayer se pueden cargar y corregir; los días anteriores solo se miran.
 */
export default function Informe() {
  // ADR 188: lo último de la lista queda arriba de la barra de navegación de Android.
  const insets = useSafeAreaInsets();
  const { sesion, empresa } = useSesion();
  const hoy = hoyArgentina();
  const [fecha, setFecha] = useState(hoy);
  const [informe, setInforme] = useState<InformeDiario | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [locales, setLocales] = useState<LocalParaVisita[]>([]);
  const [asignados, setAsignados] = useState<ReadonlySet<string>>(new Set());
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Sin señal y sin nada guardado de este día: no se muestran los "no hay" (serían falsos, ADR 180). */
  const [sinDatos, setSinDatos] = useState(false);
  const [dialogo, confirmar] = useConfirmar();
  const [aviso, setAviso] = useState<string | null>(null);
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [errores, setErrores] = useState<{ descripcion?: string; donde?: string; materiales?: string }>({});
  const [buscar, setBuscar] = useState('');
  const [guardando, setGuardando] = useState(false);
  // Con quiénes está ahora: lo que carga queda también para ellos (ADR 154).
  const [conAhora, setConAhora] = useState<string[]>([]);
  const { problema } = useLocalSearchParams<{ problema?: string }>();
  const { cola } = useCola(sesion?.user.id ?? null);
  const sinMandar = fecha === hoy ? problemasEnCola(cola) : [];
  // Al volver de Reportar un problema (ADR 202).
  useEffect(() => {
    if (problema) setAviso(mensajeProblema(problema));
  }, [problema]);
  const editable = diaEditable(fecha, hoy);
  const recorrido = useMemo(() => armarRecorrido(informe?.visitas ?? []), [informe]);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    setActualizando(true);
    try {
      const r = await miInforme(empresa.id, sesion.user.id, fecha);
      setInforme(r.datos);
      setGuardadoEn(r.guardadoEn);
      setError(null);
      setSinDatos(false);
    } catch (e) {
      setInforme(null);
      setSinDatos(esSinConexion(e));
      setError(esSinConexion(e) ? null : mensajeError(e));
    } finally {
      setActualizando(false);
    }
  }, [empresa, sesion, fecha]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );
  useEffect(() => {
    if (!empresa) return;
    localesParaVisita(empresa.id)
      .then((l) => setLocales(l.datos))
      .catch(() => undefined);
    // Los locales a cargo del técnico se muestran primero al elegir dónde hizo la tarea (ADR 189).
    misLocales(empresa.id)
      .then((l) => setAsignados(new Set(l.datos.map((x) => x.id))))
      .catch(() => undefined);
  }, [empresa]);

  const nueva = async () => {
    setAviso(null);
    setErrores({});
    setBuscar('');
    // Si marcó Llegué, la tarea viene con ese local.
    const v = empresa && sesion ? await miVisitaAbierta(empresa.id, sesion.user.id).catch(() => null) : null;
    setEdicion({ id: null, version: 1, localId: fecha === hoy ? (v?.datos?.localId ?? null) : null, lugar: '', descripcion: '', otro: false, materiales: [], con: fecha === hoy ? conAhora : [], cargadaPor: null });
  };
  const editar = (t: TareaDiaria) => {
    setAviso(null);
    setErrores({});
    setBuscar('');
    setEdicion({ id: t.id, version: t.version, localId: t.localId, lugar: t.lugar ?? '', descripcion: t.descripcion, otro: !t.localId, materiales: t.materiales.map((m) => ({ descripcion: m.descripcion, cantidad: String(m.cantidad).replace('.', ','), unidad: m.unidad })), con: t.con, cargadaPor: t.cargadaPor });
  };

  /** Guarda la tarea; devuelve su id (null si no se pudo). Con pedir, después abre el pedido unido a ella (ADR 151). */
  const guardar = async (pedir = false): Promise<void> => {
    if (!empresa || !edicion) return;
    const materiales = materialesDeEdicion(edicion.materiales);
    const d = { localId: edicion.otro ? null : edicion.localId, lugar: edicion.otro ? edicion.lugar : '', descripcion: edicion.descripcion, materiales: materiales ?? [] };
    const mal = validarTarea(d);
    if (mal) {
      setErrores(mal === 'descripcion' ? { descripcion: textos.mensajes.escribiQueHiciste } : { donde: textos.mensajes.elegiDonde });
      return;
    }
    if (!materiales) {
      setErrores({ materiales: textos.mensajes.revisaMaterialesTarea });
      return;
    }
    setGuardando(true);
    try {
      let id = edicion.id;
      if (id) await editarTarea(id, edicion.version, d);
      else id = await agregarTarea(empresa.id, fecha, d);
      setEdicion(null);
      setAviso(textos.mensajes.tareaGuardada);
      // El pedido queda unido a la tarea (ADR 151): no hace falta repetirla en el motivo.
      if (pedir) router.push({ pathname: '/pedir', params: { tarea: id } });
      await cargar();
    } catch (e) {
      const m = mensajeError(e);
      setErrores({ descripcion: m === textos.mensajes.sinConexion ? textos.mensajes.tareaSinSenal : m });
    } finally {
      setGuardando(false);
    }
  };

  const borrar = async () => {
    if (!edicion?.id) return;
    const corto = edicion.descripcion.length > 40 ? `${edicion.descripcion.slice(0, 40)}…` : edicion.descripcion;
    const ok = await confirmar({
      titulo: textos.tecnicos.borrarTareaTitulo,
      texto: textos.tecnicos.borrarTareaTexto.replace('{tarea}', corto),
      si: textos.botones.borrarTarea,
      peligro: true,
    });
    if (!ok) return;
    setGuardando(true);
    try {
      await borrarTarea(edicion.id);
      setEdicion(null);
      setAviso(textos.mensajes.tareaBorrada);
      await cargar();
    } catch (e) {
      setErrores({ descripcion: mensajeError(e) });
    } finally {
      setGuardando(false);
    }
  };

  const noEstuve = async () => {
    if (!edicion?.id) return;
    setGuardando(true);
    try {
      await salirDeTarea(edicion.id);
      setEdicion(null);
      setAviso(textos.mensajes.salisteDeTarea);
      await cargar();
    } catch (e) {
      setErrores({ descripcion: mensajeError(e) });
    } finally {
      setGuardando(false);
    }
  };

  const ponerMaterial = (i: number, c: Partial<MaterialEditado>) =>
    setEdicion((e) => (e ? { ...e, materiales: e.materiales.map((m, j) => (j === i ? { ...m, ...c } : m)) } : e));

  const opciones = useMemo(() => localesParaElegir(locales, asignados, buscar), [locales, asignados, buscar]);
  const elegido = locales.find((l) => l.id === edicion?.localId) ?? null;
  const tituloDia = fecha === hoy ? `${textos.inicio.hoy} · ${fechaLarga(fecha)}` : fecha === sumarDias(hoy, -1) ? `${textos.inicio.ayer} · ${fechaLarga(fecha)}` : fechaLarga(fecha);

  return (
    <ScrollView
      style={{ backgroundColor: colores.fondo }}
      contentContainerStyle={[estilos.contenido, { paddingBottom: espacio.xl + insets.bottom }]}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={actualizando} onRefresh={cargar} colors={[colores.marca]} />}
    >
      {/* Día: anterior / siguiente (no pasa de hoy) */}
      <View style={estilos.dias}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={textos.botones.diaAnterior}
          onPress={() => {
            setEdicion(null);
            setFecha((f) => sumarDias(f, -1));
          }}
          style={estilos.flecha}
        >
          <MaterialIcons name="chevron-left" size={32} color={colores.marca} />
        </Pressable>
        <Text style={estilos.dia} accessibilityRole="header">
          {tituloDia}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={textos.botones.diaSiguiente}
          accessibilityState={{ disabled: fecha >= hoy }}
          disabled={fecha >= hoy}
          onPress={() => {
            setEdicion(null);
            setFecha((f) => sumarDias(f, 1));
          }}
          style={[estilos.flecha, fecha >= hoy && { opacity: 0.3 }]}
        >
          <MaterialIcons name="chevron-right" size={32} color={colores.marca} />
        </Pressable>
      </View>
      <Text style={estilosSeccion.ayuda}>{editable ? textos.ayudas.informeDiario : textos.mensajes.soloHoyYAyer}</Text>

      {sesion ? <EstadoCola usuarioId={sesion.user.id} guardadoEn={guardadoEn} /> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {aviso ? <Aviso tono="exito">{aviso}</Aviso> : null}
      {sinDatos ? <Aviso tono="alerta">{textos.tecnicos.sinSenalSinDatosDia}</Aviso> : null}
      {sinDatos || error ? (
        <Boton variante="secundario" cargando={actualizando} onPress={() => void cargar()}>
          {textos.botones.reintentar}
        </Boton>
      ) : null}
      {!informe && !sinDatos && !error ? <Esqueleto tarjetas={3} alto={88} /> : null}

      {/* Con quién trabajó: hoy se puede cambiar; los otros días, solo se mira (ADR 154) */}
      {fecha === hoy ? <TarjetaCuadrilla alCambiar={cargar} alSaberCompaneros={setConAhora} /> : null}
      {informe ? (
        <>
      {informe?.cuadrillas.length ? (
        <Seccion titulo={textos.titulos.cuadrillas}>
          {informe.cuadrillas.map((c) => (
            <View key={`${c.numero}-${c.desde}`} style={[estilosSeccion.renglon, { borderLeftColor: colorCuadrilla(c.numero) }]}>
              <Text style={estilos.titulo}>{textos.etiquetas.cuadrillaN.replace('{n}', String(c.numero))}</Text>
              <Text style={estilosSeccion.meta}>
                {`${textos.etiquetas.conQuien.replace('{quienes}', nombresJuntos(c.con))}, ${
                  c.hasta
                    ? textos.etiquetas.desdeHasta.replace('{desde}', horaLatina(c.desde)).replace('{hasta}', horaLatina(c.hasta))
                    : textos.etiquetas.desdeHora.replace('{hora}', horaLatina(c.desde))
                }`}
              </Text>
            </View>
          ))}
        </Seccion>
      ) : null}

      <Seccion titulo={textos.titulos.otDelDia}>
        {!informe || informe.ordenes.length === 0 ? (
          <Text style={estilosSeccion.vacio}>{textos.mensajes.sinOtDelDia}</Text>
        ) : (
          informe.ordenes.map((o) => {
            const e = ESTADO_ORDEN[o.estado as EstadoOrden] ?? { tono: 'neutro' as const, texto: o.estado };
            return (
              <Pressable
                key={o.id}
                accessibilityRole="button"
                accessibilityLabel={`${codigoOrden(o.numero)}: ${o.titulo}`}
                onPress={() => router.push({ pathname: '/ot/[id]', params: { id: o.id } })}
                style={({ pressed }) => [estilosSeccion.renglon, estilos.tocable, pressed && { backgroundColor: colores.marcaSuave }]}
              >
                <Text style={estilos.titulo}>{`${codigoOrden(o.numero)} · ${o.titulo}`}</Text>
                <Text style={estilosSeccion.meta}>{[o.local, o.deTicket ? textos.etiquetas.otDeTicket : null].filter(Boolean).join(' · ')}</Text>
                <View style={estilosSeccion.fila}>
                  <Insignia tono={e.tono} texto={e.texto} />
                  {o.iniciadaEn ? <Text style={estilosSeccion.meta}>{`${horaLatina(o.iniciadaEn)}${o.finalizadaEn ? ` a ${horaLatina(o.finalizadaEn)}` : ''}`}</Text> : null}
                </View>
              </Pressable>
            );
          })
        )}
      </Seccion>

      <Seccion titulo={textos.titulos.otrasTareas}>
        {!informe || informe.tareas.length === 0 ? (
          <Text style={estilosSeccion.vacio}>{textos.mensajes.sinTareasDelDia}</Text>
        ) : (
          informe.tareas.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole={editable ? 'button' : undefined}
              disabled={!editable}
              onPress={() => editar(t)}
              style={({ pressed }) => [estilosSeccion.renglon, estilos.tocable, pressed && { backgroundColor: colores.marcaSuave }]}
            >
              <Text style={estilosSeccion.meta}>{`${horaLatina(t.creadoEn)} · ${dondeTarea(t)}`}</Text>
              <Text style={estilosSeccion.texto}>{t.descripcion}</Text>
              {t.con.length ? (
                <Text style={estilosSeccion.meta}>
                  {[textos.etiquetas.conQuien.replace('{quienes}', nombresJuntos(t.con)), t.cargadaPor ? textos.etiquetas.cargadaPor.replace('{quien}', t.cargadaPor) : null].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
              {t.materiales.length ? (
                <Text style={estilosSeccion.meta}>{`${textos.etiquetas.materialesUsadosCorto}: ${t.materiales.map((m) => `${cantidadMaterial(m)} ${m.descripcion}`).join(', ')}`}</Text>
              ) : null}
              {informe.solicitudes.some((s) => s.tareaId === t.id) ? (
                <Text style={estilosSeccion.meta}>
                  {`${textos.etiquetas.pedidos}: ${informe.solicitudes.filter((s) => s.tareaId === t.id).map((s) => `${codigoSolicitud(s.numero)} (${s.detalle})`).join(', ')}`}
                </Text>
              ) : null}
            </Pressable>
          ))
        )}
        {editable ? (
          <Boton grande onPress={() => void nueva()}>{textos.botones.agregarTarea}</Boton>
        ) : null}
      </Seccion>

      {/* Problemas que no pudo resolver y cómo van (ADR 202) */}
      <Seccion titulo={textos.problemas.seccion}>
        {sinMandar.map((p) => (
          <View key={p.id} style={[estilosSeccion.renglon, estilos.problema]}>
            <Text style={estilos.titulo}>{p.titulo}</Text>
            {p.localNombre ? <Text style={estilosSeccion.meta}>{p.localNombre}</Text> : null}
            <Insignia tono="alerta" texto={textos.estados.sinEnviar} />
          </View>
        ))}
        {(informe.problemas ?? []).map((p) => {
          const e = estadoProblema(p);
          return (
            <View key={p.id} style={[estilosSeccion.renglon, estilos.problema]}>
              <Text style={estilos.titulo}>{p.titulo}</Text>
              <Text style={estilosSeccion.meta}>
                {[p.local, p.deAntes ? textos.problemas.reportadoEl.replace('{fecha}', diaMes(p.creadoEn)) : horaLatina(p.creadoEn)].filter(Boolean).join(' · ')}
              </Text>
              {p.estado === 'rechazado' && p.motivo ? <Text style={estilosSeccion.texto}>{p.motivo}</Text> : null}
              <View style={estilosSeccion.fila}>
                <Insignia tono={e.tono} texto={e.texto} />
                {p.urgencia === 'urgente' ? <Insignia tono="peligro" texto={textos.estados.urgente} /> : null}
                <Text style={estilosSeccion.meta}>{p.otNumero === null ? codigoTicket(p.numero) : codigoOrden(p.otNumero)}</Text>
              </View>
            </View>
          );
        })}
        {sinMandar.length + (informe.problemas ?? []).length === 0 ? <Text style={estilosSeccion.vacio}>{fecha === hoy ? textos.problemas.ninguno : textos.problemas.ningunoPanel}</Text> : null}
        {fecha === hoy ? (
          <Boton variante="secundario" onPress={() => router.push('/problema')}>
            {textos.problemas.reportar}
          </Boton>
        ) : null}
      </Seccion>

      {/* Recorrido (ADR 145): lo marca el sistema con el GPS */}
      <Seccion titulo={textos.titulos.recorrido}>
        <Text style={estilosSeccion.meta}>{textos.ayudas.recorrido}</Text>
        {recorrido.length === 0 ? (
          <Text style={estilosSeccion.vacio}>{textos.mensajes.sinMiRecorrido}</Text>
        ) : (
          recorrido.map((t, n) => (
            <View key={`${t.llegada ?? t.salida}-${n}`} style={estilosSeccion.renglon}>
              <Text style={estilos.titulo}>{t.local ?? ''}</Text>
              <Text style={estilosSeccion.meta}>
                {[
                  t.llegada ? `${textos.etiquetas.llego} ${horaLatina(t.llegada)}` : textos.etiquetas.llegoAntes,
                  t.salida === null
                    ? fecha === hoy ? textos.etiquetas.sigueAhi : null
                    : t.sinUbicacion
                      ? textos.etiquetas.sinUbicacionDesde.replace('{hora}', horaLatina(t.salida))
                      : `${textos.etiquetas.seFue} ${horaLatina(t.salida)}`,
                  t.minutos === null ? null : duracionCorta(t.minutos),
                ].filter(Boolean).join(' · ')}
              </Text>
            </View>
          ))
        )}
      </Seccion>

      {/* Lo que se usó y lo que se pidió en el día (ADR 150) */}
      <Seccion titulo={textos.titulos.materialesUsados}>
        {!informe || informe.materiales.length === 0 ? (
          <Text style={estilosSeccion.vacio}>{textos.mensajes.sinMaterialesDelDia}</Text>
        ) : (
          informe.materiales.map((m, n) => (
            <View key={`${m.hora}-${n}`} style={estilosSeccion.renglon}>
              <Text style={estilos.titulo}>{`${cantidadMaterial(m)} · ${m.descripcion}`}</Text>
              <Text style={estilosSeccion.meta}>
                {[horaLatina(m.hora), m.otNumero ? codigoOrden(m.otNumero) : m.tarea, m.local].filter(Boolean).join(' · ')}
              </Text>
            </View>
          ))
        )}
      </Seccion>

      <Seccion titulo={textos.titulos.solicitudesDelDia}>
        {!informe || informe.solicitudes.length === 0 ? (
          <Text style={estilosSeccion.vacio}>{textos.mensajes.sinSolicitudesDelDia}</Text>
        ) : (
          informe.solicitudes.map((s) => {
            const e = ESTADO_SOLICITUD[s.estado as EstadoSolicitud] ?? { tono: 'neutro' as const, texto: s.estado };
            return (
              <View key={s.id} style={estilosSeccion.renglon}>
                <Text style={estilos.titulo}>{`${codigoSolicitud(s.numero)}${s.otNumero ? ` · ${codigoOrden(s.otNumero)}` : ''}`}</Text>
                {s.tarea ? <Text style={estilosSeccion.meta}>{`${textos.etiquetas.deLaTarea}: ${s.tarea}`}</Text> : null}
                <Text style={estilosSeccion.texto}>{s.detalle}</Text>
                {s.motivo ? <Text style={estilosSeccion.meta}>{s.motivo}</Text> : null}
                <View style={estilosSeccion.fila}>
                  <Insignia tono={e.tono} texto={e.texto} />
                  {s.urgente ? <Insignia tono="peligro" texto={textos.estados.urgente} /> : null}
                  <Text style={estilosSeccion.meta}>{horaLatina(s.creadoEn)}</Text>
                </View>
              </View>
            );
          })
        )}
      </Seccion>
        </>
      ) : null}
      {/* La tarea se edita en una hoja que sube desde abajo (ADR 180): no se pierde el lugar en el informe */}
      {edicion ? (
        <HojaInferior
          visible
          titulo={edicion.id ? textos.titulos.editarTarea : textos.titulos.nuevaTarea}
          alCerrar={() => setEdicion(null)}
          abajo={
            <>
              <Boton grande cargando={guardando} onPress={() => void guardar()}>
                {textos.botones.guardarTarea}
              </Boton>
              <View style={estilos.filaBotones}>
                <View style={{ flex: 1 }}>
                  <Boton variante="secundario" deshabilitado={guardando} onPress={() => setEdicion(null)}>
                    {textos.botones.cancelar}
                  </Boton>
                </View>
                {edicion.id ? (
                  <View style={{ flex: 1 }}>
                    <Boton variante="peligro" deshabilitado={guardando} onPress={() => void (edicion.cargadaPor ? noEstuve() : borrar())}>
                      {edicion.cargadaPor ? textos.botones.noEstuveEnTarea : textos.botones.borrarTarea}
                    </Boton>
                  </View>
                ) : null}
              </View>
            </>
          }
        >
          {edicion.con.length ? (
            <Aviso tono="info">
              {edicion.id ? textos.ayudas.tareaDeCuadrilla : textos.ayudas.tareaParaCuadrilla.replace('{quienes}', nombresJuntos(edicion.con))}
            </Aviso>
          ) : null}
          <Text style={estilos.etiqueta}>{textos.etiquetas.dondeLaHiciste}</Text>
          {errores.donde ? (
            <Text accessibilityRole="alert" style={estilos.error}>
              {errores.donde}
            </Text>
          ) : null}
          {elegido && !edicion.otro ? (
            <View style={[estilos.opcion, estilos.opcionElegida]}>
              <MaterialIcons name="storefront" size={22} color={colores.marca} />
              <Text style={[estilos.textoOpcion, { flex: 1 }]}>{elegido.nombre}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={textos.botones.cambiarLugar} onPress={() => setEdicion({ ...edicion, localId: null })} hitSlop={8}>
                <Text style={estilos.enlace}>{textos.botones.cambiarLugar}</Text>
              </Pressable>
            </View>
          ) : edicion.otro ? (
            <>
              <Campo etiqueta={textos.etiquetas.lugar} value={edicion.lugar} maxLength={200} placeholder="Taller, depósito, oficina…" onChangeText={(lugar) => setEdicion({ ...edicion, lugar })} />
              <Pressable accessibilityRole="button" onPress={() => setEdicion({ ...edicion, otro: false })} hitSlop={8}>
                <Text style={estilos.enlace}>{textos.tecnicos.elegirUnLocal}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Campo etiqueta={textos.etiquetas.buscarLocal} value={buscar} onChangeText={setBuscar} />
              {opciones.sonAsignados || buscar.trim() ? (
                <Text style={estilos.subtitulo}>{opciones.sonAsignados ? textos.tecnicos.tusLocales : textos.tecnicos.resultadosBusqueda}</Text>
              ) : null}
              {opciones.lista.map((l) => (
                <Pressable
                  key={l.id}
                  accessibilityRole="button"
                  onPress={() => setEdicion({ ...edicion, localId: l.id, otro: false })}
                  style={({ pressed }) => [estilos.opcion, pressed && { backgroundColor: colores.marcaSuave }]}
                >
                  <MaterialIcons name="storefront" size={22} color={colores.texto2} />
                  <Text style={estilos.textoOpcion}>{l.nombre}</Text>
                </Pressable>
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={() => setEdicion({ ...edicion, localId: null, otro: true })}
                style={({ pressed }) => [estilos.opcion, pressed && { backgroundColor: colores.marcaSuave }]}
              >
                <MaterialIcons name="edit-location-alt" size={22} color={colores.texto2} />
                <Text style={estilos.textoOpcion}>{textos.botones.otroLugar}</Text>
              </Pressable>
            </>
          )}
          <Campo
            etiqueta={textos.etiquetas.queHiciste}
            value={edicion.descripcion}
            multiline
            maxLength={2000}
            error={errores.descripcion}
            onChangeText={(descripcion) => setEdicion({ ...edicion, descripcion })}
          />

          {/* Materiales que usó en esta tarea (ADR 150) */}
          <View style={estilos.separador} />
          <Text style={estilos.etiqueta}>{textos.titulos.materialesUsados}</Text>
          <Text style={estilosSeccion.meta}>{textos.ayudas.materialesTarea}</Text>
          {errores.materiales ? (
            <Text accessibilityRole="alert" style={estilos.error}>
              {errores.materiales}
            </Text>
          ) : null}
          <MaterialesTarea
            key={edicion.id ?? 'nueva'}
            lista={edicion.materiales}
            poner={(materiales) => setEdicion((e) => (e ? { ...e, materiales } : e))}
            ponerMaterial={ponerMaterial}
          />

          {/* Pedir materiales desde una tarea propia */}
          <View style={estilos.separador} />
          <Text style={estilos.etiqueta}>{textos.titulos.pedidoMaterialesOt}</Text>
          <Text style={estilosSeccion.meta}>{textos.ayudas.pedidoMaterialesTarea}</Text>
          <Boton variante="secundario" deshabilitado={guardando} onPress={() => void guardar(true)}>
            {textos.botones.pedirMateriales}
          </Boton>
          {/* Dentro de la hoja: si no, la pregunta queda tapada por ella. */}
          {dialogo}
        </HojaInferior>
      ) : null}

    </ScrollView>
  );
}

/** Materiales de la tarea: cada uno se confirma y queda como renglón (ADR 196). */
function MaterialesTarea({
  lista, poner, ponerMaterial,
}: {
  lista: MaterialEditado[];
  poner: (l: MaterialEditado[]) => void;
  ponerMaterial: (i: number, c: Partial<MaterialEditado>) => void;
}) {
  const r = useRenglones({
    lista,
    poner,
    nuevo: () => ({ descripcion: '', cantidad: '', unidad: 'u' }),
    vacio: (m) => !m.descripcion.trim() && !m.cantidad.trim(),
    problema: problemaMaterial,
  });
  return (
    <>
      {lista.map((m, i) =>
        i === r.abierto ? (
          <View key={i} style={estilos.material}>
            <Campo etiqueta={textos.etiquetas.descripcion} value={m.descripcion} onChangeText={(t) => ponerMaterial(i, { descripcion: t })} maxLength={120} />
            <View style={estilos.fila}>
              <View style={{ flex: 1 }}>
                <Campo etiqueta={textos.etiquetas.cantidad} keyboardType="decimal-pad" value={m.cantidad} onChangeText={(t) => ponerMaterial(i, { cantidad: t })} maxLength={12} />
              </View>
              <View style={{ flex: 1.4 }}>
                <SelectorUnidad valor={m.unidad} alCambiar={(unidad) => ponerMaterial(i, { unidad })} />
              </View>
            </View>
            <PieRenglonAbierto error={r.error} alConfirmar={r.confirmar} alQuitar={() => r.quitar(i)} />
          </View>
        ) : (
          <RenglonConfirmado key={i} linea={lineaMaterial(m.cantidad, m.unidad, m.descripcion)} alEditar={() => r.abrir(i)} alQuitar={() => r.quitar(i)} />
        ),
      )}
      {lista.length < 50 && r.abierto === null ? (
        <Boton variante="secundario" onPress={r.agregar}>
          {lista.length ? textos.botones.agregarOtroMaterial : textos.botones.agregarMaterial}
        </Boton>
      ) : null}
    </>
  );
}

const estilos = StyleSheet.create({
  contenido: { padding: espacio.l, gap: espacio.l, paddingBottom: espacio.xl * 2 },
  dias: { flexDirection: 'row', alignItems: 'center', gap: espacio.s },
  flecha: { width: ALTO_TACTIL, height: ALTO_TACTIL, alignItems: 'center', justifyContent: 'center' },
  dia: { flex: 1, textAlign: 'center', fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  titulo: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  tocable: { paddingVertical: espacio.s, minHeight: ALTO_TACTIL, justifyContent: 'center' },
  etiqueta: { fontSize: letra.base, fontWeight: '600', color: colores.texto },
  subtitulo: { fontSize: letra.chica, fontWeight: '700', color: colores.texto2, textTransform: 'uppercase', marginTop: espacio.s },
  error: { fontSize: letra.base, color: colores.peligro, fontWeight: '700' },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    minHeight: ALTO_TACTIL,
    paddingHorizontal: espacio.m,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
  },
  opcionElegida: { borderColor: colores.marca, backgroundColor: colores.marcaSuave },
  separador: { height: 1, backgroundColor: colores.borde, marginVertical: espacio.s },
  material: { gap: espacio.s, paddingBottom: espacio.m, borderBottomWidth: 1, borderBottomColor: colores.borde },
  fila: { flexDirection: 'row', gap: espacio.m },
  filaBotones: { flexDirection: 'row', gap: 12 },
  problema: { paddingVertical: espacio.s },
  textoOpcion: { fontSize: letra.base, color: colores.texto },
  enlace: { fontSize: letra.base, color: colores.marca, fontWeight: '600', textDecorationLine: 'underline', paddingVertical: espacio.s },
});
