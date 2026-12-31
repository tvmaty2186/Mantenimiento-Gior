import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect, type Href, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { CirculoAviso } from '@/components/tarjeta-aviso';
import { Pantalla } from '@/components/pantalla';
import { aviso as leerAviso, confirmarLectura, idsSinFirmar, type AvisoApp } from '@/lib/notificaciones';
import { useSesion } from '@/lib/sesion';
import { leer } from '@/lib/almacen';
import type { GrupoLista } from '@gior/shared';
import { colores, espacio, letra } from '@/theme';
import { accionDeAviso, partirCuerpo } from '@/utils/avisos';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { fechaHora } from '@/utils/fechas';

/** Un aviso: se lee el mensaje y se confirma la lectura; queda registrada la hora (ADR 066). */
export default function DetalleAviso() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { empresa } = useSesion();
  const [sinFirmar, setSinFirmar] = useState<ReadonlySet<string> | null>(null);
  const [a, setA] = useState<AvisoApp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [leido, firmas] = await Promise.all([leerAviso(id), empresa ? idsSinFirmar(empresa.id) : null]);
      setSinFirmar(firmas);
      setA(leido);
      setError(null);
    } catch (e) {
      // Sin señal: el aviso de la lista guardada, si está (ADR 180).
      const g = esSinConexion(e) && empresa ? leer<Record<GrupoLista, AvisoApp[]>>(`avisos.${empresa.id}`) : null;
      const guardado = g ? [...g.datos.hacer, ...g.datos.saber].find((x) => x.id === id) : undefined;
      if (guardado) {
        setA(guardado);
        setError(null);
      } else setError(esSinConexion(e) ? textos.tecnicos.sinSenalSinDatos : mensajeError(e));
    }
  }, [id, empresa]);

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

  /** Abrirlo desde el botón también cuenta como leído (ADR 161). Sin señal se abre igual y queda sin leer. */
  async function abrir(ruta: string) {
    if (a && !a.leida_en) await confirmarLectura(a.id).catch(() => undefined);
    router.push(ruta as Href);
  }

  const ahora = Date.now();
  const accion = a ? accionDeAviso(a, sinFirmar) : null;
  const { detalle, codigo } = partirCuerpo(a?.cuerpo ?? null, ahora);
  return (
    <Pantalla>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {a ? (
        <View style={estilos.bloque}>
          <View style={estilos.fila}>
            <CirculoAviso tipo={a.tipo} />
            <Text accessibilityRole="header" style={estilos.titulo}>
              {a.titulo}
            </Text>
          </View>
          {detalle ? <Text style={estilos.cuerpo}>{detalle}</Text> : null}
          <Text style={estilos.fecha}>{[`${textos.etiquetas.recibidoEl} ${fechaHora(a.creado_en)}`, codigo].filter(Boolean).join(' · ')}</Text>
        </View>
      ) : null}
      {listo ? <Aviso tono="exito">{textos.mensajes.lecturaRegistrada}</Aviso> : null}
      {/* Sin acción, lo que pide el aviso es confirmar la lectura: va primero y grande (ADR 180). */}
      {a && !a.leida_en && !accion ? (
        <Boton grande onPress={confirmar} cargando={confirmando}>
          {textos.botones.confirmoLectura}
        </Boton>
      ) : null}
      {accion ? <Boton grande onPress={() => void abrir(accion.ruta)}>{accion.texto}</Boton> : null}
      {a && !a.leida_en && accion ? (
        <Boton variante="secundario" onPress={confirmar} cargando={confirmando}>
          {textos.botones.confirmoLectura}
        </Boton>
      ) : null}
      {a && a.leida_en ? <Text style={estilos.leido}>{`${textos.etiquetas.leidoEl} ${fechaHora(a.leida_en)}`}</Text> : null}
      {error && !a ? (
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: espacio.m, marginBottom: espacio.s },
  fila: { flexDirection: 'row', gap: espacio.m, alignItems: 'center' },
  titulo: { flex: 1, fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  fecha: { fontSize: letra.chica, color: colores.texto },
  cuerpo: { fontSize: letra.base, color: colores.texto },
  leido: { fontSize: letra.base, color: colores.exito, fontWeight: '600' },
});
