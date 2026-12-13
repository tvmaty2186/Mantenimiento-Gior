import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Pantalla } from '@/components/pantalla';
import { catalogo, pedirMateriales, type ArticuloApp } from '@/lib/materiales';
import { useSesion } from '@/lib/sesion';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { CATEGORIAS, prepararRenglones, type CategoriaPedido, type RenglonPedido } from '@/utils/materiales';

const VACIO: RenglonPedido = { articuloId: null, descripcion: '', cantidad: '1' };

/** Botón que se elige (categoría, urgente): marcado con borde y fondo de la marca. */
function Opcion({ texto, elegida, onPress }: { texto: string; elegida: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: elegida }}
      onPress={onPress}
      style={[estilos.opcion, elegida && estilos.opcionElegida]}
    >
      <Text style={[estilos.textoOpcion, elegida && { color: colores.marca, fontWeight: '700' }]}>{elegida ? `✓ ${texto}` : texto}</Text>
    </Pressable>
  );
}

/** Pedir materiales desde la app (ADR 069): categoría, qué y cuánto, y si es urgente. Desde una OT queda unida a ella. */
export default function Pedir() {
  const { empresa } = useSesion();
  const { ot, otCodigo } = useLocalSearchParams<{ ot?: string; otCodigo?: string }>();
  const [categoria, setCategoria] = useState<CategoriaPedido>('repuesto');
  const [renglones, setRenglones] = useState<RenglonPedido[]>([{ ...VACIO }]);
  const [urgente, setUrgente] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [articulos, setArticulos] = useState<ArticuloApp[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!empresa) return;
    catalogo(empresa.id)
      .then((r) => setArticulos(r.datos))
      .catch(() => setArticulos([]));
  }, [empresa]);

  const cambiar = (i: number, cambio: Partial<RenglonPedido>) => setRenglones((rs) => rs.map((r, j) => (j === i ? { ...r, ...cambio } : r)));

  const enviar = async () => {
    if (!empresa) return;
    const p = prepararRenglones(renglones);
    if (!p.ok) {
      setError(p.mensaje);
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await pedirMateriales(empresa.id, { categoria, otId: ot ?? null, urgente, motivo: motivo.trim() || null, items: p.items });
      router.replace({ pathname: '/materiales', params: { creada: '1' } });
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.sinConexion : mensajeError(e));
      setEnviando(false);
    }
  };

  return (
    <Pantalla>
      {ot && otCodigo ? <Aviso tono="info">{`${textos.etiquetas.paraLaOt}: ${otCodigo}`}</Aviso> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      <Text style={estilos.etiqueta}>{textos.etiquetas.categoria}</Text>
      <View style={estilos.grilla}>
        {CATEGORIAS.map((c) => (
          <Opcion key={c.id} texto={c.texto} elegida={c.id === categoria} onPress={() => setCategoria(c.id)} />
        ))}
      </View>
      {renglones.map((r, i) => {
        const buscado = r.descripcion.trim().toLowerCase();
        const sugeridos =
          !r.articuloId && buscado.length >= 2
            ? articulos.filter((a) => a.nombre.toLowerCase().includes(buscado) || a.codigo?.toLowerCase().includes(buscado)).slice(0, 5)
            : [];
        return (
          <View key={i} style={estilos.renglon}>
            <Campo
              etiqueta={textos.etiquetas.queNecesitas}
              value={r.descripcion}
              onChangeText={(t) => cambiar(i, { descripcion: t, articuloId: null })}
              maxLength={120}
            />
            {sugeridos.map((a) => (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                onPress={() => cambiar(i, { articuloId: a.id, descripcion: a.nombre })}
                style={({ pressed }) => [estilos.sugerido, pressed && { backgroundColor: colores.marcaSuave }]}
              >
                <Text style={estilos.textoOpcion}>{a.codigo ? `${a.codigo} · ${a.nombre}` : a.nombre}</Text>
              </Pressable>
            ))}
            <Campo
              etiqueta={textos.etiquetas.cantidad}
              value={r.cantidad}
              onChangeText={(t) => cambiar(i, { cantidad: t })}
              keyboardType="decimal-pad"
              maxLength={9}
            />
            {renglones.length > 1 ? (
              <Boton variante="secundario" onPress={() => setRenglones((rs) => rs.filter((_, j) => j !== i))}>
                {textos.botones.quitar}
              </Boton>
            ) : null}
          </View>
        );
      })}
      {renglones.length < 30 ? (
        <Boton variante="secundario" onPress={() => setRenglones((rs) => [...rs, { ...VACIO }])}>
          {textos.botones.agregarOtro}
        </Boton>
      ) : null}
      <Opcion texto={textos.etiquetas.esUrgente} elegida={urgente} onPress={() => setUrgente(!urgente)} />
      <Campo etiqueta={textos.etiquetas.motivo} opcional value={motivo} onChangeText={setMotivo} maxLength={500} multiline />
      <Boton onPress={enviar} cargando={enviando}>
        {textos.botones.enviarPedido}
      </Boton>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  etiqueta: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
  opcion: {
    minHeight: ALTO_TACTIL,
    justifyContent: 'center',
    paddingHorizontal: espacio.l,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: 8,
    backgroundColor: colores.fondo,
  },
  opcionElegida: { borderColor: colores.marca, backgroundColor: colores.marcaSuave },
  textoOpcion: { fontSize: letra.base, color: colores.texto },
  renglon: { gap: espacio.m, borderTopWidth: 1, borderTopColor: colores.borde, paddingTop: espacio.l },
  sugerido: { minHeight: ALTO_TACTIL, justifyContent: 'center', paddingHorizontal: espacio.l, borderWidth: 1, borderColor: colores.borde, borderRadius: 8 },
});
