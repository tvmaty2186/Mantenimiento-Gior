import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { horaLatina } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { BotonDeInicio } from '@/components/boton-inicio';
import { EstadoCola } from '@/components/estado-cola';
import { useCola } from '@/lib/cola';
import { misOrdenesGuardadas } from '@/lib/datos';
import { misPermisos, resumenApp } from '@/lib/inicio';
import { marcarOEncolar } from '@/lib/marcar-visita';
import { miPerfil } from '@/lib/perfil';
import { usePermisoUbicacionSiempre } from '@/lib/seguimiento';
import { usePermisoAvisos } from '@/lib/avisos';
import { useSesion } from '@/lib/sesion';
import { posicionActual } from '@/lib/ubicacion';
import { miVisitaAbierta } from '@/lib/visitas';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { estadoConCola, visitaConCola, type VisitaAbierta } from '@/utils/cola';
import { mensajeError } from '@/utils/errores';
import { RESUMEN_VACIO, botonesInicio, cuando, fechaLarga, horarioTurno, ordenDeAhora, type ResumenApp } from '@/utils/inicio';
import { hoyArgentina } from '@/utils/materiales';
import { ESTADOS_ABIERTOS, ESTADO_ORDEN, ordenarOrdenes, type OrdenApp } from '@/utils/ordenes';

/**
 * Inicio (ADR 121): saludo y turno de hoy, Llegué / Me fui, lo que sigue y un botón por cada función que la persona
 * tiene, con una burbuja roja con lo pendiente. Se actualiza al volver y tirando hacia abajo; sin señal muestra lo
 * último guardado.
 */
export default function Inicio() {
  const { sesion, empresa } = useSesion();
  const [ordenes, setOrdenes] = useState<OrdenApp[] | null>(null);
  const [permisos, setPermisos] = useState<Set<string> | null>(null);
  const [resumen, setResumen] = useState<ResumenApp>(RESUMEN_VACIO);
  const [nombre, setNombre] = useState('');
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const { cola, pendientes } = useCola(sesion?.user.id ?? null);
  // Llegué / me fui (ADR 094): la visita abierta de la base más lo marcado sin señal.
  const { aviso } = useLocalSearchParams<{ aviso?: string }>();
  const [visitaBase, setVisitaBase] = useState<VisitaAbierta | null>(null);
  const [saliendo, setSaliendo] = useState(false);
  const [mensajeVisita, setMensajeVisita] = useState<string | null>(null);
  const visita = useMemo(() => visitaConCola(visitaBase, cola), [visitaBase, cola]);
  useEffect(() => {
    if (aviso === 'llegada') setMensajeVisita(textos.mensajes.llegadaMarcada);
    else if (aviso === 'sinSenal') setMensajeVisita(textos.mensajes.guardadoSinSenal);
  }, [aviso]);
  // Sin el permiso "Todo el tiempo" la ubicación solo se manda con la app abierta (ADR 090).
  const ubicacion = usePermisoUbicacionSiempre(empresa?.id ?? null);
  // Sin avisos no se entera de las OT asignadas (ADR 130): va primero y en rojo.
  const avisos = usePermisoAvisos(empresa?.id ?? null);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    setActualizando(true);
    try {
      const [o, p, r] = await Promise.all([
        misOrdenesGuardadas(empresa.id, sesion.user.id),
        misPermisos(empresa.id),
        resumenApp(empresa.id).catch(() => null),
      ]);
      setOrdenes(o.datos);
      setGuardadoEn(o.guardadoEn);
      setPermisos(new Set(p.datos));
      if (r) setResumen(r.datos);
      setError(null);
      miVisitaAbierta(empresa.id, sesion.user.id)
        .then((v) => setVisitaBase(v.datos))
        .catch(() => undefined);
      miPerfil(empresa.id)
        .then((x) => setNombre(x.datos.nombre))
        .catch(() => undefined);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setActualizando(false);
    }
  }, [empresa, sesion]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  // Cuando termina de mandarse lo pendiente, se vuelve a pedir a la base.
  const hayPendientes = pendientes.length > 0;
  const habia = useRef(hayPendientes);
  useEffect(() => {
    if (habia.current && !hayPendientes) void cargar();
    habia.current = hayPendientes;
  }, [hayPendientes, cargar]);

  const meFui = async () => {
    if (!empresa || !sesion || !visita) return;
    setSaliendo(true);
    setMensajeVisita(null);
    try {
      const posicion = await posicionActual();
      const enCola = await marcarOEncolar(empresa.id, sesion.user.id, {
        localId: visita.localId,
        localNombre: visita.localNombre,
        marca: 'salida',
        posicion,
      });
      if (!enCola) setVisitaBase(null);
      setMensajeVisita(enCola ? textos.mensajes.guardadoSinSenal : textos.mensajes.salidaMarcada);
    } catch (e) {
      setMensajeVisita(mensajeError(e));
    } finally {
      setSaliendo(false);
    }
  };

  // Lo hecho sin señal se ve ya (ADR 062): una OT finalizada sale de la cuenta.
  const abiertas = useMemo(
    () =>
      ordenes
        ? ordenarOrdenes(
            ordenes.map((o) => ({ ...o, estado: estadoConCola(o.id, o.estado, cola) })).filter((o) => ESTADOS_ABIERTOS.includes(o.estado)),
          )
        : [],
    [ordenes, cola],
  );
  const hoy = hoyArgentina();
  const ahora = ordenDeAhora(abiertas);
  const botones = permisos ? botonesInicio(permisos, resumen, abiertas.length) : [];
  const turno = resumen.turno_hoy;
  const filas: (typeof botones)[] = [];
  for (let i = 0; i < botones.length; i += 2) filas.push(botones.slice(i, i + 2));

  return (
    <ScrollView
      style={{ backgroundColor: colores.superficie }}
      contentContainerStyle={estilos.contenido}
      refreshControl={<RefreshControl refreshing={actualizando} onRefresh={cargar} colors={[colores.marca]} />}
    >
      {/* Saludo, fecha y turno de hoy */}
      <View style={estilos.saludo}>
        <Text style={estilos.hola} accessibilityRole="header">
          {nombre ? textos.inicio.hola.replace('{nombre}', nombre) : textos.titulos.appTecnicos}
        </Text>
        <Text style={estilos.fecha}>{fechaLarga(hoy)}</Text>
        {permisos?.has('turnos.ver') ? (
          <View style={estilos.turno}>
            <View style={[estilos.puntoTurno, { backgroundColor: turno?.color ?? colores.borde }]} />
            <Text style={estilos.textoTurno} numberOfLines={1}>
              {turno ? `${textos.inicio.hoy}: ${turno.nombre}${horarioTurno(turno) ? ` · ${horarioTurno(turno)}` : ''}` : textos.inicio.sinTurnoHoy}
            </Text>
          </View>
        ) : null}
      </View>

      {sesion ? <EstadoCola usuarioId={sesion.user.id} guardadoEn={guardadoEn} /> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {mensajeVisita ? <Aviso tono="info">{mensajeVisita}</Aviso> : null}
      {avisos.apagados ? (
        <>
          <Aviso tono="peligro">{textos.mensajes.avisosApagadosOt}</Aviso>
          <Boton onPress={() => void avisos.activar()}>{textos.botones.activarAvisos}</Boton>
        </>
      ) : avisos.ofrecerNoMolestar ? (
        <>
          <Aviso tono="alerta">{textos.mensajes.alarmaNoMolestar}</Aviso>
          <Boton variante="secundario" onPress={() => void avisos.permitirNoMolestar()}>
            {textos.botones.permitirNoMolestar}
          </Boton>
        </>
      ) : null}
      {ubicacion.falta ? (
        <>
          <Aviso tono="alerta">{textos.mensajes.ubicacionSiempre}</Aviso>
          <Boton onPress={() => void ubicacion.pedir()}>{textos.botones.permitirUbicacion}</Boton>
        </>
      ) : null}

      {/* Llegué / Me fui: la acción principal del día */}
      {visita ? (
        <View style={estilos.enLocal}>
          <MaterialIcons name="place" size={28} color={colores.exito} />
          <View style={{ flex: 1 }}>
            <Text style={estilos.enLocalTitulo} numberOfLines={2}>
              {visita.localNombre}
            </Text>
            <Text style={estilos.enLocalDesde}>{`${textos.mensajes.estasEnLocal} (${horaLatina(visita.desde)})`}</Text>
          </View>
          <Boton variante="secundario" cargando={saliendo} onPress={() => void meFui()}>
            {textos.botones.meFui}
          </Boton>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={textos.botones.llegue}
          onPress={() => router.push('/visita')}
          style={({ pressed }) => [estilos.llegue, pressed && { opacity: 0.85 }]}
        >
          <MaterialIcons name="place" size={26} color={colores.sobreMarca} />
          <Text style={estilos.textoLlegue} numberOfLines={1}>
            {textos.botones.llegue}
          </Text>
        </Pressable>
      )}

      {/* Lo que sigue: la OT en curso o la próxima */}
      {ahora ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${textos.inicio.ahora}: ${ahora.titulo}, ${ahora.local}`}
          onPress={() => router.push({ pathname: '/ot/[id]', params: { id: ahora.id } })}
          style={({ pressed }) => [estilos.ahora, pressed && { backgroundColor: colores.marcaSuave }]}
        >
          <View style={estilos.ahoraArriba}>
            <Text style={estilos.ahoraEtiqueta}>{textos.inicio.ahora}</Text>
            <Text style={estilos.ahoraCuando}>{cuando(ahora.programadaPara ?? ahora.venceEn, hoy) || ESTADO_ORDEN[ahora.estado].texto}</Text>
          </View>
          <Text style={estilos.ahoraTitulo} numberOfLines={2}>
            {ahora.titulo}
          </Text>
          <Text style={estilos.ahoraLocal} numberOfLines={1}>
            {ahora.local}
          </Text>
          <View style={estilos.ahoraBoton}>
            <Text style={estilos.ahoraTextoBoton}>{ahora.estado === 'en_curso' ? textos.inicio.seguirOt : textos.inicio.verOt}</Text>
            <MaterialIcons name="arrow-forward" size={20} color={colores.marca} />
          </View>
        </Pressable>
      ) : null}

      {/* Un botón por función, con la burbuja roja de lo pendiente */}
      <View style={estilos.grilla}>
        {filas.map((fila) => (
          <View key={fila[0]!.ruta} style={estilos.fila}>
            {fila.map((b) => (
              <BotonDeInicio key={b.ruta} boton={b} onPress={() => router.push(b.ruta)} />
            ))}
            {fila.length === 1 ? <View style={{ flex: 1 }} /> : null}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  contenido: { padding: espacio.l, gap: espacio.l, paddingBottom: espacio.xl * 2 },
  saludo: { gap: espacio.s },
  hola: { fontSize: letra.titulo, fontWeight: '800', color: colores.texto },
  fecha: { fontSize: letra.base, color: colores.texto2 },
  turno: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: colores.fondo,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colores.borde,
    paddingHorizontal: espacio.l - 4,
    paddingVertical: espacio.s + 2,
    marginTop: espacio.s,
  },
  puntoTurno: { width: 12, height: 12, borderRadius: 6 },
  textoTurno: { fontSize: letra.chica + 1, fontWeight: '600', color: colores.texto, flexShrink: 1 },
  llegue: {
    minHeight: 56,
    borderRadius: 12,
    backgroundColor: colores.marca,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacio.m,
    paddingHorizontal: 20,
  },
  textoLlegue: { color: colores.sobreMarca, fontSize: letra.grande - 2, fontWeight: '700' },
  enLocal: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: colores.exitoSuave,
    borderColor: colores.exito,
    borderWidth: 1,
    borderRadius: 12,
    padding: espacio.l,
    minHeight: ALTO_TACTIL,
  },
  enLocalTitulo: { fontSize: letra.base + 1, fontWeight: '700', color: colores.texto },
  enLocalDesde: { fontSize: letra.chica, color: colores.exito },
  ahora: {
    backgroundColor: colores.fondo,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colores.marca,
    padding: espacio.l,
    gap: espacio.s,
  },
  ahoraArriba: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: espacio.m },
  ahoraEtiqueta: { fontSize: letra.chica, fontWeight: '700', color: colores.marca },
  ahoraCuando: { fontSize: letra.chica, fontWeight: '600', color: colores.texto },
  ahoraTitulo: { fontSize: letra.grande, fontWeight: '800', color: colores.texto },
  ahoraLocal: { fontSize: letra.base, color: colores.texto2 },
  ahoraBoton: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, marginTop: espacio.s, minHeight: 32 },
  ahoraTextoBoton: { fontSize: letra.base, fontWeight: '700', color: colores.marca },
  grilla: { gap: espacio.m + 4 },
  fila: { flexDirection: 'row', gap: espacio.m + 4 },
});
