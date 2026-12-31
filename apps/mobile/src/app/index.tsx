import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { AVISO_UBICACION, horaLatina } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { BotonDeInicio } from '@/components/boton-inicio';
import { TarjetaCuadrilla } from '@/components/tarjeta-cuadrilla';
import { EstadoCola } from '@/components/estado-cola';
import { useCola } from '@/lib/cola';
import { misOrdenesGuardadas } from '@/lib/datos';
import { misPermisos, resumenApp } from '@/lib/inicio';
import { miPerfil } from '@/lib/perfil';
import { useConfirmar } from '@/components/confirmar';
import { usePermisoUbicacionSiempre } from '@/lib/seguimiento';
import { usePermisoAvisos } from '@/lib/avisos';
import { useSesion } from '@/lib/sesion';
import { miVisitaAbierta } from '@/lib/visitas';
import { ALTO_PRINCIPAL, ALTO_TACTIL, SEPARACION_BOTONES, colores, espacio, letra } from '@/theme';
import { estadoConCola, visitaConCola, type VisitaAbierta } from '@/utils/cola';
import { mensajeError } from '@/utils/errores';
import { RESUMEN_VACIO, botonesInicio, cuando, fechaLarga, horarioTurno, ordenDeAhora, type ResumenApp } from '@/utils/inicio';
import { hoyArgentina } from '@/utils/materiales';
import { ESTADOS_ABIERTOS, ESTADO_ORDEN, atrasoOrden, grupoDeOrden, ordenarOrdenes, textoAtraso, type OrdenApp } from '@/utils/ordenes';
import { EtiquetaAtraso } from '@/components/tarjeta-orden';
import type { BotonInicio } from '@/utils/inicio';

/**
 * Inicio (ADR 121): saludo y turno de hoy, en qué local está (ADR 145), lo que sigue y un botón por cada función que la persona
 * tiene, con una burbuja roja con lo pendiente. Se actualiza al volver y tirando hacia abajo; sin señal muestra lo
 * último guardado.
 */
export default function Inicio() {
  // ADR 188: lo último de la lista queda arriba de la barra de navegación de Android.
  const insets = useSafeAreaInsets();
  const { sesion, empresa } = useSesion();
  const [ordenes, setOrdenes] = useState<OrdenApp[] | null>(null);
  const [permisos, setPermisos] = useState<Set<string> | null>(null);
  const [resumen, setResumen] = useState<ResumenApp>(RESUMEN_VACIO);
  const [nombre, setNombre] = useState('');
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const { cola, pendientes } = useCola(sesion?.user.id ?? null);
  // En qué local está (ADR 145: lo marca el sistema con el GPS; lo marcado a mano sin señal todavía cuenta).
  const [visitaBase, setVisitaBase] = useState<VisitaAbierta | null>(null);
  const visita = useMemo(() => visitaConCola(visitaBase, cola), [visitaBase, cola]);
  // Sin el permiso "Todo el tiempo" la ubicación solo se manda con la app abierta (ADR 090).
  const ubicacion = usePermisoUbicacionSiempre(empresa?.id ?? null);
  // Antes del cartel del celular se dice qué se recopila y para qué, y se acepta acá (lo exige Google Play, ADR 201).
  const [dialogo, confirmar] = useConfirmar();
  const pedirUbicacion = async () => {
    const acepta = await confirmar({
      titulo: textos.titulos.avisoUbicacion,
      texto: AVISO_UBICACION.join('\n\n'),
      si: textos.botones.aceptoTerminos,
      no: textos.botones.ahoraNo,
    });
    if (acepta) await ubicacion.pedir();
  };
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
  const atrasoAhora = ahora ? atrasoOrden(ahora) : null;
  // Si hay más para hoy (atrasadas, urgentes, programadas para hoy), también se ven, cortas, debajo (ADR 180).
  const tambienHoy = abiertas.filter((o) => o !== ahora && grupoDeOrden(o) <= 4).slice(0, 3);
  const masHoy = abiertas.filter((o) => o !== ahora && grupoDeOrden(o) <= 4).length - tambienHoy.length;
  const atrasadas = abiertas.filter((o) => atrasoOrden(o)).length;
  const botones = permisos ? botonesInicio(permisos, resumen, abiertas.length, atrasadas) : [];
  const turno = resumen.turno_hoy;
  const enFilas = (lista: BotonInicio[]) => {
    const filas: BotonInicio[][] = [];
    for (let i = 0; i < lista.length; i += 2) filas.push(lista.slice(i, i + 2));
    return filas;
  };
  const grupos = [
    { titulo: textos.tecnicos.miTrabajo, filas: enFilas(botones.filter((b) => b.grupo === 'trabajo')) },
    { titulo: textos.tecnicos.misCosas, filas: enFilas(botones.filter((b) => b.grupo === 'cosas')) },
  ].filter((g) => g.filas.length > 0);
  const abrirOt = (o: OrdenApp) => router.push({ pathname: '/ot/[id]', params: { id: o.id } });

  return (
    <ScrollView
      style={{ backgroundColor: colores.superficie }}
      contentContainerStyle={[estilos.contenido, { paddingBottom: espacio.xl + insets.bottom }]}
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
      {dialogo}
      {ubicacion.falta ? (
        <>
          <Aviso tono="alerta">{textos.mensajes.ubicacionSiempre}</Aviso>
          <Boton onPress={() => void pedirUbicacion()}>{textos.botones.permitirUbicacion}</Boton>
        </>
      ) : null}

      {/* Dónde está ahora: lo marca el sistema solo con el GPS (ADR 145) */}
      {visita ? (
        <View style={estilos.enLocal} accessibilityRole="summary">
          <MaterialIcons name="place" size={28} color={colores.exito} />
          <Text style={estilos.enLocalTitulo} numberOfLines={2}>
            {textos.tecnicos.estasEnDesde.replace('{local}', visita.localNombre).replace('{hora}', horaLatina(visita.desde))}
          </Text>
        </View>
      ) : null}

      {/* Con quién trabaja hoy (ADR 154) */}
      <TarjetaCuadrilla />

      {/* Lo que sigue: la OT en curso; si no, la vencida o atrasada; si no, la urgente de hoy (ADR 180) */}
      {ahora ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[textos.inicio.ahora, ahora.titulo, ahora.local, atrasoAhora ? textoAtraso(atrasoAhora) : ''].filter(Boolean).join(', ')}
          onPress={() => abrirOt(ahora)}
          style={({ pressed }) => [estilos.ahora, atrasoAhora && estilos.ahoraAtrasada, pressed && { backgroundColor: colores.marcaSuave }]}
        >
          <View style={estilos.ahoraArriba}>
            <Text style={[estilos.ahoraEtiqueta, atrasoAhora && { color: colores.peligro }]}>{textos.inicio.ahora}</Text>
            <Text style={estilos.ahoraCuando}>{cuando(ahora.programadaPara ?? ahora.venceEn, hoy) || ESTADO_ORDEN[ahora.estado].texto}</Text>
          </View>
          {atrasoAhora ? <EtiquetaAtraso texto={textoAtraso(atrasoAhora)} /> : null}
          <Text style={estilos.ahoraTitulo} numberOfLines={2}>
            {ahora.titulo}
          </Text>
          <Text style={estilos.ahoraLocal} numberOfLines={1}>
            {ahora.local}
          </Text>
          <View style={estilos.ahoraBoton}>
            <Text style={estilos.ahoraTextoBoton}>{ahora.estado === 'en_curso' ? textos.inicio.seguirOt : textos.inicio.verOt}</Text>
            <MaterialIcons name="arrow-forward" size={22} color={colores.sobreMarca} />
          </View>
        </Pressable>
      ) : null}
      {tambienHoy.length ? (
        <View style={estilos.hoy}>
          <Text style={estilos.tituloGrupo} accessibilityRole="header">
            {textos.tecnicos.tambienHoy}
          </Text>
          {tambienHoy.map((o) => {
            const a = atrasoOrden(o);
            return (
              <Pressable
                key={o.id}
                accessibilityRole="button"
                accessibilityLabel={[o.titulo, o.local, a ? textoAtraso(a) : cuando(o.programadaPara ?? o.venceEn, hoy)].filter(Boolean).join(', ')}
                onPress={() => abrirOt(o)}
                style={({ pressed }) => [estilos.filaHoy, a && estilos.filaAtrasada, pressed && { backgroundColor: colores.marcaSuave }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={estilos.filaTitulo} numberOfLines={1}>
                    {o.titulo}
                  </Text>
                  <Text style={estilos.filaLocal} numberOfLines={1}>
                    {[o.local, cuando(o.programadaPara ?? o.venceEn, hoy)].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                {a ? <EtiquetaAtraso texto={textoAtraso(a)} /> : null}
                <MaterialIcons name="chevron-right" size={26} color={colores.texto} />
              </Pressable>
            );
          })}
          {masHoy > 0 ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/almanaque')} style={estilos.verTodas}>
              <Text style={estilos.ahoraTextoEnlace}>{textos.tecnicos.verTodasMisOt.replace('{n}', String(masHoy))}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Un botón por función, en dos grupos: Mi trabajo y Mis cosas (ADR 180) */}
      {grupos.map((g) => (
        <View key={g.titulo} style={estilos.grilla}>
          <Text style={estilos.tituloGrupo} accessibilityRole="header">
            {g.titulo}
          </Text>
          {g.filas.map((fila) => (
            <View key={fila[0]!.ruta} style={estilos.fila}>
              {fila.map((b) => (
                <BotonDeInicio key={b.ruta} boton={b} onPress={() => router.push(b.ruta)} />
              ))}
              {fila.length === 1 ? <View style={{ flex: 1 }} /> : null}
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  contenido: { padding: espacio.l, gap: espacio.l, paddingBottom: espacio.xl * 2 },
  saludo: { gap: espacio.s },
  hola: { fontSize: letra.grande + 2, fontWeight: '800', color: colores.texto },
  fecha: { fontSize: letra.base, color: colores.texto },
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
  enLocal: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: colores.exitoSuave,
    borderColor: colores.exito,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: espacio.l,
    paddingVertical: espacio.m,
    minHeight: ALTO_TACTIL,
  },
  enLocalTitulo: { flex: 1, fontSize: letra.base, fontWeight: '700', color: colores.texto },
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
  ahoraLocal: { fontSize: letra.base, color: colores.texto },
  ahoraAtrasada: { borderColor: colores.peligro, borderWidth: 3 },
  ahoraBoton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: espacio.s, marginTop: espacio.m,
    minHeight: ALTO_PRINCIPAL, borderRadius: 8, backgroundColor: colores.marca,
  },
  ahoraTextoBoton: { fontSize: letra.base + 2, fontWeight: '700', color: colores.sobreMarca },
  ahoraTextoEnlace: { fontSize: letra.base, fontWeight: '700', color: colores.marca },
  hoy: { gap: espacio.m },
  filaHoy: {
    flexDirection: 'row', alignItems: 'center', gap: espacio.m, minHeight: ALTO_PRINCIPAL, paddingHorizontal: espacio.l, paddingVertical: espacio.m,
    backgroundColor: colores.fondo, borderRadius: 12, borderWidth: 1, borderColor: colores.borde,
  },
  filaAtrasada: { borderColor: colores.peligro, borderWidth: 2 },
  filaTitulo: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  filaLocal: { fontSize: letra.chica, color: colores.texto },
  verTodas: { minHeight: ALTO_TACTIL, justifyContent: 'center', alignSelf: 'flex-start' },
  tituloGrupo: { fontSize: letra.base, fontWeight: '800', color: colores.texto, marginTop: espacio.s },
  grilla: { gap: SEPARACION_BOTONES },
  fila: { flexDirection: 'row', gap: SEPARACION_BOTONES },
});
