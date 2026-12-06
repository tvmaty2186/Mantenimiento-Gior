import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { TarjetaOrden } from '@/components/tarjeta-orden';
import { misOrdenes } from '@/lib/datos';
import { useSesion } from '@/lib/sesion';
import { colores, espacio } from '@/theme';
import { mensajeError } from '@/utils/errores';
import type { OrdenApp } from '@/utils/ordenes';

/** Mis OTs: las órdenes abiertas asignadas al técnico. Se actualiza al volver a la pantalla y tirando hacia abajo. */
export default function MisOrdenes() {
  const { sesion, empresa, empresas, elegirEmpresa, salir } = useSesion();
  const [ordenes, setOrdenes] = useState<OrdenApp[] | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    setActualizando(true);
    try {
      setOrdenes(await misOrdenes(empresa.id, sesion.user.id));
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

  return (
    <FlatList
      style={{ backgroundColor: colores.fondo }}
      contentContainerStyle={estilos.lista}
      data={ordenes ?? []}
      keyExtractor={(o) => o.id}
      refreshControl={<RefreshControl refreshing={actualizando} onRefresh={cargar} colors={[colores.marca]} />}
      ListHeaderComponent={error ? <Aviso tono="peligro">{error}</Aviso> : undefined}
      ListEmptyComponent={ordenes && !error ? <Aviso tono="info">{textos.mensajes.sinOrdenesAsignadas}</Aviso> : undefined}
      renderItem={({ item }) => (
        <TarjetaOrden orden={item} onPress={() => router.push({ pathname: '/ot/[id]', params: { id: item.id } })} />
      )}
      ItemSeparatorComponent={() => <View style={{ height: espacio.m }} />}
      ListFooterComponent={
        <View style={estilos.pie}>
          {error ? <Boton variante="secundario" onPress={cargar}>{textos.botones.reintentar}</Boton> : null}
          {empresas.length > 1 ? (
            <Boton variante="secundario" onPress={() => elegirEmpresa(null)}>{textos.botones.cambiarEmpresa}</Boton>
          ) : null}
          <Boton variante="secundario" onPress={salir}>{textos.botones.salir}</Boton>
        </View>
      }
    />
  );
}

const estilos = StyleSheet.create({
  lista: { padding: espacio.l, gap: espacio.m },
  pie: { gap: espacio.m, marginTop: espacio.xl },
});
