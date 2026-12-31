import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fechaHoraLatina } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Insignia } from '@/components/insignia';
import { Seccion, SeccionPlegable, estilosSeccion as e } from '@/components/seccion';
import { urlAdjunto } from '@/lib/archivos';
import { type FichaOt } from '@/lib/ficha';
import { Miniatura } from '@/components/formulario/fotos';
import { colores, espacio, letra } from '@/theme';
import { ESTADO_ORDEN } from '@/utils/ordenes';

const fecha = (v: string | null) => (v ? fechaHoraLatina(v) : '—');

/**
 * Partes de la OT que se ven en la app (ADR 191): Fotos y archivos (solo para ver lo que mandó la oficina) e
 * Historial. Los datos de la OT, los asignados y los comentarios quedan en el panel.
 */

/** Fotos y archivos de la OT: para ver lo que mandó el coordinador o el jefe de área. Si no hay, no se muestra. */
export function ArchivosOt({ ficha, alError }: { ficha: FichaOt; alError: (mensaje: string) => void }) {
  async function abrir(id: string) {
    const url = await urlAdjunto(id).catch(() => null);
    if (url) void Linking.openURL(url);
    else alError(textos.mensajes.noSePudoAbrirArchivo);
  }
  if (ficha.archivos.length === 0) return null;
  return (
    <Seccion titulo={textos.titulos.fotosArchivos}>
      <View style={m.grilla}>
        {ficha.archivos.map((a) => (
          <Pressable key={a.id} accessibilityRole="link" accessibilityLabel={a.nombre} onPress={() => void abrir(a.id)} style={m.celda}>
            {a.esFoto ? (
              <Miniatura adjunto={{ adjunto_id: a.id }} lado={96} />
            ) : (
              <View style={m.icono}>
                <Ionicons name={a.esVideo ? 'play-circle' : 'document-text-outline'} size={40} color={colores.marca} />
              </View>
            )}
            <Text style={m.nombre} numberOfLines={1}>
              {a.nombre}
            </Text>
            <Text style={m.fecha}>{fecha(a.fecha)}</Text>
          </Pressable>
        ))}
      </View>
    </Seccion>
  );
}

export function HistorialOt({ ficha }: { ficha: FichaOt }) {
  // Lo último que pasó, con su motivo (por qué se devolvió): se ve aunque el historial esté cerrado.
  const ultimo = [...ficha.historial].sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  return (
    <SeccionPlegable
      titulo={textos.titulos.historial}
      cantidad={ficha.historial.length}
      resumen={
        ultimo?.motivo ? (
          <View style={e.renglon}>
            <View style={e.fila}>
              <Insignia tono={ESTADO_ORDEN[ultimo.a].tono} texto={ESTADO_ORDEN[ultimo.a].texto} />
            </View>
            <Text style={e.texto}>{ultimo.motivo}</Text>
          </View>
        ) : null
      }
    >
      {ficha.historial.map((h, i) => (
        <View key={`${h.fecha}-${i}`} style={e.renglon}>
          <View style={e.fila}>
            {h.de ? (
              <>
                <Insignia tono={ESTADO_ORDEN[h.de].tono} texto={ESTADO_ORDEN[h.de].texto} />
                <Text style={e.meta}>→</Text>
              </>
            ) : null}
            <Insignia tono={ESTADO_ORDEN[h.a].tono} texto={ESTADO_ORDEN[h.a].texto} />
          </View>
          <Text style={e.meta}>
            {fecha(h.fecha)}
            {h.por ? ` · ${h.por}` : ''}
          </Text>
          {h.motivo ? <Text style={e.texto}>{h.motivo}</Text> : null}
        </View>
      ))}
    </SeccionPlegable>
  );
}

/** Miniaturas de fotos y videos (ADR 149): se ve qué se subió sin abrir cada archivo. */
const m = StyleSheet.create({
  grilla: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
  celda: { width: 96, gap: 4 },
  icono: { width: 96, height: 96, borderRadius: 8, backgroundColor: colores.superficie, alignItems: 'center', justifyContent: 'center' },
  nombre: { fontSize: letra.chica, color: colores.texto },
  fecha: { fontSize: 12, color: colores.texto2 },
});
