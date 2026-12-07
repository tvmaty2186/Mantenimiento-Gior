import { StyleSheet, Text, View } from 'react-native';
import { textos } from '@gior/ui/textos';
import { useActualizaciones, type EstadoActualizacion } from '@/lib/actualizaciones';
import { versionApp } from '@/lib/errores';
import { Aviso } from './aviso';
import { Boton } from './boton';
import { colores, espacio, letra } from '@/theme';

const MENSAJE: Partial<Record<EstadoActualizacion, { tono: 'info' | 'exito' | 'alerta'; texto: string }>> = {
  buscando: { tono: 'info', texto: textos.mensajes.buscandoActualizaciones },
  al_dia: { tono: 'exito', texto: textos.mensajes.ultimaVersion },
  descargando: { tono: 'info', texto: textos.mensajes.descargandoActualizacion },
  lista: { tono: 'exito', texto: textos.mensajes.actualizacionLista },
  no_disponible: { tono: 'alerta', texto: textos.mensajes.sinActualizacionesAca },
  sin_conexion: { tono: 'alerta', texto: textos.mensajes.sinConexion },
};

/** Versión de la app, "Buscar actualizaciones" y, si ya bajó una, "Actualizar ahora" (ADR 064). */
export function Actualizaciones() {
  const { estado, buscar, aplicar } = useActualizaciones();
  const m = MENSAJE[estado];
  return (
    <View style={estilos.caja}>
      {m ? <Aviso tono={m.tono}>{m.texto}</Aviso> : null}
      {estado === 'lista' ? (
        <Boton onPress={aplicar}>{textos.botones.actualizarAhora}</Boton>
      ) : (
        <Boton variante="secundario" cargando={estado === 'buscando' || estado === 'descargando'} onPress={buscar}>
          {textos.botones.buscarActualizaciones}
        </Boton>
      )}
      <Text style={estilos.version}>{`${textos.etiquetas.versionSistema}: ${versionApp()}`}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: espacio.m },
  version: { fontSize: letra.chica, color: colores.texto2, textAlign: 'center' },
});
