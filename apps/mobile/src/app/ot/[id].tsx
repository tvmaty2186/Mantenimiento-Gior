import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { posicionActual } from '@/lib/ubicacion';
import { cambiarEstado, detalleOrden, formulariosOrden, type DetalleOrden, type FormularioDeOrden } from '@/lib/datos';
import { colores, espacio, letra, type Tono } from '@/theme';
import { mensajeError } from '@/utils/errores';
import {
  ESTADO_ORDEN, PRIORIDAD_ORDEN, accionesDisponibles, codigoOrden, fechaCorta, textoAccion, type AccionOrden,
} from '@/utils/ordenes';

const ESTADO_RESPUESTA: Record<'sin' | 'borrador' | 'enviada', { tono: Tono; texto: string }> = {
  sin: { tono: 'neutro', texto: textos.estados.sinEmpezar },
  borrador: { tono: 'alerta', texto: textos.estados.borrador },
  enviada: { tono: 'exito', texto: textos.estados.enviado },
};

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
  const [formularios, setFormularios] = useState<FormularioDeOrden[]>([]);

  const cargar = useCallback(async () => {
    try {
      const [o, f] = await Promise.all([detalleOrden(id), formulariosOrden(id)]);
      setOrden(o);
      setFormularios(f);
    } catch (e) {
      setError(mensajeError(e));
      setOrden((o) => o ?? null);
    }
  }, [id]);

  // Al volver de un formulario se recarga (puede haber cambiado su estado).
  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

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
      // Sello de ubicación (ADR 060): sin la posición del momento no se cambia el estado.
      const posicion = await posicionActual();
      await cambiarEstado(orden.id, accion, orden.version, posicion, accion === 'pausada' ? motivo.trim() : undefined);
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
      {formularios.length ? (
        <View style={estilos.dato}>
          <Text style={estilos.etiqueta}>{textos.etiquetas.formularios}</Text>
          {formularios.map((f) => {
            const e = ESTADO_RESPUESTA[f.respuesta?.estado ?? 'sin'];
            const completa = orden.estado === 'en_curso' && f.respuesta?.estado !== 'enviada';
            return (
              <View key={f.id} style={estilos.formulario}>
                <Text style={estilos.valor}>{f.nombre}</Text>
                <Insignia tono={e.tono} texto={e.texto} />
                {completa || f.respuesta ? (
                  <Boton
                    variante={completa ? 'principal' : 'secundario'}
                    onPress={() => router.push({ pathname: '/formulario', params: { ot: orden.id, vinculo: f.id } })}
                  >
                    {completa ? textos.botones.completar : textos.botones.verRespuestas}
                  </Boton>
                ) : null}
              </View>
            );
          })}
          {orden.estado !== 'en_curso' && formularios.some((f) => f.respuesta?.estado !== 'enviada') ? (
            <Text style={estilos.ayuda}>{textos.ayudas.soloVerFormulario}</Text>
          ) : null}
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
        acciones.map((a, i) => (
          <View key={a} style={{ gap: 8 }}>
          {i === 0 ? <Text style={estilos.etiqueta}>{textos.ayudas.selloUbicacion}</Text> : null}
          <Boton
            key={a}
            variante={a === 'pausada' ? 'secundario' : 'principal'}
            cargando={enviando === a}
            deshabilitado={enviando !== null}
            onPress={() => (a === 'pausada' ? setPausando(true) : hacer(a))}
          >
            {textoAccion(a, orden.estado)}
          </Boton>
          </View>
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
  formulario: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.m, gap: espacio.m },
});
