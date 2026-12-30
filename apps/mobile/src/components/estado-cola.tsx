import { StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { horaLatina } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { descartar, useCola } from '@/lib/cola';
import { colores, espacio, letra } from '@/theme';
import type { ItemCola } from '@/utils/cola';
import { textoAccion } from '@/utils/ordenes';

const hora = (iso: string) => horaLatina(iso);
const t = textos.tecnicos;

function queEra(i: ItemCola) {
  if (i.tipo === 'estado') return `${i.codigo} · ${textoAccion(i.estado, i.estadoAnterior)}`;
  if (i.tipo === 'visita') return `${i.marca === 'llegada' ? textos.botones.llegue : textos.botones.meFui} · ${i.localNombre}`;
  if (i.tipo === 'pedido') return t.pedidoMateriales;
  return i.nombre;
}

/** Texto de la franja: "Sin señal · datos de las 10:32 · 1 cambio por enviar". Null si no hay nada que avisar. */
export function textoFranja(guardadoEn: string | null, pendientes: number): string | null {
  const partes: string[] = [];
  if (guardadoEn) partes.push(t.sinSenalDatosDe.replace('{hora}', hora(guardadoEn)));
  if (pendientes) partes.push(pendientes === 1 ? t.unCambioPorEnviar : t.cambiosPorEnviar.replace('{n}', String(pendientes)));
  return partes.length ? partes.join(' · ') : null;
}

/** Franja de sin señal (ADR 062 y 180): una sola, con la nube tachada. Sola, sin la cola (avisos, herramientas). */
export function FranjaSinSenal({ texto }: { texto: string }) {
  return (
    <View accessibilityRole="summary" style={estilos.franja}>
      <MaterialIcons name="cloud-off" size={22} color={colores.alerta} />
      <Text style={estilos.texto}>{texto}</Text>
    </View>
  );
}

/**
 * Trabajo sin señal (ADR 062): una sola franja con lo guardado que se ve y lo que falta mandar (ADR 180), y aparte,
 * en rojo, lo que la base no aceptó, hasta que el técnico toca "Entendido".
 */
export function EstadoCola({ usuarioId, guardadoEn }: { usuarioId: string; guardadoEn: string | null }) {
  const { pendientes, rechazadas } = useCola(usuarioId);
  const franja = textoFranja(guardadoEn, pendientes.length);
  if (!franja && rechazadas.length === 0) return null;
  return (
    <View style={estilos.caja}>
      {franja ? <FranjaSinSenal texto={franja} /> : null}
      {rechazadas.map((i) => (
        <View key={i.id} style={estilos.caja}>
          <Aviso tono="peligro">{`${textos.mensajes.noSeEnvio}: ${queEra(i)} (${hora(i.hora)}). ${i.rechazo ?? ''}`}</Aviso>
          <Boton variante="secundario" onPress={() => descartar(usuarioId, i.id)}>
            {textos.botones.entendido}
          </Boton>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: espacio.m },
  franja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.m,
    backgroundColor: colores.alertaSuave,
    borderColor: colores.alerta,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: espacio.m,
    paddingVertical: espacio.m,
  },
  texto: { flex: 1, fontSize: letra.base, fontWeight: '600', color: colores.texto },
});
