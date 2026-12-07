import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Actualizaciones } from '@/components/actualizaciones';
import { TarjetaOrden } from '@/components/tarjeta-orden';
import { EstadoCola } from '@/components/estado-cola';
import { useCola } from '@/lib/cola';
import { misAuditorias } from '@/lib/auditorias';
import { misOrdenesGuardadas } from '@/lib/datos';
import { useSesion } from '@/lib/sesion';
import { colores, espacio } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { estadoConCola } from '@/utils/cola';
import { ESTADOS_ABIERTOS, ordenarOrdenes, type OrdenApp } from '@/utils/ordenes';

/** Mis OTs: las órdenes abiertas asignadas al técnico. Se actualiza al volver a la pantalla y tirando hacia abajo. */
export default function MisOrdenes() {
  const { sesion, empresa, empresas, elegirEmpresa, salir } = useSesion();
  const [ordenes, setOrdenes] = useState<OrdenApp[] | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [auditoriasPendientes, setAuditoriasPendientes] = useState(0);
  const { cola, pendientes } = useCola(sesion?.user.id ?? null);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    setActualizando(true);
    try {
      const r = await misOrdenesGuardadas(empresa.id, sesion.user.id);
      setOrdenes(r.datos);
      setGuardadoEn(r.guardadoEn);
      setError(null);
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
          <Boton variante="secundario" onPress={() => router.push('/auditorias')}>
            {textos.botones.auditorias}
          </Boton>
          {empresas.length > 1 ? (
            <Boton variante="secundario" onPress={() => elegirEmpresa(null)}>
              {textos.botones.cambiarEmpresa}
            </Boton>
          ) : null}
          <Boton variante="secundario" onPress={salir}>
            {textos.botones.salir}
          </Boton>
          <Actualizaciones />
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
