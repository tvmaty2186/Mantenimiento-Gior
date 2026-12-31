import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { textos } from '@gior/ui/textos';
import { Boton } from './boton';
import { Text } from '@/components/texto';
import { abiertoInicial, cerrarAbierto } from '@/utils/renglones';
import type { EstadoSolicitud } from '@/utils/materiales';
import { ALTO_TACTIL, colores, espacio, letra, type Tono } from '@/theme';

/**
 * Renglones que se confirman de a uno (ADR 196): el abierto muestra sus campos con **Confirmar** y **Quitar**;
 * confirmado, queda como una línea con **Editar** y **Quitar**, y abajo se agrega otro. Antes de abrir otro o de
 * agregar, el abierto se confirma solo si está bien; si quedó vacío se descarta; si está a medias, dice qué falta.
 */
export function useRenglones<T>({
  lista, poner, nuevo, vacio, problema,
}: {
  lista: T[];
  poner: (l: T[]) => void;
  nuevo: () => T;
  vacio: (r: T) => boolean;
  problema: (r: T) => string | null;
}) {
  const [abierto, setAbierto] = useState<number | null>(() => abiertoInicial(lista, problema));
  const [error, setError] = useState<string | null>(null);

  /** Cierra el abierto y devuelve la lista nueva (y qué renglón se descartó), o null si no se puede. */
  const cerrar = () => {
    const r = cerrarAbierto(lista, abierto, vacio, problema);
    if (!r.ok) {
      setError(r.error);
      return null;
    }
    setError(null);
    if (r.quitado !== null) poner(r.lista);
    return r;
  };
  return {
    abierto,
    error,
    confirmar: () => {
      if (cerrar()) setAbierto(null);
    },
    abrir: (i: number) => {
      const r = cerrar();
      if (r) setAbierto(r.quitado !== null && r.quitado < i ? i - 1 : i);
    },
    agregar: () => {
      const r = cerrar();
      if (!r) return;
      const l = [...r.lista, nuevo()];
      poner(l);
      setAbierto(l.length - 1);
    },
    quitar: (i: number) => {
      poner(lista.filter((_, j) => j !== i));
      setError(null);
      if (abierto === i) setAbierto(null);
      else if (abierto !== null && abierto > i) setAbierto(abierto - 1);
    },
    /** Al mandar todo: lo abierto bien escrito cuenta igual; a medias, frena y dice qué falta. */
    listoParaMandar: () => {
      const r = cerrar();
      if (r) setAbierto(null);
      return r ? r.lista : null;
    },
  };
}

/** Renglón confirmado: la línea ("1 l · Pintura blanca"), su aclaración si tiene, y Editar / Quitar. */
export function RenglonConfirmado({ linea, detalle, alEditar, alQuitar }: { linea: string; detalle?: string | null; alEditar: () => void; alQuitar: () => void }) {
  return (
    <View style={estilos.confirmado}>
      <Ionicons name="checkmark-circle" size={22} color={colores.exito} />
      <View style={estilos.textos}>
        <Text style={estilos.linea}>{linea}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
      </View>
      <BotonIcono icono="create-outline" etiqueta={`${textos.botones.editar} ${linea}`} onPress={alEditar} />
      <BotonIcono icono="trash-outline" etiqueta={`${textos.botones.quitar} ${linea}`} onPress={alQuitar} />
    </View>
  );
}

type Icono = ComponentProps<typeof Ionicons>['name'];

export const ICONO_PEDIDO: Record<EstadoSolicitud, Icono> = {
  nueva: 'time-outline',
  en_panol: 'time-outline',
  en_compras: 'cart-outline',
  para_retirar: 'bag-check-outline',
  entregada: 'checkmark-circle',
  rechazada: 'close-circle',
  cancelada: 'close-circle-outline',
};

/** Un material ya pedido (ADR 200): la línea igual que en Materiales usados y, abajo, cómo va. No se edita. */
export function RenglonPedidoOt({ linea, detalle, tono, icono, estado, progreso }: {
  linea: string; detalle?: string | null; tono: Tono; icono: Icono; estado: string; progreso?: string | null;
}) {
  const color = tono === 'neutro' ? colores.texto2 : colores[tono];
  return (
    <View style={estilos.confirmado}>
      <Ionicons name={icono} size={22} color={color} />
      <View style={estilos.textos}>
        <Text style={estilos.linea}>{linea}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
        <Text style={[estilos.estado, { color }]}>{estado}</Text>
        {progreso ? <Text style={estilos.detalle}>{progreso}</Text> : null}
      </View>
    </View>
  );
}

/** Pie del renglón abierto: qué falta (si tocó Confirmar a medias), y Confirmar / Quitar en una línea. */
export function PieRenglonAbierto({ error, alConfirmar, alQuitar }: { error: string | null; alConfirmar: () => void; alQuitar?: () => void }) {
  return (
    <>
      {error ? (
        <Text accessibilityRole="alert" style={estilos.error}>
          {error}
        </Text>
      ) : null}
      <View style={estilos.botones}>
        {alQuitar ? (
          <View style={estilos.boton}>
            <Boton variante="secundario" onPress={alQuitar}>
              {textos.botones.quitar}
            </Boton>
          </View>
        ) : null}
        <View style={estilos.boton}>
          <Boton onPress={alConfirmar}>{textos.botones.confirmar}</Boton>
        </View>
      </View>
    </>
  );
}

function BotonIcono({ icono, etiqueta, onPress }: { icono: 'create-outline' | 'trash-outline'; etiqueta: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [estilos.icono, pressed && { backgroundColor: colores.marcaSuave }]}
    >
      <Ionicons name={icono} size={22} color={colores.marca} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  confirmado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio.s,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    paddingLeft: espacio.m,
    minHeight: ALTO_TACTIL + espacio.s,
  },
  textos: { flex: 1, paddingVertical: espacio.s },
  linea: { fontSize: letra.base, fontWeight: '600', color: colores.texto },
  detalle: { fontSize: letra.chica, color: colores.texto2 },
  estado: { fontSize: letra.chica, fontWeight: '700' },
  icono: { width: ALTO_TACTIL, height: ALTO_TACTIL, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  botones: { flexDirection: 'row', gap: espacio.m },
  boton: { flex: 1 },
  error: { fontSize: letra.base, color: colores.peligro, fontWeight: '700' },
});
