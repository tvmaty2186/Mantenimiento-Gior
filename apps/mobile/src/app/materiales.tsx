import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { misSolicitudes, type SolicitudApp } from '@/lib/materiales';
import { useSesion } from '@/lib/sesion';
import { colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { fechaHora } from '@/utils/fechas';
import { CATEGORIAS, ESTADO_SOLICITUD, codigoSolicitud, progresoRenglon, textoRenglon } from '@/utils/materiales';

const CATEGORIA: Record<string, string> = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.texto]));

/** Mis pedidos de materiales con su estado, y el botón para pedir (ADR 069). */
export default function Materiales() {
  const { empresa, sesion } = useSesion();
  const { creada, fotoFallo } = useLocalSearchParams<{ creada?: string; fotoFallo?: string }>();
  const [lista, setLista] = useState<SolicitudApp[] | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    try {
      const r = await misSolicitudes(empresa.id, sesion.user.id);
      setLista(r.datos);
      setGuardadoEn(r.guardadoEn);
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

  return (
    <Pantalla>
      <Boton onPress={() => router.push('/pedir')}>{textos.botones.pedirMateriales}</Boton>
      {creada ? <Aviso tono="exito">{textos.mensajes.solicitudCreada}</Aviso> : null}
      {fotoFallo ? <Aviso tono="alerta">{textos.mensajes.fotoSolicitudNoSubio}</Aviso> : null}
      {guardadoEn ? <Aviso tono="alerta">{textos.mensajes.sinConexion}</Aviso> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {lista && lista.length === 0 ? <Aviso tono="info">{textos.mensajes.sinPedidosMateriales}</Aviso> : null}
      {(lista ?? []).map((s) => {
        const e = ESTADO_SOLICITUD[s.estado];
        return (
          <View key={s.id} style={estilos.tarjeta} accessible accessibilityLabel={`${codigoSolicitud(s.numero)}, ${e.texto}`}>
            <View style={estilos.fila}>
              <Text style={estilos.codigo}>{codigoSolicitud(s.numero)}</Text>
              <Insignia tono={e.tono} texto={e.texto} />
              {s.urgente ? <Insignia tono="peligro" texto={textos.estados.urgente} /> : null}
            </View>
            <Text style={estilos.texto}>{CATEGORIA[s.categoria] ?? s.categoria}</Text>
            {s.items.map((i, n) => {
              const progreso = progresoRenglon(i);
              return (
                <View key={n}>
                  <Text style={estilos.texto}>{textoRenglon(i)}</Text>
                  {i.observaciones ? <Text style={estilos.texto}>{i.observaciones}</Text> : null}
                  {progreso ? <Text style={estilos.progreso}>{progreso}</Text> : null}
                </View>
              );
            })}
            <Text style={estilos.fecha}>{fechaHora(s.creadoEn)}</Text>
          </View>
        );
      })}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.l, gap: espacio.s },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m },
  codigo: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  texto: { fontSize: letra.base, color: colores.texto },
  fecha: { fontSize: letra.chica, color: colores.texto2 },
  progreso: { fontSize: letra.chica, color: colores.texto2, fontWeight: '600' },
});
