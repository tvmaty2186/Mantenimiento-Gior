import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { horaLatina } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { TarjetaOrden } from '@/components/tarjeta-orden';
import { EstadoCola } from '@/components/estado-cola';
import { useCola } from '@/lib/cola';
import { misAuditorias } from '@/lib/auditorias';
import { misOrdenesGuardadas } from '@/lib/datos';
import { marcarOEncolar } from '@/lib/marcar-visita';
import { useSesion } from '@/lib/sesion';
import { posicionActual } from '@/lib/ubicacion';
import { miVisitaAbierta } from '@/lib/visitas';
import { usePermisoUbicacionSiempre } from '@/lib/seguimiento';
import { colores, espacio } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { estadoConCola, visitaConCola, type VisitaAbierta } from '@/utils/cola';
import { ESTADOS_ABIERTOS, ordenarOrdenes, type OrdenApp } from '@/utils/ordenes';

/** Mis OTs: las órdenes abiertas asignadas al técnico. Se actualiza al volver a la pantalla y tirando hacia abajo. */
export default function MisOrdenes() {
  const { sesion, empresa } = useSesion();
  const [ordenes, setOrdenes] = useState<OrdenApp[] | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [auditoriasPendientes, setAuditoriasPendientes] = useState(0);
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

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    setActualizando(true);
    try {
      const r = await misOrdenesGuardadas(empresa.id, sesion.user.id);
      setOrdenes(r.datos);
      setGuardadoEn(r.guardadoEn);
      setError(null);
      miVisitaAbierta(empresa.id, sesion.user.id)
        .then((v) => setVisitaBase(v.datos))
        .catch(() => undefined);
      // Auditorías de herramientas por responder (ADR 063). Sin señal no se cuentan.
      misAuditorias(empresa.id, sesion.user.id)
        .then((l) => setAuditoriasPendientes(l.filter((a) => a.estado === 'pendiente').length))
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

  // Lo hecho sin señal se ve ya (ADR 062): una OT finalizada sale de la lista.
  const visibles = useMemo(
    () =>
      ordenes
        ? ordenarOrdenes(
            ordenes.map((o) => ({ ...o, estado: estadoConCola(o.id, o.estado, cola) })).filter((o) => ESTADOS_ABIERTOS.includes(o.estado)),
          )
        : [],
    [ordenes, cola],
  );

  return (
    <FlatList
      style={{ backgroundColor: colores.fondo }}
      contentContainerStyle={estilos.lista}
      data={visibles}
      keyExtractor={(o) => o.id}
      refreshControl={<RefreshControl refreshing={actualizando} onRefresh={cargar} colors={[colores.marca]} />}
      ListHeaderComponent={
        <View style={estilos.cabecera}>
          {sesion ? <EstadoCola usuarioId={sesion.user.id} guardadoEn={guardadoEn} /> : null}
          {error ? <Aviso tono="peligro">{error}</Aviso> : null}
          {mensajeVisita ? <Aviso tono="info">{mensajeVisita}</Aviso> : null}
          {visita ? (
            <>
              <Aviso tono="exito">{`${textos.mensajes.estasEnLocal} ${visita.localNombre} (${horaLatina(visita.desde)}).`}</Aviso>
              <Boton variante="secundario" cargando={saliendo} onPress={() => void meFui()}>
                {textos.botones.meFui}
              </Boton>
            </>
          ) : (
            <Boton variante="secundario" onPress={() => router.push('/visita')}>
              {textos.botones.llegue}
            </Boton>
          )}
          {ubicacion.falta ? (
            <>
              <Aviso tono="alerta">{textos.mensajes.ubicacionSiempre}</Aviso>
              <Boton onPress={() => void ubicacion.pedir()}>{textos.botones.permitirUbicacion}</Boton>
            </>
          ) : null}
          {auditoriasPendientes ? (
            <>
              <Aviso tono="alerta">{`${textos.mensajes.audTenesPendientes} ${auditoriasPendientes}`}</Aviso>
              <Boton onPress={() => router.push('/auditorias')}>{textos.botones.auditorias}</Boton>
            </>
          ) : null}
        </View>
      }
      ListEmptyComponent={ordenes && !error ? <Aviso tono="info">{textos.mensajes.sinOrdenesAsignadas}</Aviso> : undefined}
      renderItem={({ item }) => <TarjetaOrden orden={item} onPress={() => router.push({ pathname: '/ot/[id]', params: { id: item.id } })} />}
      ItemSeparatorComponent={() => <View style={{ height: espacio.m }} />}
      ListFooterComponent={
        <View style={estilos.pie}>
          {error ? (
            <Boton variante="secundario" onPress={cargar}>
              {textos.botones.reintentar}
            </Boton>
          ) : null}
        </View>
      }
    />
  );
}

const estilos = StyleSheet.create({
  lista: { padding: espacio.l, gap: espacio.m },
  pie: { gap: espacio.m, marginTop: espacio.xl },
  cabecera: { gap: espacio.m },
});
