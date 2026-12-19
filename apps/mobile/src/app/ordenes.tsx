import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { TarjetaOrden } from '@/components/tarjeta-orden';
import { EstadoCola } from '@/components/estado-cola';
import { useCola } from '@/lib/cola';
import { misOrdenesGuardadas } from '@/lib/datos';
import { useSesion } from '@/lib/sesion';
import { colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { estadoConCola } from '@/utils/cola';
import { agruparOrdenes, type GrupoOrden } from '@/utils/inicio';
import { hoyArgentina } from '@/utils/materiales';
import { ESTADOS_ABIERTOS, ordenarOrdenes, type OrdenApp } from '@/utils/ordenes';

const TITULO_GRUPO: Record<GrupoOrden, string> = {
  ahora: textos.inicio.grupoAhora,
  hoy: textos.inicio.grupoHoy,
  proximas: textos.inicio.grupoProximas,
  pausadas: textos.inicio.grupoPausadas,
};

/**
 * Mis OT: las órdenes abiertas asignadas, agrupadas en En curso, Para hoy, Próximas y Pausadas (ADR 121).
 * Se actualiza al volver a la pantalla y tirando hacia abajo.
 */
export default function MisOrdenes() {
  const { sesion, empresa } = useSesion();
  const [ordenes, setOrdenes] = useState<OrdenApp[] | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const { cola, pendientes } = useCola(sesion?.user.id ?? null);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    setActualizando(true);
    try {
      const r = await misOrdenesGuardadas(empresa.id, sesion.user.id);
      setOrdenes(r.datos);
      setGuardadoEn(r.guardadoEn);
      setError(null);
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

  const hoy = hoyArgentina();
  const secciones = useMemo(
    () => agruparOrdenes(visibles, hoy).map((g) => ({ titulo: TITULO_GRUPO[g.grupo], data: g.ordenes })),
    [visibles, hoy],
  );

  return (
    <SectionList
      style={{ backgroundColor: colores.superficie }}
      contentContainerStyle={estilos.lista}
      sections={secciones}
      keyExtractor={(o) => o.id}
      stickySectionHeadersEnabled={false}
      refreshControl={<RefreshControl refreshing={actualizando} onRefresh={cargar} colors={[colores.marca]} />}
      ListHeaderComponent={
        <View style={estilos.cabecera}>
          {sesion ? <EstadoCola usuarioId={sesion.user.id} guardadoEn={guardadoEn} /> : null}
          {error ? <Aviso tono="peligro">{error}</Aviso> : null}
        </View>
      }
      renderSectionHeader={({ section }) => (
        <Text accessibilityRole="header" style={estilos.grupo}>{`${section.titulo} · ${section.data.length}`}</Text>
      )}
      ListEmptyComponent={ordenes && !error ? <Aviso tono="info">{textos.mensajes.sinOrdenesAsignadas}</Aviso> : undefined}
      renderItem={({ item }) => (
        <TarjetaOrden orden={item} hoy={hoy} onPress={() => router.push({ pathname: '/ot/[id]', params: { id: item.id } })} />
      )}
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
  lista: { padding: espacio.l, paddingBottom: espacio.xl * 2 },
  pie: { gap: espacio.m, marginTop: espacio.xl },
  cabecera: { gap: espacio.m },
  grupo: { fontSize: letra.base, fontWeight: '700', color: colores.texto2, marginTop: espacio.l, marginBottom: espacio.m },
});
