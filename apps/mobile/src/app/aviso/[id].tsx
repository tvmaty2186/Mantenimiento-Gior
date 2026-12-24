import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Pantalla } from '@/components/pantalla';
import { aviso as leerAviso, confirmarLectura, type AvisoApp } from '@/lib/notificaciones';
import { colores, espacio, letra } from '@/theme';
import { rutaDeAviso } from '@/utils/avisos';
import { devolucionDeAviso, entregaDeAviso } from '@/utils/entregas';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { fechaHora } from '@/utils/fechas';

/** Un aviso: se lee el mensaje y se confirma la lectura; queda registrada la hora (ADR 066). */
export default function DetalleAviso() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [a, setA] = useState<AvisoApp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setA(await leerAviso(id));
      setError(null);
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.sinConexion : mensajeError(e));
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  async function confirmar() {
    if (!a) return;
    setConfirmando(true);
    try {
      const leida_en = await confirmarLectura(a.id);
      setA({ ...a, leida_en });
      setListo(true);
      setError(null);
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.sinConexion : mensajeError(e));
    } finally {
      setConfirmando(false);
    }
  }

  const ot = a ? rutaDeAviso(a) : '/';
  const entrega = a ? entregaDeAviso(a) : null;
  const devolucion = devolucionDeAviso(a);
  // Turnos publicados o cambiados (ADR 147): después de leerlo, abre Mis turnos.
  const esDeTurnos = !!a?.enlace?.startsWith('/admin/turnos');
  return (
    <Pantalla>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {a ? (
        <View style={estilos.bloque}>
          <Text accessibilityRole="header" style={estilos.titulo}>
            {a.titulo}
          </Text>
          <Text style={estilos.fecha}>{`${textos.etiquetas.recibidoEl} ${fechaHora(a.creado_en)}`}</Text>
          {a.cuerpo ? <Text style={estilos.cuerpo}>{a.cuerpo}</Text> : null}
        </View>
      ) : null}
      {listo ? <Aviso tono="exito">{textos.mensajes.lecturaRegistrada}</Aviso> : null}
      {entrega ? (
        <Boton onPress={() => router.push(`/entrega/${entrega}`)}>{textos.botones.confirmarYFirmar}</Boton>
      ) : null}
      {devolucion ? (
        <Boton onPress={() => router.push(`/devolucion/${devolucion}`)}>{textos.botones.firmarDevolucion}</Boton>
      ) : null}
      {a && a.leida_en ? <Text style={estilos.leido}>{`${textos.etiquetas.leidoEl} ${fechaHora(a.leida_en)}`}</Text> : null}
      {a && ot === '/vehiculo' ? (
        <Boton cargando={confirmando} onPress={() => void (a.leida_en ? Promise.resolve() : confirmar()).then(() => router.push('/vehiculo'))}>
          {textos.vehiculos.verVehiculoBoton}
        </Boton>
      ) : null}
      {a && !a.leida_en && !entrega && !devolucion && ot !== '/vehiculo' ? (
        <Boton onPress={confirmar} cargando={confirmando}>
          {textos.botones.confirmoLectura}
        </Boton>
      ) : null}
      {a && a.leida_en && esDeTurnos ? (
        <Boton variante="secundario" onPress={() => router.push('/turnos')}>
          {textos.inicio.turnos}
        </Boton>
      ) : null}
      {a && a.leida_en && ot !== '/' && ot !== '/vehiculo' ? (
        <Boton variante="secundario" onPress={() => router.push(ot)}>
          {textos.botones.verOt}
        </Boton>
      ) : null}
      {error && !a ? (
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: espacio.m },
  titulo: { fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  fecha: { fontSize: letra.chica, color: colores.texto2 },
  cuerpo: { fontSize: letra.base, color: colores.texto },
  leido: { fontSize: letra.base, color: colores.exito, fontWeight: '600' },
});
