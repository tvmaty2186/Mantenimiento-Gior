import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { colorCuadrilla, type EstadoMiCuadrilla, type MiCuadrilla, type VehiculoEnUso } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { miCuadrilla, responderCuadrilla, salirDeCuadrilla } from '@/lib/cuadrillas';
import { useSesion } from '@/lib/sesion';
import { colores, espacio, letra } from '@/theme';
import { companerosDeHoy, vistaCuadrilla, type VistaCuadrilla } from '@/utils/cuadrillas';
import { mensajeError } from '@/utils/errores';
import { hoyArgentina } from '@/utils/materiales';

const ASPECTO: Record<VistaCuadrilla['estado'], { fondo: string; borde: string; icono: 'group-add' | 'hourglass-top' | 'groups' }> = {
  invitado: { fondo: colores.alertaSuave, borde: colores.alerta, icono: 'group-add' },
  espera: { fondo: colores.infoSuave, borde: colores.info, icono: 'hourglass-top' },
  juntos: { fondo: colores.exitoSuave, borde: colores.exito, icono: 'groups' },
};

/**
 * Con quién trabaja hoy (ADR 154): la misma tarjeta en Inicio y en Informe diario. Solo, invitado, esperando que
 * confirmen o en cuadrilla; también las que el coordinador dejó armadas para otro día.
 */
export function TarjetaCuadrilla({ alCambiar, alSaberCompaneros }: { alCambiar?: () => unknown; alSaberCompaneros?: (nombres: string[]) => void }) {
  const { sesion, empresa } = useSesion();
  const [datos, setDatos] = useState<EstadoMiCuadrilla | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const usuarioId = sesion?.user.id ?? '';
  const hoy = hoyArgentina();

  const cargar = useCallback(async () => {
    if (!empresa || !usuarioId) return;
    try {
      const r = (await miCuadrilla(empresa.id, usuarioId)).datos;
      setDatos(r);
      alSaberCompaneros?.(companerosDeHoy(r.cuadrillas, usuarioId, hoyArgentina()));
    } catch {
      // Sin señal y sin nada guardado: no se muestra; Inicio ya avisa que no hay conexión.
    }
  }, [empresa, usuarioId, alSaberCompaneros]);

  // Mientras está a la vista se fija cada medio minuto si el compañero ya confirmó.
  useFocusEffect(
    useCallback(() => {
      void cargar();
      const t = setInterval(() => void cargar(), 30_000);
      return () => clearInterval(t);
    }, [cargar]),
  );

  const hacer = async (clave: string, accion: () => Promise<void>) => {
    setOcupado(clave);
    try {
      await accion();
      setError(null);
      await alCambiar?.();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      await cargar();
      setOcupado(null);
    }
  };

  if (!datos?.puede) return null;
  const deHoy = datos.cuadrillas.some((c) => c.fecha === hoy);
  return (
    <View style={{ gap: espacio.m }}>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {datos.cuadrillas.map((c) => (
        <Una key={c.integranteId} c={c} usuarioId={usuarioId} hoy={hoy} ocupado={ocupado} hacer={hacer} conVehiculos={datos.vehiculos.length > 0} />
      ))}
      {!deHoy && datos.vehiculos.length === 0 ? (
        // Sin vehículos, una sola línea (ADR 180): lo importante del inicio queda más arriba.
        <View style={[estilos.linea, { backgroundColor: colores.fondo, borderColor: colores.borde }]} accessibilityLabel={textos.mensajes.hoyTrabajasSolo}>
          <MaterialIcons name="person" size={24} color={colores.texto} />
          <Text style={[estilos.detalle, { flex: 1 }]}>
            {textos.mensajes.hoyTrabajasSolo}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/cuadrilla')} style={estilos.enlace}>
            <Text style={estilos.textoEnlace} numberOfLines={1}>
              {textos.botones.armarCuadrilla}
            </Text>
          </Pressable>
        </View>
      ) : !deHoy ? (
        <View style={[estilos.caja, { backgroundColor: colores.fondo, borderColor: colores.borde }]} accessibilityLabel={textos.mensajes.hoyTrabajasSolo}>
          <View style={estilos.arriba}>
            <MaterialIcons name="person" size={28} color={colores.texto2} />
            <Text style={[estilos.titulo, { flex: 1 }]}>{textos.mensajes.hoyTrabajasSolo}</Text>
          </View>
          {datos.vehiculos.length > 0 ? <VehiculoDeHoy v={datos.vehiculo} /> : null}
          <Boton variante="secundario" onPress={() => router.push('/cuadrilla')}>
            {textos.botones.armarCuadrilla}
          </Boton>
        </View>
      ) : null}
    </View>
  );
}

function Una({
  c,
  usuarioId,
  hoy,
  ocupado,
  hacer,
  conVehiculos,
}: {
  c: MiCuadrilla;
  usuarioId: string;
  hoy: string;
  ocupado: string | null;
  hacer: (clave: string, accion: () => Promise<void>) => Promise<void>;
  conVehiculos: boolean;
}) {
  const v = vistaCuadrilla(c, usuarioId, hoy);
  const a = ASPECTO[v.estado];
  const id = c.integranteId;
  const boton = (clave: string, texto: string, accion: () => void, variante: 'principal' | 'secundario' = 'secundario') => (
    <View key={clave} style={estilos.boton}>
      <Boton variante={variante} cargando={ocupado === clave} deshabilitado={ocupado !== null} onPress={accion}>
        {texto}
      </Boton>
    </View>
  );
  const responder = (integrante: string) => (
    <View style={estilos.botones}>
      {boton(`si-${integrante}`, textos.botones.confirmarCuadrilla, () => void hacer(`si-${integrante}`, () => responderCuadrilla(integrante, true)), 'principal')}
      {boton(`no-${integrante}`, textos.botones.noEstoyConEl, () => void hacer(`no-${integrante}`, () => responderCuadrilla(integrante, false)))}
    </View>
  );
  const salir = (texto: string) => boton(`salir-${id}`, texto, () => void hacer(`salir-${id}`, () => salirDeCuadrilla(id)));
  return (
    <View style={[estilos.caja, { backgroundColor: a.fondo, borderColor: a.borde }]} accessibilityLabel={v.titulo}>
      <View style={estilos.arriba}>
        <View style={[estilos.circulo, { backgroundColor: a.borde }]}>
          <MaterialIcons name={a.icono} size={24} color={colores.fondo} />
        </View>
        <View style={estilos.textos}>
          <Text style={estilos.titulo}>{v.titulo}</Text>
          {v.detalles.map((d) => (
            <Text key={d} style={estilos.detalle}>
              {d.charAt(0).toUpperCase() + d.slice(1)}
            </Text>
          ))}
          {v.estado === 'juntos' ? (
            <View style={[estilos.chapa, { backgroundColor: colorCuadrilla(c.numero) }]}>
              <Text style={estilos.textoChapa}>{textos.etiquetas.cuadrillaN.replace('{n}', String(c.numero))}</Text>
            </View>
          ) : null}
        </View>
      </View>
      {v.estado === 'juntos' && c.fecha === hoy && conVehiculos ? <VehiculoDeHoy v={c.vehiculo} conOtros /> : null}
      {v.pedidos.map((p) => (
        <View key={p.integranteId} style={estilos.pedido}>
          <Text style={estilos.tituloPedido}>{p.titulo}</Text>
          {responder(p.integranteId)}
        </View>
      ))}
      {v.estado === 'invitado' ? responder(id) : null}
      {v.estado === 'espera' ? <View style={estilos.botones}>{salir(textos.botones.cancelarPedido)}</View> : null}
      {v.estado === 'juntos' ? (
        <View style={estilos.botones}>
          {c.fecha === hoy ? boton('sumar', textos.botones.sumarAAlguien, () => router.push({ pathname: '/cuadrilla', params: { sumar: c.cuadrillaId } })) : null}
          {c.fecha === hoy ? boton('cambiar', textos.botones.cambiarCuadrilla, () => router.push('/cuadrilla')) : null}
          {salir(textos.botones.salirDeCuadrilla)}
        </View>
      ) : null}
    </View>
  );
}

/** En qué va hoy y quién lo tiene a su nombre; se toma y se entrega en Vehículo asignado (ADR 156). */
function VehiculoDeHoy({ v, conOtros = false }: { v: VehiculoEnUso | null; conOtros?: boolean }) {
  const t = textos.vehiculos;
  const quien = v?.conductor && (conOtros || v.pendiente) ? (v.pendiente ? t.faltaQueReciba : textos.etiquetas.loTiene).replace('{quien}', v.conductor) : null;
  return (
    <View style={estilos.vehiculo}>
      <View style={estilos.arriba}>
        <MaterialIcons name="local-shipping" size={28} color={colores.texto2} />
        <View style={estilos.textos}>
          <Text style={estilos.titulo}>{v ? textos.etiquetas.loLlevas.replace('{vehiculo}', v.nombre) : textos.mensajes.sinVehiculoHoy}</Text>
          {v ? <Text style={estilos.detalle}>{[quien, v.patente].filter(Boolean).join(' · ')}</Text> : null}
        </View>
      </View>
      <Boton variante="secundario" onPress={() => router.push('/vehiculo')}>
        {v ? t.verVehiculoBoton : textos.botones.elegirVehiculo}
      </Boton>
    </View>
  );
}

const estilos = StyleSheet.create({
  vehiculo: { backgroundColor: colores.fondo, borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.m + 4, gap: espacio.m },
  caja: { borderWidth: 1, borderRadius: 12, padding: espacio.l, gap: espacio.m + 4 },
  arriba: { flexDirection: 'row', alignItems: 'center', gap: espacio.m + 4 },
  circulo: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1, gap: 2 },
  titulo: { fontSize: letra.base + 1, fontWeight: '700', color: colores.texto },
  detalle: { fontSize: letra.base, color: colores.texto },
  chapa: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: espacio.m + 4, paddingVertical: 3, marginTop: espacio.s },
  textoChapa: { fontSize: letra.chica, fontWeight: '700', color: colores.fondo },
  pedido: { backgroundColor: colores.alertaSuave, borderWidth: 1, borderColor: colores.alerta, borderRadius: 8, padding: espacio.m + 4, gap: espacio.m },
  tituloPedido: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  // Uno al lado del otro si entran; con letra grande, uno abajo del otro.
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
  boton: { flexGrow: 1 },
  linea: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, borderWidth: 1, borderRadius: 12, paddingLeft: espacio.l, paddingRight: espacio.s, minHeight: 56 },
  enlace: { minHeight: 48, justifyContent: 'center', paddingHorizontal: espacio.m },
  textoEnlace: { fontSize: letra.base, fontWeight: '700', color: colores.marca, textDecorationLine: 'underline' },
});
