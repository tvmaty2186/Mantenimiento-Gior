import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { confirmarPrestamo, misAuditorias, prestamosPorConfirmar } from '@/lib/auditorias';
import { useSesion } from '@/lib/sesion';
import { colores, espacio, letra } from '@/theme';
import { ESTADO_AUDITORIA, ordenarAuditorias, vencida, type AuditoriaApp } from '@/utils/auditorias';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { fechaCorta } from '@/utils/ordenes';

/** Auditorías de herramientas del técnico y préstamos que otro técnico dice haberle hecho (ADR 063). */
export default function Auditorias() {
  const { sesion, empresa } = useSesion();
  const [lista, setLista] = useState<AuditoriaApp[] | null>(null);
  const [prestamos, setPrestamos] = useState<Array<{ id: string; descripcion: string; de: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    try {
      const [a, p] = await Promise.all([misAuditorias(empresa.id, sesion.user.id), prestamosPorConfirmar(empresa.id, sesion.user.id)]);
      setLista(ordenarAuditorias(a));
      setPrestamos(p);
      setError(null);
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.audNecesitaSenal : mensajeError(e));
    }
  }, [empresa, sesion]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  async function confirmar(id: string, laTengo: boolean) {
    setConfirmando(id);
    try {
      await confirmarPrestamo(id, laTengo);
      await cargar();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setConfirmando(null);
    }
  }

  const ahora = new Date();
  return (
    <Pantalla>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {error ? (
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      ) : null}
      {prestamos.length ? (
        <View style={estilos.bloque}>
          <Text accessibilityRole="header" style={estilos.titulo}>
            {textos.titulos.prestamosPorConfirmar}
          </Text>
          <Text style={estilos.ayuda}>{textos.ayudas.prestamosPorConfirmar}</Text>
          {prestamos.map((p) => (
            <View key={p.id} style={estilos.tarjeta}>
              <Text style={estilos.nombre}>{p.descripcion}</Text>
              {p.de ? <Text style={estilos.ayuda}>{p.de}</Text> : null}
              <Boton onPress={() => confirmar(p.id, true)} cargando={confirmando === p.id} deshabilitado={confirmando !== null}>
                {textos.botones.siLaTengo}
              </Boton>
              <Boton variante="secundario" onPress={() => confirmar(p.id, false)} deshabilitado={confirmando !== null}>
                {textos.botones.noLaTengo}
              </Boton>
            </View>
          ))}
        </View>
      ) : null}
      {lista && lista.length === 0 ? <Aviso tono="info">{textos.mensajes.audSinAuditorias}</Aviso> : null}
      {(lista ?? []).map((a) => {
        const e = ESTADO_AUDITORIA[a.estado];
        const tarde = vencida(a, ahora);
        return (
          <Pressable
            key={a.id}
            accessibilityRole="button"
            accessibilityLabel={`${textos.titulos.auditorias}, ${e.texto}, ${textos.etiquetas.venceEl} ${fechaCorta(a.venceEn)}`}
            onPress={() => router.push({ pathname: '/auditoria/[id]', params: { id: a.id } })}
            style={({ pressed }) => [estilos.tarjeta, pressed && { backgroundColor: colores.marcaSuave }]}
          >
            <Text style={estilos.nombre}>{a.tipo === 'inicial' ? textos.estados.audInicial : textos.estados.audControl}</Text>
            {a.mensaje ? <Text style={estilos.texto}>{a.mensaje}</Text> : null}
            <View style={estilos.fila}>
              <Insignia tono={e.tono} texto={e.texto} />
              {tarde ? <Insignia tono="peligro" texto={textos.estados.vencida} /> : null}
              <Text style={estilos.ayuda}>{`${textos.etiquetas.venceEl} ${fechaCorta(a.venceEn)}`}</Text>
              {a.total ? <Text style={estilos.ayuda}>{`${a.completas}/${a.total}`}</Text> : null}
            </View>
          </Pressable>
        );
      })}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: espacio.m },
  titulo: { fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  tarjeta: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.l, gap: espacio.s, backgroundColor: colores.fondo },
  nombre: { fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  texto: { fontSize: letra.base, color: colores.texto },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m },
  ayuda: { fontSize: letra.chica, color: colores.texto2 },
});
