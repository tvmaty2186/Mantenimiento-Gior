import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import type { GrupoLista } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Pantalla } from '@/components/pantalla';
import { Esqueleto } from '@/components/esqueleto';
import { FranjaSinSenal, textoFranja } from '@/components/estado-cola';
import { conCache } from '@/lib/almacen';
import { TarjetaAviso } from '@/components/tarjeta-aviso';
import { actualizarSinLeer, confirmarLectura, idsSinFirmar, misAvisos, type AvisoApp } from '@/lib/notificaciones';
import { useSesion } from '@/lib/sesion';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { agruparAvisos, faltaFirmar } from '@/utils/avisos';
import { esSinConexion, mensajeError } from '@/utils/errores';

interface Datos {
  listas: Record<GrupoLista, AvisoApp[]>;
  sinFirmar: ReadonlySet<string> | null;
  /** Hora de la carga: de ahí salen "Hace 5 min" y los días. */
  ahora: number;
  /** Sin señal: cuándo se guardó lo que se ve (ADR 180). */
  guardadoEn: string | null;
}

/** Avisos (ADR 161): una tarjeta por aviso, en "Para hacer" y "Para enterarte", por día y con el botón a mano. */
export default function Avisos() {
  const { empresa } = useSesion();
  const [solapa, setSolapa] = useState<GrupoLista>('hacer');
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa) return;
    try {
      // Sin señal: lo último que bajó, con la franja que dice de qué hora es (ADR 180).
      const [r, sinFirmar] = await Promise.all([conCache(`avisos.${empresa.id}`, () => misAvisos(empresa.id)), idsSinFirmar(empresa.id)]);
      setDatos({ listas: r.datos, sinFirmar, ahora: Date.now(), guardadoEn: r.guardadoEn });
      setError(null);
      void actualizarSinLeer();
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.sinConexion : mensajeError(e));
    }
  }, [empresa]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  /** El botón también cuenta como leído y frena la alarma. Sin señal se abre igual y queda sin leer. */
  async function actuar(a: AvisoApp, ruta: string) {
    if (!a.leida_en) await confirmarLectura(a.id).catch(() => undefined);
    router.push(ruta as Href);
  }

  const cuantos = (g: GrupoLista) => (datos?.listas[g] ?? []).filter((a) => !a.leida_en || faltaFirmar(a, datos?.sinFirmar ?? null)).length;
  const solapas = (
    <View accessibilityRole="tablist" style={estilos.solapas}>
      {([['hacer', textos.etiquetas.paraHacer], ['saber', textos.etiquetas.paraSaber]] as const).map(([g, texto]) => {
        const n = cuantos(g);
        const activa = g === solapa;
        return (
          <Pressable
            key={g}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            accessibilityLabel={n ? `${texto}, ${n}` : texto}
            onPress={() => setSolapa(g)}
            style={[estilos.solapa, activa && { borderBottomColor: colores.marca }]}
          >
            <Text numberOfLines={1} style={[estilos.solapaTexto, activa && { color: colores.marca }]}>{texto}</Text>
            {n ? (
              <View style={[estilos.numero, { backgroundColor: g === 'hacer' ? colores.peligro : colores.neutro }]}>
                <Text style={estilos.numeroTexto}>{n}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Pantalla gris arriba={solapas}>
      {datos?.guardadoEn ? <FranjaSinSenal texto={textoFranja(datos.guardadoEn, 0) ?? ''} /> : null}
      {!datos && !error ? <Esqueleto tarjetas={4} alto={88} /> : null}
      {error ? <Aviso tono="peligro">{error === textos.mensajes.sinConexion ? textos.tecnicos.sinSenalSinDatos : error}</Aviso> : null}
      {error ? (
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      ) : null}
      {datos && datos.listas[solapa].length === 0 ? (
        <Aviso tono="info">{solapa === 'hacer' ? textos.mensajes.nadaParaHacer : textos.mensajes.nadaParaSaber}</Aviso>
      ) : null}
      {(datos ? agruparAvisos(datos.listas[solapa], datos.ahora) : []).map((s) => (
        <View key={s.titulo} style={estilos.seccion}>
          <Text accessibilityRole="header" style={estilos.dia}>{s.titulo}</Text>
          {s.avisos.map((a) => (
            <TarjetaAviso
              key={a.id}
              a={a}
              sinFirmar={datos!.sinFirmar}
              conBoton={solapa === 'hacer'}
              ahora={datos!.ahora}
              alAbrir={() => router.push({ pathname: '/aviso/[id]', params: { id: a.id } })}
              alActuar={(ruta) => void actuar(a, ruta)}
            />
          ))}
        </View>
      ))}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  solapas: { flexDirection: 'row', backgroundColor: colores.fondo, borderBottomWidth: 1, borderBottomColor: colores.borde },
  solapa: { flex: 1, minHeight: ALTO_TACTIL + 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: espacio.m, borderBottomWidth: 4, borderBottomColor: 'transparent' },
  solapaTexto: { flexShrink: 1, fontSize: letra.base, fontWeight: '600', color: colores.texto2 },
  numero: { minWidth: 24, borderRadius: 12, paddingHorizontal: 7, paddingVertical: 1, alignItems: 'center' },
  numeroTexto: { color: colores.fondo, fontSize: letra.chica, fontWeight: '700' },
  seccion: { gap: 12 },
  dia: { fontSize: letra.base, fontWeight: '700', color: colores.texto2 },
});
