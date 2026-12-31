import { useState, type ReactNode } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { useActualizaciones, type EstadoActualizacion } from '@/lib/actualizaciones';
import { versionApp } from '@/lib/errores';
import { useSinLeer } from '@/lib/notificaciones';
import { useSesion } from '@/lib/sesion';
import { PANEL_URL } from '@/utils/perfil';
import { Aviso } from './aviso';
import { useConfirmar } from './confirmar';
import { cambiarModoSol } from '@/lib/modo-sol';
import { ALTO_TACTIL, colores, espacio, letra, modoSol } from '@/theme';

/** Botón de ícono de la barra de arriba (48 × 48, doc 11). */
function BotonBarra({
  icono,
  etiqueta,
  onPress,
  marca,
  cantidad,
}: {
  icono: 'menu' | 'more-vert' | 'notifications' | 'notifications-none' | 'arrow-back';
  etiqueta: string;
  onPress: () => void;
  marca?: boolean;
  cantidad?: number;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={etiqueta} onPress={onPress} hitSlop={4} style={estilos.botonBarra}>
      <MaterialIcons name={icono} size={26} color={colores.sobreMarca} />
      {marca ? <View style={estilos.punto} /> : null}
      {cantidad ? (
        <View style={estilos.globo}>
          <Text style={estilos.numeroGlobo}>{cantidad > 99 ? '99+' : String(cantidad)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Campanita de avisos: muestra cuántos faltan leer y abre la lista (ADR 066). */
export function CampanaAvisos() {
  const n = useSinLeer();
  const ruta = usePathname();
  return (
    <BotonBarra
      icono={n ? 'notifications' : 'notifications-none'}
      etiqueta={n ? `${textos.titulos.avisos}: ${n} ${textos.estados.sinLeer.toLowerCase()}` : textos.titulos.avisos}
      cantidad={n}
      onPress={() => {
        if (ruta !== '/avisos') router.navigate('/avisos');
      }}
    />
  );
}

/** Volver a la pantalla anterior; si se abrió directo (por ejemplo desde un aviso push), al inicio (ADR 084). */
export function BotonVolver() {
  return (
    <BotonBarra
      icono="arrow-back"
      etiqueta={textos.botones.volver}
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }}
    />
  );
}

/** Lo que va arriba a la derecha: campanita y tres puntitos. */
export function BarraDerecha() {
  return (
    <View style={estilos.barraDerecha}>
      <CampanaAvisos />
      <MenuOpciones />
    </View>
  );
}

function Opcion({ texto, onPress, peligro, activa }: { texto: string; onPress: () => void; peligro?: boolean; activa?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!activa }}
      onPress={onPress}
      style={({ pressed }) => [estilos.opcion, activa && estilos.opcionActiva, pressed && estilos.apretada]}
    >
      <Text
        numberOfLines={1}
        style={[estilos.textoOpcion, peligro && { color: colores.peligro }, activa && { color: colores.marca, fontWeight: '700' }]}
      >
        {texto}
      </Text>
    </Pressable>
  );
}

function Hoja({ visible, cerrar, lado, children }: { visible: boolean; cerrar: () => void; lado: 'izquierda' | 'derecha'; children: ReactNode }) {
  // ADR 188: el menú lateral llega hasta abajo, pero sus opciones quedan arriba de la barra de navegación de Android.
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={cerrar} statusBarTranslucent navigationBarTranslucent>
      <Pressable accessibilityLabel={textos.botones.cerrarMenu} style={estilos.fondo} onPress={cerrar}>
        <Pressable
          style={lado === 'izquierda' ? [estilos.lateral, { paddingTop: insets.top, paddingBottom: espacio.l + insets.bottom }] : [estilos.desplegable, { marginTop: insets.top }]}
          onPress={() => undefined}
        >
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const MENSAJE: Partial<Record<EstadoActualizacion, { tono: 'info' | 'exito' | 'alerta'; texto: string }>> = {
  buscando: { tono: 'info', texto: textos.mensajes.buscandoActualizaciones },
  al_dia: { tono: 'exito', texto: textos.mensajes.ultimaVersion },
  descargando: { tono: 'info', texto: textos.mensajes.descargandoActualizacion },
  lista: { tono: 'exito', texto: textos.mensajes.actualizacionLista },
  no_disponible: { tono: 'alerta', texto: textos.mensajes.sinActualizacionesAca },
  sin_conexion: { tono: 'alerta', texto: textos.mensajes.sinConexion },
};

/** Menú de la derecha (tres puntitos): actualizaciones, cambiar empresa, salir y versión (ADR 064). */
export function MenuOpciones() {
  const [abierto, setAbierto] = useState(false);
  const [pedido, setPedido] = useState(false);
  const { empresas, elegirEmpresa, salir } = useSesion();
  const { estado, buscar, aplicar } = useActualizaciones();
  const [dialogo, confirmar] = useConfirmar();
  const m = pedido || estado === 'lista' ? MENSAJE[estado] : undefined;
  const cerrar = () => {
    setAbierto(false);
    setPedido(false);
  };
  return (
    <>
      <BotonBarra icono="more-vert" etiqueta={textos.botones.masOpciones} onPress={() => setAbierto(true)} marca={estado === 'lista'} />
      {dialogo}
      <Hoja visible={abierto} cerrar={cerrar} lado="derecha">
        {m ? (
          <View style={{ padding: espacio.m }}>
            <Aviso tono={m.tono}>{m.texto}</Aviso>
          </View>
        ) : null}
        {estado === 'lista' ? (
          <Opcion texto={textos.botones.actualizarAhora} onPress={aplicar} />
        ) : (
          <Opcion
            texto={textos.botones.buscarActualizaciones}
            onPress={() => {
              setPedido(true);
              buscar();
            }}
          />
        )}
        {empresas.length > 1 ? (
          <Opcion
            texto={textos.botones.cambiarEmpresa}
            onPress={() => {
              cerrar();
              elegirEmpresa(null);
            }}
          />
        ) : null}
        {/* Alto contraste para leer al sol (ADR 180): un toque y la app se vuelve a abrir así. */}
        <Opcion texto={modoSol ? textos.tecnicos.apagarModoSol : textos.tecnicos.prenderModoSol} activa={modoSol} onPress={() => void cambiarModoSol()} />
        <Opcion texto={textos.botones.privacidad} onPress={() => void Linking.openURL(`${PANEL_URL}/privacidad`)} />
        <Opcion
          texto={textos.botones.salir}
          peligro
          onPress={async () => {
            cerrar();
            const ok = await confirmar({ titulo: textos.tecnicos.salirTitulo, texto: textos.tecnicos.salirTexto, si: textos.botones.salir, peligro: true });
            if (ok) void salir();
          }}
        />
        <Text style={estilos.version}>{`${textos.etiquetas.versionSistema}: ${versionApp()}`}</Text>
      </Hoja>
    </>
  );
}

const estilos = StyleSheet.create({
  botonBarra: { width: ALTO_TACTIL, height: ALTO_TACTIL, alignItems: 'center', justifyContent: 'center' },
  punto: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colores.alerta,
    borderWidth: 1,
    borderColor: colores.sobreMarca,
  },
  barraDerecha: { flexDirection: 'row', alignItems: 'center' },
  globo: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colores.peligro,
    borderWidth: 1,
    borderColor: colores.sobreMarca,
  },
  numeroGlobo: { color: colores.sobreMarca, fontSize: 12, fontWeight: '700' },
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  lateral: { width: '78%', maxWidth: 320, height: '100%', backgroundColor: colores.fondo, paddingBottom: espacio.l },
  desplegable: {
    position: 'absolute',
    top: 56,
    right: espacio.m,
    minWidth: 240,
    maxWidth: '90%',
    backgroundColor: colores.fondo,
    borderRadius: 8,
    paddingVertical: espacio.s,
    elevation: 6,
  },
  cabeceraLateral: {
    backgroundColor: colores.marca,
    paddingHorizontal: espacio.l,
    paddingTop: 48,
    paddingBottom: espacio.l,
    marginBottom: espacio.m,
    gap: espacio.s,
  },
  tituloLateral: { color: colores.sobreMarca, fontSize: letra.grande, fontWeight: '700' },
  subtituloLateral: { color: colores.sobreMarca, fontSize: letra.base },
  opcion: { minHeight: ALTO_TACTIL, justifyContent: 'center', paddingHorizontal: espacio.l },
  opcionActiva: { backgroundColor: colores.marcaSuave },
  apretada: { backgroundColor: colores.superficie },
  textoOpcion: { fontSize: letra.base, color: colores.texto },
  version: { fontSize: letra.chica, color: colores.texto2, paddingHorizontal: espacio.l, paddingVertical: espacio.m },
});
