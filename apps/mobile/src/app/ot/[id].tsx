import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { cambiarEstado, detalleOrden, type DetalleOrden } from '@/lib/datos';
import { colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';
import {
  ESTADO_ORDEN, PRIORIDAD_ORDEN, accionesDisponibles, codigoOrden, fechaCorta, textoAccion, type AccionOrden,
} from '@/utils/ordenes';

const MENSAJE_OK: Record<AccionOrden, string> = {
  en_curso: textos.mensajes.otIniciada,
  pausada: textos.mensajes.otPausada,
  finalizada: textos.mensajes.otFinalizada,
};

/** Detalle de una OT con los botones para iniciarla, pausarla (con motivo) o finalizarla. */
export default function DetalleOt() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [orden, setOrden] = useState<DetalleOrden | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<AccionOrden | null>(null);
  const [pausando, setPausando] = useState(false);
  const [motivo, setMotivo] = useState('');

  const cargar = useCallback(async () => {
    try {
      setOrden(await detalleOrden(id));
    } catch (e) {
      setError(mensajeError(e));
      setOrden((o) => o ?? null);
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function hacer(accion: AccionOrden) {
    if (!orden) return;
    if (accion === 'pausada' && motivo.trim().length < 3) {
      setError(textos.ayudas.motivoPausa);
      return;
    }
    setEnviando(accion);
    setError(null);
    setOk(null);
    try {
      await cambiarEstado(orden.id, accion, orden.version, accion === 'pausada' ? motivo.trim() : undefined);
      setOk(MENSAJE_OK[accion]);
      setPausando(false);
      setMotivo('');
      await cargar();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setEnviando(null);
    }
  }

  if (orden === undefined) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={colores.marca} />
      </View>
    );
  }
  if (orden === null) {
    return (
      <Pantalla>
        <Aviso tono="peligro">{error ?? textos.mensajes.sinConexion}</Aviso>
        <Boton variante="secundario" onPress={cargar}>{textos.botones.reintentar}</Boton>
      </Pantalla>
    );
  }

  const estado = ESTADO_ORDEN[orden.estado];
  const prioridad = PRIORIDAD_ORDEN[orden.prioridad];
  const acciones = accionesDisponibles(orden.estado);
  return (
    <Pantalla>
      <Stack.Screen options={{ title: codigoOrden(orden.numero) }} />
      <Text accessibilityRole="header" style={estilos.titulo}>{orden.titulo}</Text>
      <View style={estilos.fila}>
        <Insignia tono={estado.tono} texto={estado.texto} />
        <Insignia tono={prioridad.tono} texto={prioridad.texto} />
      </View>
      {ok ? <Aviso tono="exito">{ok}</Aviso> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}

      <Dato etiqueta={textos.etiquetas.local} valor={orden.local} />
      {orden.programadaPara ? <Dato etiqueta={textos.etiquetas.programadaPara} valor={fechaCorta(orden.programadaPara)} /> : null}
      {orden.descripcion ? <Dato etiqueta={textos.etiquetas.descripcion} valor={orden.descripcion} /> : null}
      {orden.equipos.length ? (
        <Dato etiqueta={textos.etiquetas.equipos} valor={orden.equipos.map((e) => `${e.codigo} · ${e.nombre}`).join('\n')} />
      ) : null}
      {orden.formularios.length ? (
        <View style={estilos.dato}>
          <Dato etiqueta={textos.etiquetas.formularios} valor={orden.formularios.map((f) => f.nombre).join('\n')} />
          <Text style={estilos.ayuda}>{textos.ayudas.formulariosEnPanel}</Text>
        </View>
      ) : null}

      {pausando ? (
        <View style={estilos.dato}>
          <Campo
            etiqueta={textos.etiquetas.motivoPausa}
            ayuda={textos.ayudas.motivoPausa}
            value={motivo}
            onChangeText={setMotivo}
            maxLength={500}
            multiline
            autoFocus
          />
          <Boton onPress={() => hacer('pausada')} cargando={enviando === 'pausada'}>{textos.botones.confirmar}</Boton>
          <Boton variante="secundario" onPress={() => setPausando(false)}>{textos.botones.volver}</Boton>
        </View>
      ) : (
        acciones.map((a) => (
          <Boton
            key={a}
            variante={a === 'pausada' ? 'secundario' : 'principal'}
            cargando={enviando === a}
            deshabilitado={enviando !== null}
            onPress={() => (a === 'pausada' ? setPausando(true) : hacer(a))}
          >
            {textoAccion(a, orden.estado)}
          </Boton>
        ))
      )}
    </Pantalla>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={estilos.dato}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <Text style={estilos.valor}>{valor}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.fondo },
  titulo: { fontSize: letra.titulo, fontWeight: '700', color: colores.texto },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
  dato: { gap: espacio.s },
  etiqueta: { fontSize: letra.chica, fontWeight: '600', color: colores.texto2 },
  valor: { fontSize: letra.base, color: colores.texto, lineHeight: 24 },
  ayuda: { fontSize: letra.chica, color: colores.texto2 },
});
