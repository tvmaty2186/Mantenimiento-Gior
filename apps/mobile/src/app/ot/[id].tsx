import { fechaHoraLatina, fechaProgramadaLatina } from '@gior/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { PedidoLocal } from '@/components/pedido-local';
import { ArchivosOt, ComentariosOt, DatosOt, HistorialOt, TecnicosOt } from '@/components/ficha-ot';
import { MensajesLocal } from '@/components/mensajes-local';
import { fichaOtGuardada, type FichaOt } from '@/lib/ficha';
import { pedidoDeOt, type PedidoDeOt } from '@/lib/pedido';
import { posicionActual } from '@/lib/ubicacion';
import { EstadoCola } from '@/components/estado-cola';
import { encolar, enviarCola, useCola } from '@/lib/cola';
import { cambiarEstado, detalleOrdenGuardado, formulariosOrdenGuardados, type DetalleOrden, type FormularioDeOrden } from '@/lib/datos';
import { useSesion } from '@/lib/sesion';
import { estadoConCola, pendientesDeOrden, respuestaConCola } from '@/utils/cola';
import { colores, espacio, letra, type Tono } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { urlComoLlegar } from '@/utils/materiales';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN, accionesDisponibles, codigoOrden, fechaCorta, textoAccion, type AccionOrden } from '@/utils/ordenes';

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
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [pedido, setPedido] = useState<PedidoDeOt | null>(null);
  const [ficha, setFicha] = useState<FichaOt | null>(null);
  const { sesion, empresa } = useSesion();
  const usuarioId = sesion?.user.id ?? '';
  const { cola, pendientes } = useCola(usuarioId || null);

  const cargar = useCallback(async () => {
    try {
      const [o, f] = await Promise.all([detalleOrdenGuardado(id), formulariosOrdenGuardados(id)]);
      setOrden(o.datos);
      setFormularios(f.datos);
      setGuardadoEn(o.guardadoEn ?? f.guardadoEn);
      // Lo que mandó el local (ADR 137): sin conexión no se muestra, y la OT sigue andando igual.
      pedidoDeOt(id).then(setPedido, () => undefined);
      // Lo mismo que muestra el panel (ADR 138); sin señal, lo último guardado.
      fichaOtGuardada(id).then((r) => setFicha(r.datos), () => undefined);
    } catch (e) {
      setError(mensajeError(e));
      setOrden((o) => o ?? null);
    }
  }, [id]);

  // Cuando termina de mandarse lo hecho sin señal, se vuelve a pedir (versión y estado nuevos).
  const hayPendientes = pendientes.length > 0;
  const habia = useRef(hayPendientes);
  useEffect(() => {
    if (habia.current && !hayPendientes) void cargar();
    habia.current = hayPendientes;
  }, [hayPendientes, cargar]);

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
      const m = accion === 'pausada' ? motivo.trim() : undefined;
      // Sin señal (ADR 062): se guarda en el celular y se manda después, en orden, con la hora y el lugar de ahora.
      const guardarEnCola = () => {
        encolar(usuarioId, {
          tipo: 'estado',
          otId: orden.id,
          codigo: codigoOrden(orden.numero),
          estado: accion,
          estadoAnterior: estadoConCola(orden.id, orden.estado, cola),
          motivo: m,
          posicion,
        });
        if (empresa) void enviarCola(empresa.id, usuarioId);
      };
      let enCola = pendientes.length > 0;
      if (enCola) guardarEnCola();
      else {
        try {
          await cambiarEstado(orden.id, accion, orden.version, posicion, m);
        } catch (e) {
          if (!esSinConexion(e)) throw e;
          guardarEnCola();
          enCola = true;
        }
      }
      setOk(enCola ? textos.mensajes.guardadoSinSenal : MENSAJE_OK[accion]);
      setPausando(false);
      setMotivo('');
      if (!enCola) await cargar();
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
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      </Pantalla>
    );
  }

  // Lo hecho sin señal se ve ya (ADR 062).
  const estadoVisto = estadoConCola(orden.id, orden.estado, cola);
  const sinEnviar = pendientesDeOrden(orden.id, cola) > 0;
  const formulariosVistos = formularios.map((f) => ({ ...f, respuesta: respuestaConCola(f.id, f.respuesta, cola) }));
  const estado = ESTADO_ORDEN[estadoVisto];
  const prioridad = PRIORIDAD_ORDEN[orden.prioridad];
  const acciones = accionesDisponibles(estadoVisto);
  const abierta = estadoVisto !== 'validada' && estadoVisto !== 'cancelada';
  const avisar = (o: string | null, e: string | null) => {
    setOk(o);
    setError(e);
  };
  return (
    <Pantalla>
      <Stack.Screen options={{ title: codigoOrden(orden.numero) }} />
      <Text accessibilityRole="header" style={estilos.titulo}>
        {orden.titulo}
      </Text>
      <View style={estilos.fila}>
        <Insignia tono={estado.tono} texto={estado.texto} />
        <Insignia tono={prioridad.tono} texto={prioridad.texto} />
        {ficha?.atencion === 'inmediata' ? <Insignia tono="peligro" texto={textos.estados.inmediata} /> : null}
        {sinEnviar ? <Insignia tono="alerta" texto={textos.estados.sinEnviar} /> : null}
      </View>
      {usuarioId ? <EstadoCola usuarioId={usuarioId} guardadoEn={guardadoEn} /> : null}
      {ok ? <Aviso tono="exito">{ok}</Aviso> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}

      <Dato etiqueta={textos.etiquetas.local} valor={orden.local} />
      {orden.lugar?.direccion ? <Dato etiqueta={textos.etiquetas.direccion} valor={orden.lugar.direccion} /> : null}
      <View style={estilos.fila}>
        <View style={{ flex: 1 }}>
          <Boton
            variante="secundario"
            onPress={() => {
              const url = orden.lugar ? urlComoLlegar(orden.lugar) : null;
              if (url) void Linking.openURL(url);
              else setError(textos.mensajes.sinUbicacionLocal);
            }}
          >
            {textos.botones.comoLlegar}
          </Boton>
        </View>
        <View style={{ flex: 1 }}>
          <Boton
            variante="secundario"
            onPress={() => router.push({ pathname: '/pedir', params: { ot: orden.id, otCodigo: codigoOrden(orden.numero) } })}
          >
            {textos.botones.pedirMateriales}
          </Boton>
        </View>
      </View>
      {orden.programadaPara ? <Dato etiqueta={textos.etiquetas.programadaPara} valor={fechaProgramadaLatina(orden.programadaPara)} /> : null}
      {orden.venceEn ? <Dato etiqueta={textos.etiquetas.venceEn} valor={fechaHoraLatina(orden.venceEn)} /> : null}
      {orden.descripcion ? <Dato etiqueta={textos.etiquetas.descripcion} valor={orden.descripcion} /> : null}
      {orden.equipos.length ? (
        <Dato etiqueta={textos.etiquetas.equipos} valor={orden.equipos.map((e) => `${e.codigo} · ${e.nombre}`).join('\n')} />
      ) : null}
      {pedido ? <PedidoLocal pedido={pedido} alFallar={setError} /> : null}
      {formulariosVistos.length ? (
        <View style={estilos.dato}>
          <Text style={estilos.etiqueta}>{textos.etiquetas.formularios}</Text>
          {formulariosVistos.map((f) => {
            const e = ESTADO_RESPUESTA[f.respuesta?.estado ?? 'sin'];
            const completa = estadoVisto === 'en_curso' && f.respuesta?.estado !== 'enviada';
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
          {estadoVisto !== 'en_curso' && formulariosVistos.some((f) => f.respuesta?.estado !== 'enviada') ? (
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
          <Boton onPress={() => hacer('pausada')} cargando={enviando === 'pausada'}>
            {textos.botones.confirmar}
          </Boton>
          <Boton variante="secundario" onPress={() => setPausando(false)}>
            {textos.botones.volver}
          </Boton>
        </View>
      ) : (
        acciones.map((a, i) => (
          <View key={a} style={{ gap: 8 }}>
            <Boton
              key={a}
              variante={a === 'pausada' ? 'secundario' : 'principal'}
              cargando={enviando === a}
              deshabilitado={enviando !== null}
              onPress={() => (a === 'pausada' ? setPausando(true) : hacer(a))}
            >
              {textoAccion(a, estadoVisto)}
            </Boton>
          </View>
        ))
      )}
      {ficha?.ticketId && empresa ? (
        <MensajesLocal ficha={{ ...ficha, ticketId: ficha.ticketId }} empresaId={empresa.id} alCambiar={() => void cargar()} avisar={avisar} />
      ) : null}
      {ficha && empresa ? (
        <>
          <DatosOt ficha={ficha} />
          <TecnicosOt ficha={ficha} />
          <ArchivosOt ficha={ficha} empresaId={empresa.id} otId={orden.id} puedeSubir={abierta} alCambiar={() => void cargar()} avisar={avisar} />
          <ComentariosOt ficha={ficha} empresaId={empresa.id} otId={orden.id} puedeComentar={abierta} alCambiar={() => void cargar()} avisar={avisar} />
          <HistorialOt ficha={ficha} />
        </>
      ) : null}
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
