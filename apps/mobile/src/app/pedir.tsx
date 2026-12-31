import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { coincideTexto, nombreUnidad } from '@gior/shared';
import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { SelectorUnidad } from '@/components/selector-unidad';
import { PieRenglonAbierto, RenglonConfirmado, useRenglones } from '@/components/renglon-material';
import { lineaMaterial, problemaRenglonPedido } from '@/utils/renglones';
import { FotoGuardada } from '@/components/foto-guardada';
import { Pantalla } from '@/components/pantalla';
import { Resultado } from '@/components/resultado';
import { useDeshacer } from '@/components/deshacer';
import { encolar, guardarAdjuntoLocal } from '@/lib/cola';
import { achicarFoto, subirArchivo } from '@/lib/archivos';
import { catalogo, pedirMateriales, type ArticuloApp } from '@/lib/materiales';
import { useSesion } from '@/lib/sesion';
import { ALTO_TACTIL, SEPARACION_BOTONES, colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { CATEGORIAS, intentoDePedido, prepararRenglones, type CategoriaPedido, type IntentoPedido, type RenglonPedido } from '@/utils/materiales';

/** Hasta 4 fotos por pedido (ADR 141): las saca quien pide. */
const MAX_FOTOS = 4;

const VACIO: RenglonPedido = { articuloId: null, descripcion: '', observaciones: '', cantidad: '1', unidad: 'u' };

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
  const { empresa, sesion } = useSesion();
  const [franjaDeshacer, ofrecerDeshacer] = useDeshacer();
  const { ot, otCodigo, motivo: motivoInicial, tarea } = useLocalSearchParams<{ ot?: string; otCodigo?: string; motivo?: string; tarea?: string }>();
  const [categoria, setCategoria] = useState<CategoriaPedido>('repuesto');
  const [renglones, setRenglones] = useState<RenglonPedido[]>([{ ...VACIO }]);
  const [urgente, setUrgente] = useState(false);
  const [motivo, setMotivo] = useState(motivoInicial ?? '');
  const [articulos, setArticulos] = useState<ArticuloApp[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [fotos, setFotos] = useState<string[]>([]);
  const intento = useRef<IntentoPedido | null>(null);

  useEffect(() => {
    if (!empresa) return;
    catalogo(empresa.id)
      .then((r) => setArticulos(r.datos))
      .catch(() => setArticulos([]));
  }, [empresa]);

  const cambiar = (i: number, cambio: Partial<RenglonPedido>) => setRenglones((rs) => rs.map((r, j) => (j === i ? { ...r, ...cambio } : r)));
  // Cada renglón se confirma y queda como una línea (ADR 196).
  const filas = useRenglones({
    lista: renglones,
    poner: setRenglones,
    nuevo: () => ({ ...VACIO }),
    vacio: (r) => !r.articuloId && !r.descripcion.trim() && !r.observaciones.trim() && !r.cantidad.trim(),
    problema: problemaRenglonPedido,
  });

  /** Desde una OT vuelve a esa OT, donde queda la lista de lo pedido (ADR 199); si no, a Mis pedidos. */
  const terminar = (operacion: string, params: { creada?: string; enCola?: string; fotoFallo?: string }) => {
    if (ot) router.dismissTo({ pathname: '/ot/[id]', params: { id: ot, pedido: operacion, ...params } });
    else router.replace({ pathname: '/materiales', params });
  };

  const enviar = async () => {
    if (!empresa) return;
    const lista = filas.listoParaMandar();
    if (!lista) return;
    const p = prepararRenglones(lista);
    if (!p.ok) {
      setError(p.mensaje);
      return;
    }
    setEnviando(true);
    setError(null);
    const datos = { categoria, otId: ot ?? null, tareaId: tarea ?? null, urgente, motivo: motivo.trim() || null, items: p.items };
    intento.current = intentoDePedido(intento.current, datos, Crypto.randomUUID);
    const { operacion } = intento.current;
    try {
      let id: string;
      try {
        id = await pedirMateriales(empresa.id, operacion, datos);
      } catch (e) {
        if (!esSinConexion(e) || !sesion) throw e;
        // Sin señal (ADR 180): queda en la cola de envío, como las OT, y se manda solo cuando vuelve.
        const copias: { uri_local: string; nombre: string }[] = [];
        for (const [n, uri] of fotos.entries()) {
          try {
            const c = guardarAdjuntoLocal(uri, `foto-${n + 1}.jpg`);
            copias.push({ uri_local: c.uri_local, nombre: `foto-${n + 1}.jpg` });
          } catch {
            // Si la foto no se puede copiar, el pedido igual se guarda.
          }
        }
        const lineas = lista
          .filter((r) => r.descripcion.trim())
          .map((r) => lineaMaterial(r.cantidad, articulos.find((a) => a.id === r.articuloId)?.unidad ?? r.unidad, r.descripcion));
        encolar(sesion.user.id, { tipo: 'pedido', operacion, ...datos, renglones: lineas, fotos: copias });
        terminar(operacion, { enCola: '1' });
        return;
      }
      // Las fotos se suben a la solicitud ya creada; si alguna falla, el pedido igual queda hecho.
      let fallo = false;
      for (const [n, uri] of fotos.entries()) {
        try {
          await subirArchivo(empresa.id, 'solicitud', id, uri, `foto-${n + 1}.jpg`, ['jpg']);
        } catch {
          fallo = true;
        }
      }
      terminar(operacion, { creada: '1', ...(fallo ? { fotoFallo: '1' } : {}) });
    } catch (e) {
      setError(mensajeError(e));
      setEnviando(false);
    }
  };

  const sumarFoto = async (desde: 'camara' | 'galeria') => {
    const permiso = desde === 'camara' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      setError(textos.mensajes.sinPermisoCamara);
      return;
    }
    const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
    const r = desde === 'camara' ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
    const elegida = r.canceled ? null : r.assets[0];
    if (!elegida) return;
    const uri = await achicarFoto(elegida.uri, elegida.width, elegida.height);
    setFotos((fs) => [...fs, uri].slice(0, MAX_FOTOS));
  };

  return (
    <Pantalla
      abajo={
        <>
          {error ? <Resultado tono="peligro" texto={error} alCerrar={() => setError(null)} /> : null}
          <Boton grande onPress={enviar} cargando={enviando}>
            {textos.botones.enviarPedido}
          </Boton>
        </>
      }
    >
      {ot && otCodigo ? <Aviso tono="info">{`${textos.etiquetas.paraLaOt}: ${otCodigo}`}</Aviso> : null}
      {tarea ? <Aviso tono="info">{textos.mensajes.pedidoDeTarea}</Aviso> : null}
      <Text style={estilos.etiqueta}>{textos.etiquetas.categoria}</Text>
      <View style={estilos.grilla}>
        {CATEGORIAS.map((c) => (
          <Opcion key={c.id} texto={c.texto} elegida={c.id === categoria} onPress={() => setCategoria(c.id)} />
        ))}
      </View>
      {renglones.map((r, i) => {
        const buscado = r.descripcion.trim();
        const sugeridos =
          !r.articuloId && buscado.length >= 2
            ? articulos.filter((a) => coincideTexto([a.codigo, a.nombre], buscado)).slice(0, 5)
            : [];
        const elegido = r.articuloId ? articulos.find((a) => a.id === r.articuloId) : undefined;
        if (i !== filas.abierto) {
          return (
            <RenglonConfirmado
              key={i}
              linea={lineaMaterial(r.cantidad, elegido ? elegido.unidad : r.unidad, r.descripcion)}
              detalle={r.observaciones.trim() || null}
              alEditar={() => filas.abrir(i)}
              alQuitar={() => filas.quitar(i)}
            />
          );
        }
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
                <FotoGuardada id={a.fotoId} nombre={a.nombre} />
                <Text style={[estilos.textoOpcion, estilos.textoSugerido]}>{a.codigo ? `${a.codigo} · ${a.nombre}` : a.nombre}</Text>
              </Pressable>
            ))}
            {elegido ? <FotoGuardada id={elegido.fotoId} nombre={elegido.nombre} lado={96} /> : null}
            <Campo
              etiqueta={textos.etiquetas.observaciones}
              opcional
              value={r.observaciones}
              onChangeText={(t) => cambiar(i, { observaciones: t })}
              maxLength={120}
            />
            {/* Cantidad y unidad (ADR 189): con artículo del catálogo, la unidad es la del artículo. */}
            <View style={estilos.fila}>
              <View style={{ flex: 1 }}>
                <Campo
                  etiqueta={textos.etiquetas.cantidad}
                  value={r.cantidad}
                  onChangeText={(t) => cambiar(i, { cantidad: t })}
                  keyboardType="decimal-pad"
                  maxLength={9}
                />
              </View>
              <View style={{ flex: 1.4 }}>
                {elegido ? (
                  <View style={estilos.unidadFija}>
                    <Text style={estilos.etiqueta}>{textos.etiquetas.unidad}</Text>
                    <Text style={estilos.textoOpcion}>{nombreUnidad(elegido.unidad)}</Text>
                  </View>
                ) : (
                  <SelectorUnidad valor={r.unidad ?? 'u'} alCambiar={(unidad) => cambiar(i, { unidad })} />
                )}
              </View>
            </View>
            <PieRenglonAbierto error={filas.error} alConfirmar={filas.confirmar} alQuitar={renglones.length > 1 ? () => filas.quitar(i) : undefined} />
          </View>
        );
      })}
      {renglones.length < 30 && filas.abierto === null ? (
        <Boton variante="secundario" onPress={filas.agregar}>
          {textos.botones.agregarOtro}
        </Boton>
      ) : null}
      <Text style={estilos.etiqueta}>{textos.etiquetas.fotosOpcional}</Text>
      <Text style={estilos.ayuda}>{textos.ayudas.fotosSolicitud}</Text>
      {fotos.map((uri, n) => (
        <View key={uri} style={estilos.foto}>
          <Image source={{ uri }} style={estilos.miniatura} accessibilityLabel={`${textos.etiquetas.fotos} ${n + 1}`} />
          <View style={{ flex: 1 }}>
            <Boton
              variante="secundario"
              onPress={() => {
                const antes = fotos;
                setFotos((fs) => fs.filter((_, j) => j !== n));
                ofrecerDeshacer(textos.tecnicos.fotoQuitada, () => setFotos(antes));
              }}
            >
              {`${textos.botones.quitarFoto} ${n + 1}`}
            </Boton>
          </View>
        </View>
      ))}
      {franjaDeshacer}
      {fotos.length < MAX_FOTOS ? (
        <View style={estilos.dosBotones}>
          <View style={{ flex: 1 }}>
            <Boton variante="secundario" onPress={() => void sumarFoto('camara')}>
              {textos.botones.sacarFoto}
            </Boton>
          </View>
          <View style={{ flex: 1 }}>
            <Boton variante="secundario" onPress={() => void sumarFoto('galeria')}>
              {textos.tecnicos.galeria}
            </Boton>
          </View>
        </View>
      ) : null}
      <Opcion texto={textos.etiquetas.esUrgente} elegida={urgente} onPress={() => setUrgente(!urgente)} />
      <Campo etiqueta={textos.etiquetas.motivo} opcional value={motivo} onChangeText={setMotivo} maxLength={500} multiline />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  etiqueta: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  ayuda: { fontSize: letra.chica, color: colores.texto2 },
  foto: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  miniatura: { width: 96, height: 96, borderRadius: 6, backgroundColor: colores.borde },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', gap: SEPARACION_BOTONES },
  dosBotones: { flexDirection: 'row', gap: SEPARACION_BOTONES },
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
  fila: { flexDirection: 'row', gap: espacio.m, alignItems: 'flex-start' },
  unidadFija: { gap: espacio.s, minHeight: ALTO_TACTIL },
  renglon: { gap: espacio.m, borderTopWidth: 1, borderTopColor: colores.borde, paddingTop: espacio.l },
  textoSugerido: { flex: 1 },
  sugerido: { minHeight: ALTO_TACTIL, flexDirection: 'row', alignItems: 'center', gap: espacio.m, paddingVertical: espacio.s, paddingHorizontal: espacio.l, borderWidth: 1, borderColor: colores.borde, borderRadius: 8 },
});
