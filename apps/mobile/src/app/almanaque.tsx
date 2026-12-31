import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { sumarDias } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Esqueleto } from '@/components/esqueleto';
import { Aviso } from '@/components/aviso';
import { EstadoCola } from '@/components/estado-cola';
import { TarjetaOrden } from '@/components/tarjeta-orden';
import { useCola } from '@/lib/cola';
import { ordenesDelMesGuardadas } from '@/lib/datos';
import { useSesion } from '@/lib/sesion';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { diaCompleto, ordenesPorDia, type OrdenAlmanaque } from '@/utils/almanaque';
import { estadoConCola } from '@/utils/cola';
import { mensajeError } from '@/utils/errores';
import { hoyArgentina } from '@/utils/materiales';
import { diasDelMes, nombreMes, sumarMes } from '@/utils/turnos';

const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const t = textos.inicio;

/**
 * Mis OT (ADR 180): arriba la semana en una franja y las OT del día elegido; el mes entero se abre con "Ver el mes".
 * Almanaque (ADR 146): reemplaza a Mis OT. El mes con un número en cada día que tiene OT (verde si ya están
 * todas hechas); al tocar un día se ven sus OT abajo, las hechas y las que vienen. Las abiertas sin fecha, al final.
 */
export default function Almanaque() {
  // ADR 188: lo último de la lista queda arriba de la barra de navegación de Android.
  const insets = useSafeAreaInsets();
  const { sesion, empresa } = useSesion();
  const hoy = hoyArgentina();
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [dia, setDia] = useState(hoy);
  const [ordenes, setOrdenes] = useState<OrdenAlmanaque[] | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [verMes, setVerMes] = useState(false);
  const { cola } = useCola(sesion?.user.id ?? null);
  const dias = useMemo(() => diasDelMes(mes), [mes]);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    setCargando(true);
    try {
      const r = await ordenesDelMesGuardadas(empresa.id, sesion.user.id, mes);
      setOrdenes(r.datos);
      setGuardadoEn(r.guardadoEn);
      setError(null);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, [empresa, sesion, mes]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  // Lo hecho sin señal se ve ya (ADR 062).
  const { porDia, sinFecha } = useMemo(
    () => ordenesPorDia((ordenes ?? []).map((o) => ({ ...o, estado: estadoConCola(o.id, o.estado, cola) }))),
    [ordenes, cola],
  );

  /** Elegir un día: si cae en otro mes, se piden las OT de ese mes. */
  const irADia = (f: string) => {
    if (f.slice(0, 7) !== mes) {
      setMes(f.slice(0, 7));
      setOrdenes(null);
    }
    setDia(f);
  };
  // La semana del día elegido, de lunes a domingo.
  const lunes = sumarDias(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));

  const cambiarMes = (n: number) => {
    const nuevo = sumarMes(mes, n);
    setMes(nuevo);
    setOrdenes(null);
    setDia(nuevo === hoy.slice(0, 7) ? hoy : `${nuevo}-01`);
  };

  const vacios = (new Date(`${mes}-01T12:00:00Z`).getUTCDay() + 6) % 7; // lunes primero
  const celdas: Array<string | null> = [...Array(vacios).fill(null), ...dias.map((d) => d.fecha)];
  while (celdas.length % 7) celdas.push(null);
  const semanas: Array<Array<string | null>> = [];
  for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7));

  const delDia = porDia.get(dia) ?? [];
  const nombreDia = dias.find((d) => d.fecha === dia)?.nombre ?? '';
  const [, m, d] = dia.split('-');
  const tituloDia = dia === hoy
    ? textos.tecnicos.otDeHoy.replace('{fecha}', `${d}/${m}`)
    : textos.tecnicos.otDelDia.replace('{dia}', nombreDia.toLowerCase()).replace('{fecha}', `${d}/${m}`);
  const abrir = (o: OrdenAlmanaque) => router.push({ pathname: '/ot/[id]', params: { id: o.id } });

  return (
    <ScrollView
      style={{ backgroundColor: colores.superficie }}
      contentContainerStyle={[estilos.contenido, { paddingBottom: espacio.xl + insets.bottom }]}
      refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} colors={[colores.marca]} />}
    >
      {sesion ? <EstadoCola usuarioId={sesion.user.id} guardadoEn={guardadoEn} /> : null}
      {/* La semana del día elegido (ADR 180); el mes entero, al tocar "Ver el mes" */}
      {verMes ? null : (
        <View style={estilos.calendario}>
          <View style={estilos.semana}>
            <Pressable accessibilityRole="button" accessibilityLabel={textos.tecnicos.semanaAnterior} onPress={() => irADia(sumarDias(dia, -7))} style={estilos.flechaChica}>
              <MaterialIcons name="chevron-left" size={28} color={colores.marca} />
            </Pressable>
            {semana.map((f, j) => {
              const lista = f.slice(0, 7) === mes ? (porDia.get(f) ?? []) : [];
              const esHoy = f === hoy;
              const elegido = f === dia;
              return (
                <Pressable
                  key={f}
                  accessibilityRole="button"
                  accessibilityState={{ selected: elegido }}
                  accessibilityLabel={`${Number(f.slice(8))}: ${lista.length} OT`}
                  onPress={() => irADia(f)}
                  style={[estilos.celda, esHoy && estilos.celdaHoy, elegido && estilos.celdaElegida]}
                >
                  <Text style={estilos.diaSemanaChico}>{SEMANA[j]}</Text>
                  <Text style={[estilos.numero, esHoy && estilos.numeroHoy, elegido && estilos.numeroElegido]}>{Number(f.slice(8))}</Text>
                  {lista.length > 0 ? (
                    <View style={[estilos.ficha, { backgroundColor: diaCompleto(lista) ? colores.exito : colores.marca }]}>
                      <Text style={estilos.cantidad}>{lista.length}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
            <Pressable accessibilityRole="button" accessibilityLabel={textos.tecnicos.semanaSiguiente} onPress={() => irADia(sumarDias(dia, 7))} style={estilos.flechaChica}>
              <MaterialIcons name="chevron-right" size={28} color={colores.marca} />
            </Pressable>
          </View>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: verMes }}
        onPress={() => setVerMes((v) => !v)}
        style={estilos.verMes}
      >
        <MaterialIcons name={verMes ? 'expand-less' : 'calendar-month'} size={22} color={colores.marca} />
        <Text style={estilos.textoVerMes}>{verMes ? textos.tecnicos.ocultarMes : textos.tecnicos.verMes}</Text>
      </Pressable>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {verMes ? (
        <>
      <View style={estilos.cabecera}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.mesAnterior} onPress={() => cambiarMes(-1)} style={estilos.flecha}>
          <MaterialIcons name="chevron-left" size={32} color={colores.marca} />
        </Pressable>
        <Text style={estilos.mes} accessibilityRole="header">
          {nombreMes(mes)}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t.mesSiguiente} onPress={() => cambiarMes(1)} style={estilos.flecha}>
          <MaterialIcons name="chevron-right" size={32} color={colores.marca} />
        </Pressable>
      </View>

      <View style={estilos.calendario}>
        <View style={estilos.semana}>
          {SEMANA.map((x, i) => (
            <Text key={i} style={estilos.diaSemana}>
              {x}
            </Text>
          ))}
        </View>
        {semanas.map((s, i) => (
          <View key={i} style={estilos.semana}>
            {s.map((f, j) => {
              if (!f) return <View key={j} style={estilos.celda} />;
              const lista = porDia.get(f) ?? [];
              const esHoy = f === hoy;
              const elegido = f === dia;
              const hecho = diaCompleto(lista);
              return (
                <Pressable
                  key={j}
                  accessibilityRole="button"
                  accessibilityState={{ selected: elegido }}
                  accessibilityLabel={`${Number(f.slice(8))}: ${lista.length} OT`}
                  onPress={() => {
                    setDia(f);
                    setVerMes(false);
                  }}
                  style={[estilos.celda, esHoy && estilos.celdaHoy, elegido && estilos.celdaElegida]}
                >
                  <Text style={[estilos.numero, esHoy && estilos.numeroHoy, elegido && estilos.numeroElegido]}>{Number(f.slice(8))}</Text>
                  {lista.length > 0 ? (
                    <View style={[estilos.ficha, { backgroundColor: hecho ? colores.exito : colores.marca }]}>
                      <Text style={estilos.cantidad}>{lista.length}</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <Text style={estilos.ayuda}>{textos.ayudas.almanaque}</Text>

        </>
      ) : null}

      <Text style={estilos.titulo} accessibilityRole="header">
        {tituloDia}
      </Text>
      {ordenes === null && !error ? <Esqueleto tarjetas={2} alto={120} /> : null}
      {ordenes && delDia.length === 0 ? <Aviso tono="info">{t.sinOtDia}</Aviso> : null}
      {delDia.map((o) => (
        <TarjetaOrden key={o.id} orden={o} hoy={hoy} onPress={() => abrir(o)} />
      ))}

      {sinFecha.length > 0 ? (
        <>
          <Text style={estilos.titulo} accessibilityRole="header">
            {t.otSinFecha}
          </Text>
          {sinFecha.map((o) => (
            <TarjetaOrden key={o.id} orden={o} hoy={hoy} onPress={() => abrir(o)} />
          ))}
        </>
      ) : null}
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
  celda: { flex: 1, minHeight: 52, alignItems: 'center', paddingVertical: 4, gap: 2, borderRadius: 8, borderWidth: 2, borderColor: 'transparent' },
  celdaHoy: { backgroundColor: colores.marcaSuave },
  celdaElegida: { borderColor: colores.marca },
  numero: { fontSize: letra.chica, color: colores.texto },
  numeroHoy: { color: colores.marca, fontWeight: '800' },
  numeroElegido: { fontWeight: '800' },
  ficha: { minWidth: 24, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  cantidad: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  ayuda: { fontSize: letra.chica, color: colores.texto },
  flechaChica: { width: 36, minHeight: ALTO_TACTIL, alignItems: 'center', justifyContent: 'center' },
  diaSemanaChico: { fontSize: 12, fontWeight: '700', color: colores.texto },
  verMes: { flexDirection: 'row', alignItems: 'center', gap: espacio.s, minHeight: ALTO_TACTIL, alignSelf: 'flex-start' },
  textoVerMes: { fontSize: letra.base, fontWeight: '700', color: colores.marca },
  titulo: { fontSize: letra.base + 2, fontWeight: '800', color: colores.texto, marginTop: espacio.s },
});
