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
import { confirmarEntrega, entregasPorConfirmar, rechazarEntrega, type EntregaPorConfirmar } from '@/lib/entregas';
import { useSesion } from '@/lib/sesion';
import { colores, espacio, letra } from '@/theme';
import { textoItem } from '@/utils/entregas';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { fechaHora } from '@/utils/fechas';

/** Me entregaron algo (EPP, insumos o una herramienta): confirmo con mi firma o aviso que no me llegó (ADR 083 y 159). */
export default function ConfirmarEntrega() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { empresa } = useSesion();
  const [e, setE] = useState<EntregaPorConfirmar | null>(null);
  const [cargado, setCargado] = useState(false);
  const [firma, setFirma] = useState<Trazos>([]);
  const [noLlego, setNoLlego] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Lo que falta se dice al lado del recuadro o del casillero, no arriba de todo (ADR 198).
  const [falta, setFalta] = useState<'firma' | 'motivo' | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa) return;
    try {
      const lista = await entregasPorConfirmar(empresa.id);
      setE(lista.find((x) => x.id === id) ?? null);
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
      setE(null);
    } catch (err) {
      setError(esSinConexion(err) ? textos.mensajes.sinConexion : mensajeError(err));
    } finally {
      setEnviando(false);
    }
  }

  function confirmar() {
    if (!e) return;
    if (!firmaValida(firma)) {
      setFalta('firma');
      return;
    }
    setFalta(null);
    void enviar(() => confirmarEntrega(e.id, firma), textos.mensajes.entregaConfirmada);
  }

  function rechazar() {
    if (!e) return;
    if (!motivo.trim()) {
      setFalta('motivo');
      return;
    }
    setFalta(null);
    void enviar(() => rechazarEntrega(e.id, motivo), textos.mensajes.entregaRechazada);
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
      {!listo && cargado && !e ? <Aviso tono="info">{textos.mensajes.entregaYaCerrada}</Aviso> : null}
      {e ? (
        <View style={estilos.bloque}>
          <Text accessibilityRole="header" style={estilos.titulo}>
            {e.retiraEn ? textos.pedidos.listoParaRetirar : textos.titulos.confirmarEntrega}
          </Text>
          <Text style={estilos.dato}>
            {e.retiraEn ? textos.pedidos.retiraEn.replace('{lugar}', e.retiraEn) : `${textos.etiquetas.entregadaPor}: ${e.entrega} · ${fechaHora(e.creadoEn)}`}
          </Text>
          <View style={estilos.items}>
            {e.items.map((i, n) => (
              <Text key={n} style={estilos.item}>{`• ${textoItem(i)}`}</Text>
            ))}
          </View>
          {e.devolverAntes ? <Text style={estilos.dato}>{`${textos.etiquetas.devolverAntes}: ${fechaHora(e.devolverAntes)}`}</Text> : null}
          {e.nota ? <Text style={estilos.dato}>{e.nota}</Text> : null}
          {!noLlego ? (
            <>
              <Text style={estilos.ayuda}>{textos.ayudas.confirmarEntrega}</Text>
              <FirmaTrazos alCambiar={setFirma} deshabilitado={enviando} />
              {falta === 'firma' && !firmaValida(firma) ? (
                <Text accessibilityRole="alert" style={estilos.falta}>
                  {textos.mensajes.firmaVacia}
                </Text>
              ) : null}
              <Boton onPress={confirmar} cargando={enviando}>
                {textos.botones.confirmarYFirmar}
              </Boton>
              {!e.retiraEn ? (
                <Boton variante="secundario" deshabilitado={enviando} onPress={() => setNoLlego(true)}>
                  {textos.botones.noLoRecibi}
                </Boton>
              ) : null}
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
              <Boton variante="peligro" cargando={enviando} onPress={rechazar}>
                {textos.botones.avisarNoRecibi}
              </Boton>
              <Boton variante="secundario" deshabilitado={enviando} onPress={() => setNoLlego(false)}>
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
  items: { gap: espacio.s },
  item: { fontSize: letra.base, color: colores.texto, fontWeight: '600' },
  ayuda: { fontSize: letra.chica, color: colores.texto2 },
});
