import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Grupo, Opcion } from '@/components/formulario/grupo';
import { Insignia } from '@/components/insignia';
import { ItemAuditoria } from '@/components/item-auditoria';
import { Pantalla } from '@/components/pantalla';
import { agregarItem, detalleAuditoria, enviarAuditoria, tecnicosAuditoria } from '@/lib/auditorias';
import { useSesion } from '@/lib/sesion';
import { posicionActual } from '@/lib/ubicacion';
import { colores, espacio, letra } from '@/theme';
import { ESTADO_AUDITORIA, ESTADO_HERR, SITUACION_HERR, vencida, type AuditoriaApp, type ItemAuditoriaApp } from '@/utils/auditorias';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { fechaCorta } from '@/utils/ordenes';

/** Responder una auditoría de herramientas (ADR 063): cada herramienta con foto, cómo está y dónde; después Enviar. */
export default function ResponderAuditoria() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sesion, empresa } = useSesion();
  const [datos, setDatos] = useState<{ auditoria: AuditoriaApp; items: ItemAuditoriaApp[] } | null | undefined>(undefined);
  const [tecnicos, setTecnicos] = useState<Array<{ id: string; nombre: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [descripcion, setDescripcion] = useState('');
  const [modalidad, setModalidad] = useState<'asignacion' | 'prestamo'>('asignacion');
  const [ocupado, setOcupado] = useState<'agregar' | 'enviar' | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa) return;
    try {
      const [d, t] = await Promise.all([detalleAuditoria(id), tecnicosAuditoria(empresa.id)]);
      setDatos(d);
      setTecnicos(t);
      setError(null);
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.audNecesitaSenal : mensajeError(e));
      setDatos((x) => x ?? null);
    }
  }, [id, empresa]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  if (datos === undefined) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={colores.marca} />
      </View>
    );
  }
  if (!datos || !empresa || !sesion) {
    return (
      <Pantalla>
        <Aviso tono="peligro">{error ?? textos.mensajes.sinConexion}</Aviso>
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      </Pantalla>
    );
  }

  async function agregar() {
    setError(null);
    setOcupado('agregar');
    try {
      await agregarItem(id, descripcion.trim(), modalidad);
      setDescripcion('');
      await cargar();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setOcupado(null);
    }
  }

  async function enviar() {
    setError(null);
    setOcupado('enviar');
    try {
      // Con la ubicación si se puede; sin GPS se envía igual (la base la deja vacía).
      const posicion = await posicionActual().catch(() => null);
      await enviarAuditoria(id, posicion);
      router.back();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setOcupado(null);
    }
  }

  const { auditoria, items } = datos;
  const e = ESTADO_AUDITORIA[auditoria.estado];
  const pendiente = auditoria.estado === 'pendiente';
  return (
    <Pantalla>
      <Stack.Screen options={{ title: auditoria.tipo === 'inicial' ? textos.estados.audInicial : textos.estados.audControl }} />
      <View style={estilos.fila}>
        <Insignia tono={e.tono} texto={e.texto} />
        {vencida(auditoria, new Date()) ? <Insignia tono="peligro" texto={textos.estados.vencida} /> : null}
        <Text style={estilos.ayuda}>{`${textos.etiquetas.venceEl} ${fechaCorta(auditoria.venceEn)}`}</Text>
      </View>
      {auditoria.mensaje ? <Text style={estilos.texto}>{auditoria.mensaje}</Text> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}

      {pendiente ? (
        <>
          <Text style={estilos.ayuda}>{textos.ayudas.fotoAuditoria}</Text>
          {items.map((i) => (
            <ItemAuditoria
              key={`${i.id}-${i.version}`}
              item={i}
              empresaId={empresa.id}
              usuarioId={sesion.user.id}
              tecnicos={tecnicos}
              alGuardar={cargar}
            />
          ))}
          <View style={estilos.tarjeta}>
            <Campo etiqueta={textos.etiquetas.queHerramienta} value={descripcion} onChangeText={setDescripcion} maxLength={120} />
            <Grupo etiqueta={textos.etiquetas.tipoEntregaHerr} ayuda={textos.ayudas.modalidadHerramienta} opcional={false}>
              <Opcion tipo="radio" marcada={modalidad === 'asignacion'} onPress={() => setModalidad('asignacion')}>
                {textos.estados.modoAsignacion}
              </Opcion>
              <Opcion tipo="radio" marcada={modalidad === 'prestamo'} onPress={() => setModalidad('prestamo')}>
                {textos.estados.modoPrestamo}
              </Opcion>
            </Grupo>
            <Boton
              variante="secundario"
              onPress={agregar}
              cargando={ocupado === 'agregar'}
              deshabilitado={ocupado !== null || descripcion.trim().length < 2}
            >
              {textos.botones.agregarHerramientaAud}
            </Boton>
          </View>
          <Text style={estilos.ayuda}>{textos.ayudas.enviarAuditoria}</Text>
          <Boton onPress={enviar} cargando={ocupado === 'enviar'} deshabilitado={ocupado !== null}>
            {textos.botones.enviarAuditoria}
          </Boton>
        </>
      ) : (
        items.map((i) => (
          <View key={i.id} style={estilos.tarjeta}>
            <Text style={estilos.nombre}>{i.descripcion}</Text>
            <Text style={estilos.texto}>
              {[i.estado ? ESTADO_HERR[i.estado] : null, i.situacion ? SITUACION_HERR[i.situacion] : null].filter(Boolean).join(' · ')}
            </Text>
          </View>
        ))
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.fondo },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m },
  tarjeta: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.l, gap: espacio.l },
  nombre: { fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  texto: { fontSize: letra.base, color: colores.texto },
  ayuda: { fontSize: letra.chica, color: colores.texto2 },
});
