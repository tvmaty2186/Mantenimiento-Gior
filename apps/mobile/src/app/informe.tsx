import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { armarRecorrido, diaEditable, dondeTarea, duracionCorta, horaLatina, sumarDias, validarTarea, type InformeDiario, type TareaDiaria } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { EstadoCola } from '@/components/estado-cola';
import { Insignia } from '@/components/insignia';
import { Seccion, estilosSeccion } from '@/components/seccion';
import { agregarTarea, borrarTarea, editarTarea, miInforme } from '@/lib/informe';
import { useSesion } from '@/lib/sesion';
import { localesParaVisita, miVisitaAbierta } from '@/lib/visitas';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { fechaLarga } from '@/utils/inicio';
import { hoyArgentina } from '@/utils/materiales';
import { ESTADO_ORDEN, type EstadoOrden } from '@/utils/ordenes';
import { filtrarLocales, type LocalParaVisita } from '@/utils/visitas';

type Edicion = { id: string | null; version: number; localId: string | null; lugar: string; descripcion: string; otro: boolean };

/**
 * Informe diario (ADR 144): las OT del día salen solas, las llegadas y salidas también; el técnico suma las otras
 * tareas que hizo (dónde y qué). Hoy y ayer se pueden cargar y corregir; los días anteriores solo se miran.
 */
export default function Informe() {
  const { sesion, empresa } = useSesion();
  const hoy = hoyArgentina();
  const [fecha, setFecha] = useState(hoy);
  const [informe, setInforme] = useState<InformeDiario | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [locales, setLocales] = useState<LocalParaVisita[]>([]);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [errores, setErrores] = useState<{ descripcion?: string; donde?: string }>({});
  const [buscar, setBuscar] = useState('');
  const [guardando, setGuardando] = useState(false);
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
    } catch (e) {
      setError(mensajeError(e));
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
  }, [empresa]);

  const nueva = async () => {
    setAviso(null);
    setErrores({});
    setBuscar('');
    // Si marcó Llegué, la tarea viene con ese local.
    const v = empresa && sesion ? await miVisitaAbierta(empresa.id, sesion.user.id).catch(() => null) : null;
    setEdicion({ id: null, version: 1, localId: fecha === hoy ? (v?.datos?.localId ?? null) : null, lugar: '', descripcion: '', otro: false });
  };
  const editar = (t: TareaDiaria) => {
    setAviso(null);
    setErrores({});
    setBuscar('');
    setEdicion({ id: t.id, version: t.version, localId: t.localId, lugar: t.lugar ?? '', descripcion: t.descripcion, otro: !t.localId });
  };

  const guardar = async () => {
    if (!empresa || !edicion) return;
    const d = { localId: edicion.otro ? null : edicion.localId, lugar: edicion.otro ? edicion.lugar : '', descripcion: edicion.descripcion };
    const mal = validarTarea(d);
    if (mal) {
      setErrores(mal === 'descripcion' ? { descripcion: textos.mensajes.escribiQueHiciste } : { donde: textos.mensajes.elegiDonde });
      return;
    }
    setGuardando(true);
    try {
      if (edicion.id) await editarTarea(edicion.id, edicion.version, d);
      else await agregarTarea(empresa.id, fecha, d);
      setEdicion(null);
      setAviso(textos.mensajes.tareaGuardada);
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

  const opciones = useMemo(() => filtrarLocales(locales, buscar).slice(0, 6), [locales, buscar]);
  const elegido = locales.find((l) => l.id === edicion?.localId) ?? null;
  const tituloDia = fecha === hoy ? `${textos.inicio.hoy} · ${fechaLarga(fecha)}` : fecha === sumarDias(hoy, -1) ? `${textos.inicio.ayer} · ${fechaLarga(fecha)}` : fechaLarga(fecha);

  return (
    <ScrollView
      style={{ backgroundColor: colores.fondo }}
      contentContainerStyle={estilos.contenido}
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
                accessibilityLabel={`OT ${o.numero}: ${o.titulo}`}
                onPress={() => router.push({ pathname: '/ot/[id]', params: { id: o.id } })}
                style={({ pressed }) => [estilosSeccion.renglon, estilos.tocable, pressed && { backgroundColor: colores.marcaSuave }]}
              >
                <Text style={estilos.titulo}>{`OT ${o.numero} · ${o.titulo}`}</Text>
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
            </Pressable>
          ))
        )}
        {editable && !edicion ? (
          <Boton onPress={() => void nueva()}>{textos.botones.agregarTarea}</Boton>
        ) : null}
      </Seccion>

      {edicion ? (
        <Seccion titulo={edicion.id ? textos.titulos.editarTarea : textos.titulos.nuevaTarea}>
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
                <Text style={estilos.enlace}>{textos.etiquetas.local}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Campo etiqueta={textos.etiquetas.buscarLocal} value={buscar} onChangeText={setBuscar} />
              {opciones.map((l) => (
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
          <Boton cargando={guardando} onPress={() => void guardar()}>
            {textos.botones.guardarTarea}
          </Boton>
          {edicion.id ? (
            <Boton variante="secundario" deshabilitado={guardando} onPress={() => void borrar()}>
              {textos.botones.borrarTarea}
            </Boton>
          ) : null}
          <Boton variante="secundario" deshabilitado={guardando} onPress={() => setEdicion(null)}>
            {textos.botones.cancelar}
          </Boton>
        </Seccion>
      ) : null}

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
    </ScrollView>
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
  error: { fontSize: letra.chica, color: colores.peligro },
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
  textoOpcion: { fontSize: letra.base, color: colores.texto },
  enlace: { fontSize: letra.base, color: colores.marca, fontWeight: '600', textDecorationLine: 'underline', paddingVertical: espacio.s },
});
