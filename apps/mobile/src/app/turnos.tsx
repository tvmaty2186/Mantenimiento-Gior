import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { misTurnos, type TurnoDia } from '@/lib/inicio';
import { useSesion } from '@/lib/sesion';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { horarioTurno } from '@/utils/inicio';
import { hoyArgentina } from '@/utils/materiales';
import { diasDelMes, nombreMes, sumarMes } from '@/utils/turnos';

const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** Mis turnos (ADR 121): el mes en un calendario con la ficha de cada día y, abajo, la lista con el horario (en el mes actual, de hoy en adelante). */
export default function MisTurnos() {
  // ADR 188: lo último de la lista queda arriba de la barra de navegación de Android.
  const insets = useSafeAreaInsets();
  const { empresa } = useSesion();
  const hoy = hoyArgentina();
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [turnos, setTurnos] = useState<TurnoDia[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const dias = useMemo(() => diasDelMes(mes), [mes]);

  const cargar = useCallback(async () => {
    if (!empresa) return;
    setCargando(true);
    try {
      const r = await misTurnos(empresa.id, `${mes}-01`, dias[dias.length - 1]!.fecha);
      setTurnos(r.datos);
      setError(null);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, [empresa, mes, dias]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const porDia = new Map((turnos ?? []).map((t) => [t.fecha, t]));
  const vacios = (new Date(`${mes}-01T12:00:00Z`).getUTCDay() + 6) % 7; // lunes primero
  const celdas: Array<string | null> = [...Array(vacios).fill(null), ...dias.map((d) => d.fecha)];
  while (celdas.length % 7) celdas.push(null);
  const semanas: Array<Array<string | null>> = [];
  for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7));

  return (
    <ScrollView
      style={{ backgroundColor: colores.superficie }}
      contentContainerStyle={[estilos.contenido, { paddingBottom: espacio.xl + insets.bottom }]}
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} colors={[colores.marca]} />}
    >
      <View style={estilos.cabecera}>
        <Pressable accessibilityRole="button" accessibilityLabel={textos.inicio.mesAnterior} onPress={() => setMes(sumarMes(mes, -1))} style={estilos.flecha}>
          <MaterialIcons name="chevron-left" size={32} color={colores.marca} />
        </Pressable>
        <Text style={estilos.mes} accessibilityRole="header">
          {nombreMes(mes)}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={textos.inicio.mesSiguiente} onPress={() => setMes(sumarMes(mes, 1))} style={estilos.flecha}>
          <MaterialIcons name="chevron-right" size={32} color={colores.marca} />
        </Pressable>
      </View>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}

      <View style={estilos.calendario}>
        <View style={estilos.semana}>
          {SEMANA.map((d, i) => (
            <Text key={i} style={estilos.diaSemana}>
              {d}
            </Text>
          ))}
        </View>
        {semanas.map((s, i) => (
          <View key={i} style={estilos.semana}>
            {s.map((f, j) => {
              const t = f ? porDia.get(f) : undefined;
              const esHoy = f === hoy;
              return (
                <View
                  key={j}
                  style={[estilos.celda, esHoy && estilos.celdaHoy]}
                  accessible={!!f}
                  accessibilityLabel={f ? `${Number(f.slice(8))}: ${t ? t.nombre : '—'}` : undefined}
                >
                  {f ? <Text style={[estilos.numero, esHoy && { color: colores.marca, fontWeight: '800' }]}>{Number(f.slice(8))}</Text> : null}
                  {t ? (
                    <View style={[estilos.ficha, { backgroundColor: t.color }]}>
                      <Text style={estilos.sigla} numberOfLines={1}>
                        {t.sigla || t.nombre.slice(0, 1)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>

      {turnos && turnos.length === 0 && !error ? <Aviso tono="info">{textos.inicio.sinTurnos}</Aviso> : null}
      {(turnos ?? []).filter((t) => mes !== hoy.slice(0, 7) || t.fecha >= hoy).map((t) => {
        const esHoy = t.fecha === hoy;
        const [, m, d] = t.fecha.split('-');
        const dia = diasDelMes(t.fecha.slice(0, 7)).find((x) => x.fecha === t.fecha)!;
        return (
          <View key={`${t.fecha}${t.inicio}`} style={[estilos.fila, esHoy && estilos.filaHoy]}>
            <View style={[estilos.barra, { backgroundColor: t.color }]} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={estilos.filaDia}>{`${esHoy ? textos.inicio.hoy : dia.nombre} ${d}/${m}`}</Text>
              <Text style={estilos.filaNombre}>{t.nombre}</Text>
              <Text style={estilos.filaHora}>{horarioTurno(t) || textos.inicio.todoElDia}</Text>
              {t.nota ? <Text style={estilos.filaHora}>{t.nota}</Text> : null}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  contenido: { padding: espacio.l, gap: espacio.m, paddingBottom: espacio.xl * 2 },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flecha: { width: ALTO_TACTIL, height: ALTO_TACTIL, alignItems: 'center', justifyContent: 'center' },
  mes: { fontSize: letra.grande, fontWeight: '800', color: colores.texto },
  calendario: { backgroundColor: colores.fondo, borderRadius: 16, borderWidth: 1, borderColor: colores.borde, padding: espacio.m, gap: 2 },
  semana: { flexDirection: 'row' },
  diaSemana: { flex: 1, textAlign: 'center', fontSize: letra.chica, fontWeight: '700', color: colores.texto2, paddingVertical: espacio.s },
  celda: { flex: 1, minHeight: 52, alignItems: 'center', paddingVertical: 4, gap: 2, borderRadius: 8 },
  celdaHoy: { backgroundColor: colores.marcaSuave },
  numero: { fontSize: letra.chica, color: colores.texto },
  ficha: { minWidth: 26, height: 22, borderRadius: 6, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  sigla: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  fila: {
    flexDirection: 'row',
    gap: espacio.m,
    backgroundColor: colores.fondo,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colores.borde,
    padding: espacio.m,
  },
  filaHoy: { borderColor: colores.marca, borderWidth: 2 },
  barra: { width: 6, borderRadius: 3 },
  filaDia: { fontSize: letra.chica, fontWeight: '700', color: colores.texto2 },
  filaNombre: { fontSize: letra.base + 1, fontWeight: '700', color: colores.texto },
  filaHora: { fontSize: letra.base, color: colores.texto },
});
