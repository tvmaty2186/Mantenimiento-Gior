import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { aMiCargo, type HerramientaACargo } from '@/lib/materiales';
import { useSesion } from '@/lib/sesion';
import { colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { fechaHora } from '@/utils/fechas';

/** Las herramientas que el técnico tiene ahora: asignadas o prestadas, con la fecha para devolver (ADR 069). */
export default function AMiCargo() {
  const { empresa, sesion } = useSesion();
  const [lista, setLista] = useState<HerramientaACargo[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    try {
      setLista((await aMiCargo(empresa.id, sesion.user.id)).datos);
      setError(null);
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.sinConexion : mensajeError(e));
    }
  }, [empresa, sesion]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const ahora = Date.now();
  return (
    <Pantalla>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {lista && lista.length === 0 ? <Aviso tono="info">{textos.mensajes.nadaACargo}</Aviso> : null}
      {(lista ?? []).map((h) => {
        const vencida = h.devolverAntes ? new Date(h.devolverAntes).getTime() < ahora : false;
        return (
          <View key={h.id} style={estilos.tarjeta}>
            <Text style={estilos.nombre}>{h.nombre}</Text>
            <View style={estilos.fila}>
              <Text style={estilos.codigo}>{h.codigo}</Text>
              <Insignia tono="neutro" texto={h.modalidad === 'prestamo' ? textos.estados.prestada : textos.estados.asignada} />
              {vencida ? <Insignia tono="peligro" texto={textos.estados.vencida} /> : null}
            </View>
            {h.devolverAntes ? (
              <Text style={[estilos.fecha, vencida && { color: colores.peligro }]}>
                {textos.etiquetas.devolverAntes}: {fechaHora(h.devolverAntes)}
              </Text>
            ) : null}
          </View>
        );
      })}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.l, gap: espacio.s },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m },
  nombre: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  codigo: { fontSize: letra.chica, color: colores.texto2 },
  fecha: { fontSize: letra.chica, color: colores.texto2 },
});
