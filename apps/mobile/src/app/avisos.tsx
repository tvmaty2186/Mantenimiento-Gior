import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { actualizarSinLeer, misAvisos, type AvisoApp } from '@/lib/notificaciones';
import { useSesion } from '@/lib/sesion';
import { colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { fechaHora } from '@/utils/fechas';

/** Bandeja de avisos: los sin leer resaltados; tocar uno lo abre para confirmar la lectura (ADR 066). */
export default function Avisos() {
  const { empresa } = useSesion();
  const [lista, setLista] = useState<AvisoApp[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa) return;
    try {
      setLista(await misAvisos(empresa.id));
      setError(null);
      void actualizarSinLeer();
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.sinConexion : mensajeError(e));
    }
  }, [empresa]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  return (
    <Pantalla>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {error ? (
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      ) : null}
      {lista && lista.length === 0 ? <Aviso tono="info">{textos.mensajes.sinAvisos}</Aviso> : null}
      {(lista ?? []).map((a) => {
        const nuevo = !a.leida_en;
        return (
          <Pressable
            key={a.id}
            accessibilityRole="button"
            accessibilityLabel={`${a.titulo}${nuevo ? `, ${textos.estados.sinLeer}` : ''}`}
            onPress={() => router.push({ pathname: '/aviso/[id]', params: { id: a.id } })}
            style={({ pressed }) => [estilos.tarjeta, nuevo && estilos.nuevo, pressed && { backgroundColor: colores.marcaSuave }]}
          >
            <Text numberOfLines={2} style={[estilos.titulo, nuevo && { fontWeight: '700' }]}>
              {a.titulo}
            </Text>
            <View style={estilos.fila}>
              {nuevo ? <Insignia tono="alerta" texto={textos.estados.sinLeer} /> : null}
              <Text style={estilos.fecha}>{fechaHora(a.creado_en)}</Text>
            </View>
          </Pressable>
        );
      })}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.l, gap: espacio.s, backgroundColor: colores.fondo },
  nuevo: { borderLeftWidth: 4, borderLeftColor: colores.marca },
  titulo: { fontSize: letra.base, color: colores.texto },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m },
  fecha: { fontSize: letra.chica, color: colores.texto2 },
});
