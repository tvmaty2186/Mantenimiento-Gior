import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import type { EstadoMiCuadrilla } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Pantalla } from '@/components/pantalla';
import { armarCuadrilla, miCuadrilla, sumarACuadrilla } from '@/lib/cuadrillas';
import { useSesion } from '@/lib/sesion';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';

/** Elegir con quién trabaja hoy (ADR 154). Con `sumar`, agrega gente a su cuadrilla; si no, arma otra o pide sumarse. */
export default function ElegirCuadrilla() {
  const { sumar } = useLocalSearchParams<{ sumar?: string }>();
  const { sesion, empresa } = useSesion();
  const [datos, setDatos] = useState<EstadoMiCuadrilla | null>(null);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [buscar, setBuscar] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!empresa || !sesion) return;
      miCuadrilla(empresa.id, sesion.user.id)
        .then((r) => setDatos(r.datos))
        .catch((e) => setError(mensajeError(e)));
    }, [empresa, sesion]),
  );

  // Al sumar, los que ya están en mi cuadrilla no aparecen.
  const lista = useMemo(() => {
    const ya = new Set(datos?.cuadrillas.find((c) => c.cuadrillaId === sumar)?.integrantes.filter((i) => i.hasta === null).map((i) => i.usuarioId));
    const b = buscar.trim().toLowerCase();
    return (datos?.companeros ?? []).filter((c) => !ya.has(c.id) && c.nombre.toLowerCase().includes(b));
  }, [datos, sumar, buscar]);

  async function enviar() {
    if (!empresa) return;
    if (elegidos.length === 0) {
      setError(textos.mensajes.elegiCompanero);
      return;
    }
    setEnviando(true);
    try {
      if (sumar) await sumarACuadrilla(sumar, elegidos);
      else await armarCuadrilla(empresa.id, elegidos);
      router.back();
    } catch (e) {
      setError(mensajeError(e));
      setEnviando(false);
    }
  }

  return (
    <Pantalla>
      <Text style={estilos.ayuda}>{textos.ayudas.elegirCompanero}</Text>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {(datos?.companeros.length ?? 0) > 6 ? <Campo etiqueta={textos.etiquetas.buscarCompanero} value={buscar} onChangeText={setBuscar} /> : null}
      {datos && lista.length === 0 ? <Text style={estilos.ayuda}>{textos.mensajes.sinCompaneros}</Text> : null}
      <View style={{ gap: espacio.m }}>
        {lista.map((c) => {
          const si = elegidos.includes(c.id);
          return (
            <Pressable
              key={c.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: si }}
              accessibilityLabel={c.nombre}
              onPress={() => setElegidos((x) => (si ? x.filter((y) => y !== c.id) : [...x, c.id]))}
              style={[estilos.opcion, si && estilos.elegida]}
            >
              <MaterialIcons name={si ? 'check-circle' : 'radio-button-unchecked'} size={28} color={si ? colores.marca : colores.bordeCampo} />
              <View style={{ flex: 1 }}>
                <Text style={estilos.nombre}>{c.nombre}</Text>
                {c.cuadrilla !== null ? <Text style={estilos.donde}>{textos.etiquetas.estaEnCuadrilla.replace('{n}', String(c.cuadrilla))}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
      <Boton cargando={enviando} deshabilitado={elegidos.length === 0} onPress={() => void enviar()}>
        {textos.botones.pedirCuadrilla}
      </Boton>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  ayuda: { fontSize: letra.base, color: colores.texto2, lineHeight: 24 },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m + 4,
    minHeight: ALTO_TACTIL + 12,
    paddingHorizontal: espacio.m + 4,
    paddingVertical: espacio.m,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 12,
    backgroundColor: colores.fondo,
  },
  elegida: { borderColor: colores.marca, borderWidth: 2, backgroundColor: colores.marcaSuave },
  nombre: { fontSize: letra.base + 1, fontWeight: '700', color: colores.texto },
  donde: { fontSize: letra.chica, color: colores.texto2 },
});
