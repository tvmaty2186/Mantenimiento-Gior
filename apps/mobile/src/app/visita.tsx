import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Pantalla } from '@/components/pantalla';
import { marcarOEncolar } from '@/lib/marcar-visita';
import { useSesion } from '@/lib/sesion';
import { posicionActual, type Posicion } from '@/lib/ubicacion';
import { localesParaVisita } from '@/lib/visitas';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { CERCA_DEL_LOCAL_M, filtrarLocales, localesPorCercania, metros, type LocalConDistancia, type LocalParaVisita } from '@/utils/visitas';

/** Llegué a un local (ADR 094): toma la ubicación, muestra los locales de más cerca a más lejos y marca la llegada. */
export default function Visita() {
  const { sesion, empresa } = useSesion();
  const [posicion, setPosicion] = useState<Posicion | null>(null);
  const [locales, setLocales] = useState<LocalParaVisita[] | null>(null);
  const [buscar, setBuscar] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [marcando, setMarcando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa) return;
    setError(null);
    try {
      const [p, l] = await Promise.all([posicionActual(), localesParaVisita(empresa.id)]);
      setPosicion(p);
      setLocales(l.datos);
    } catch (e) {
      setError(mensajeError(e));
    }
  }, [empresa]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const ordenados = useMemo<LocalConDistancia[]>(
    () => (locales && posicion ? filtrarLocales(localesPorCercania(locales, posicion.lat, posicion.lng), buscar) : []),
    [locales, posicion, buscar],
  );

  const marcar = async (l: LocalConDistancia) => {
    if (!empresa || !sesion || !posicion) return;
    setMarcando(l.id);
    setError(null);
    try {
      // La posición se vuelve a tomar al tocar: es la del momento de la llegada.
      const ahora = await posicionActual().catch(() => posicion);
      const enCola = await marcarOEncolar(empresa.id, sesion.user.id, { localId: l.id, localNombre: l.nombre, marca: 'llegada', posicion: ahora });
      router.replace({ pathname: '/', params: { aviso: enCola ? 'sinSenal' : 'llegada' } });
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setMarcando(null);
    }
  };

  if (!posicion || !locales) {
    return (
      <Pantalla>
        {error ? (
          <>
            <Aviso tono="peligro">{error}</Aviso>
            <Boton variante="secundario" onPress={cargar}>
              {textos.botones.reintentar}
            </Boton>
          </>
        ) : (
          <View style={estilos.cargando}>
            <ActivityIndicator size="large" color={colores.marca} />
            <Text style={estilos.texto2}>{textos.mensajes.buscandoUbicacion}</Text>
          </View>
        )}
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <Text style={estilos.texto}>{textos.mensajes.elegiElLocal}</Text>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      <Campo etiqueta={textos.etiquetas.buscar} value={buscar} onChangeText={setBuscar} autoCorrect={false} />
      {ordenados.length === 0 ? <Aviso tono="info">{textos.mensajes.sinLocalesCerca}</Aviso> : null}
      {ordenados.map((l) => {
        const cerca = l.distanciaM !== null && l.distanciaM <= CERCA_DEL_LOCAL_M;
        return (
          <Pressable
            key={l.id}
            accessibilityRole="button"
            accessibilityLabel={`${textos.botones.marcarLlegada}: ${l.nombre}`}
            disabled={marcando !== null}
            onPress={() => void marcar(l)}
            style={[estilos.local, cerca && estilos.localCerca]}
          >
            <View style={{ flex: 1 }}>
              <Text style={estilos.nombre}>{l.nombre}</Text>
              {l.direccion ? <Text style={estilos.texto2}>{l.direccion}</Text> : null}
            </View>
            {marcando === l.id ? (
              <ActivityIndicator color={colores.marca} />
            ) : l.distanciaM !== null ? (
              <Text style={[estilos.distancia, cerca && { color: colores.exito }]}>{metros(l.distanciaM)}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  cargando: { alignItems: 'center', gap: espacio.m, paddingVertical: espacio.xl },
  texto: { fontSize: letra.base, color: colores.texto },
  texto2: { fontSize: letra.chica, color: colores.texto2 },
  local: {
    minHeight: ALTO_TACTIL,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    padding: espacio.l,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    backgroundColor: colores.fondo,
  },
  localCerca: { borderColor: colores.exito, backgroundColor: colores.exitoSuave },
  nombre: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  distancia: { fontSize: letra.base, fontWeight: '700', color: colores.texto2 },
});
