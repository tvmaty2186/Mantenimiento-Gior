import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { firmaValida, type Trazos } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { FirmaTrazos } from '@/components/firma-trazos';
import { Pantalla } from '@/components/pantalla';
import { devolucionesPorFirmar, firmarDevolucion, objetarDevolucion, type DevolucionPorFirmar } from '@/lib/entregas';
import { useSesion } from '@/lib/sesion';
import { TONOS, colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { fechaHora } from '@/utils/fechas';

/** Devolví una herramienta: firmo cómo quedó registrada o digo que no estoy de acuerdo (ADR 160). */
export default function FirmarDevolucion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { empresa } = useSesion();
  const [d, setD] = useState<DevolucionPorFirmar | null>(null);
  const [cargado, setCargado] = useState(false);
  const [firma, setFirma] = useState<Trazos>([]);
  const [enDesacuerdo, setEnDesacuerdo] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Lo que falta se dice al lado del recuadro o del casillero, no arriba de todo (ADR 198).
  const [falta, setFalta] = useState<'firma' | 'motivo' | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa) return;
    try {
      const lista = await devolucionesPorFirmar(empresa.id);
      setD(lista.find((x) => x.id === id) ?? null);
      setCargado(true);
      setError(null);
    } catch (err) {
      setError(esSinConexion(err) ? textos.mensajes.sinConexion : mensajeError(err));
    }
  }, [empresa, id]);

  useFocusEffect(
    useCallback(() => {
      if (!listo) void cargar();
    }, [cargar, listo]),
  );

  async function enviar(accion: () => Promise<void>, mensaje: string) {
    setEnviando(true);
    setError(null);
    try {
      await accion();
      setListo(mensaje);
      setD(null);
    } catch (err) {
      setError(esSinConexion(err) ? textos.mensajes.sinConexion : mensajeError(err));
    } finally {
      setEnviando(false);
    }
  }

  function firmar() {
    if (!d) return;
    if (!firmaValida(firma)) {
      setFalta('firma');
      return;
    }
    setFalta(null);
    void enviar(() => firmarDevolucion(d.id, firma), textos.mensajes.devolucionFirmada);
  }

  function objetar() {
    if (!d) return;
    if (!motivo.trim()) {
      setFalta('motivo');
      return;
    }
    setFalta(null);
    void enviar(() => objetarDevolucion(d.id, motivo), textos.mensajes.devolucionObjetada);
  }

  return (
    <Pantalla>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {listo ? <Aviso tono="exito">{listo}</Aviso> : null}
      {listo ? (
        <Boton variante="secundario" onPress={() => router.replace('/a-cargo')}>
          {textos.inicio.herramientas}
        </Boton>
      ) : null}
      {!listo && cargado && !d ? <Aviso tono="info">{textos.mensajes.devolucionYaCerrada}</Aviso> : null}
      {d ? (
        <View style={estilos.bloque}>
          <Text accessibilityRole="header" style={estilos.titulo}>
            {textos.titulos.confirmarDevolucion}
          </Text>
          <Text style={estilos.nombre}>{d.herramienta}</Text>
          <View style={[estilos.como, { backgroundColor: TONOS[d.bien ? 'exito' : 'alerta'].fondo }]}>
            <Text style={estilos.dato}>{textos.etiquetas.comoVolvio}</Text>
            <Text style={estilos.comoTexto}>{d.como}</Text>
          </View>
          <Text style={estilos.dato}>{`${textos.etiquetas.recibio}: ${d.recibio} · ${fechaHora(d.devueltaEn)}`}</Text>
          {!enDesacuerdo ? (
            <>
              <Text style={estilos.ayuda}>{textos.ayudas.confirmarDevolucion}</Text>
              <FirmaTrazos alCambiar={setFirma} deshabilitado={enviando} />
              {falta === 'firma' && !firmaValida(firma) ? (
                <Text accessibilityRole="alert" style={estilos.falta}>
                  {textos.mensajes.firmaVacia}
                </Text>
              ) : null}
              <Boton onPress={firmar} cargando={enviando}>
                {textos.botones.firmarDevolucion}
              </Boton>
              <Boton variante="secundario" deshabilitado={enviando} onPress={() => setEnDesacuerdo(true)}>
                {textos.botones.noEstoyDeAcuerdo}
              </Boton>
            </>
          ) : (
            <>
              <Campo
                etiqueta={textos.etiquetas.quePaso}
                value={motivo}
                onChangeText={setMotivo}
                maxLength={250}
                multiline
                error={falta === 'motivo' && !motivo.trim() ? textos.mensajes.contaQuePaso : undefined}
              />
              <Boton variante="peligro" cargando={enviando} onPress={objetar}>
                {textos.botones.avisarAlPanol}
              </Boton>
              <Boton variante="secundario" deshabilitado={enviando} onPress={() => setEnDesacuerdo(false)}>
                {textos.botones.volver}
              </Boton>
            </>
          )}
        </View>
      ) : null}
      {error && !cargado ? (
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  falta: { fontSize: letra.base, color: colores.peligro, fontWeight: '700' },
  bloque: { gap: espacio.m },
  titulo: { fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  dato: { fontSize: letra.base, color: colores.texto2 },
  nombre: { fontSize: letra.base, color: colores.texto, fontWeight: '700' },
  como: { borderRadius: 8, padding: espacio.l, gap: espacio.s },
  comoTexto: { fontSize: letra.base, color: colores.texto, fontWeight: '700' },
  ayuda: { fontSize: letra.chica, color: colores.texto2 },
});
