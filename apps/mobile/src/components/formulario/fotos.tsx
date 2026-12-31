import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Text } from '@/components/texto';
import { useDeshacer } from '@/components/deshacer';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import type { Adjunto, ExtensionArchivo } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Boton } from '@/components/boton';
import { achicarFoto, subirAdjunto, urlAdjunto } from '@/lib/archivos';
import { guardarAdjuntoLocal } from '@/lib/cola';
import { esAdjuntoLocal } from '@/utils/cola';
import { ALTO_TACTIL, SEPARACION_BOTONES, colores, espacio, letra } from '@/theme';
import { mimesParaSelector } from '@/utils/adjuntos';
import { esSinConexion, mensajeError } from '@/utils/errores';
import type { ContextoAdjuntos } from './index';

/** Fotos (cámara y/o galería, se achican antes de subir) o archivos de la pregunta. */
export function Adjuntos({
  tipo,
  valor,
  alCambiar,
  max,
  origen,
  extensiones,
  contexto,
  alError,
}: {
  tipo: 'imagen' | 'archivo';
  valor: unknown;
  alCambiar: (v: Adjunto[] | undefined) => void;
  max: number;
  origen?: readonly ('camara' | 'galeria')[];
  extensiones?: readonly ExtensionArchivo[];
  contexto: ContextoAdjuntos;
  alError: (m: string | null) => void;
}) {
  const lista = Array.isArray(valor) ? (valor as Adjunto[]) : [];
  const [subiendo, setSubiendo] = useState(false);
  const lleno = lista.length >= max;
  const [franja, ofrecer] = useDeshacer();
  const quitar = (i: number) => {
    alCambiar(lista.filter((_, j) => j !== i));
    // Sin diálogo, con 5 segundos para deshacer (ADR 180).
    ofrecer(tipo === 'imagen' ? textos.tecnicos.fotoQuitada : textos.tecnicos.archivoQuitado, () => alCambiar(lista));
  };

  async function agregar(uri: string, nombre: string) {
    setSubiendo(true);
    alError(null);
    try {
      const a = await subirAdjunto(contexto.empresaId, contexto.otId, uri, nombre, extensiones);
      alCambiar([...lista, a]);
    } catch (e) {
      // Sin señal (ADR 062): queda en el celular y se sube al mandar el formulario.
      if (esSinConexion(e)) alCambiar([...lista, guardarAdjuntoLocal(uri, nombre)]);
      else alError(mensajeError(e));
    } finally {
      setSubiendo(false);
    }
  }

  async function foto(desde: 'camara' | 'galeria') {
    const permiso = desde === 'camara' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      alError(textos.mensajes.sinPermisoCamara);
      return;
    }
    const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
    const r = desde === 'camara' ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
    const elegida = r.canceled ? null : r.assets[0];
    if (!elegida) return;
    const uri = await achicarFoto(elegida.uri, elegida.width, elegida.height);
    await agregar(uri, `foto-${Date.now()}.jpg`);
  }

  async function archivo() {
    const r = await DocumentPicker.getDocumentAsync({ type: mimesParaSelector(extensiones ?? []), copyToCacheDirectory: true });
    const elegido = r.canceled ? null : r.assets[0];
    if (!elegido) return;
    await agregar(elegido.uri, elegido.name);
  }

  const camara = !lleno && tipo === 'imagen' && (origen ?? ['camara']).includes('camara');
  const galeria = !lleno && tipo === 'imagen' && (origen ?? []).includes('galeria');
  return (
    <View style={estilos.caja}>
      {/* Fotos en grilla de 96, con la ✕ en la esquina y sin el nombre del archivo (ADR 180) */}
      {tipo === 'imagen' && lista.length ? (
        <View style={estilos.grilla}>
          {lista.map((a, i) => (
            <View key={a.adjunto_id} style={estilos.celda}>
              <Miniatura adjunto={a} lado={96} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${textos.botones.quitarFoto} ${i + 1}`}
                onPress={() => quitar(i)}
                hitSlop={6}
                style={estilos.equis}
              >
                <MaterialIcons name="close" size={22} color={colores.sobreMarca} />
              </Pressable>
            </View>
          ))}
          {subiendo ? (
            <View style={[estilos.celda, estilos.subiendo]} accessibilityLabel={textos.mensajes.subiendoArchivo}>
              <ActivityIndicator color={colores.marca} />
            </View>
          ) : null}
        </View>
      ) : null}
      {tipo === 'archivo'
        ? lista.map((a, i) => (
            <View key={a.adjunto_id} style={estilos.fila}>
              <MaterialIcons name="description" size={24} color={colores.texto} />
              <Text style={estilos.nombre} numberOfLines={1}>
                {a.nombre ?? a.adjunto_id}
              </Text>
              <Boton variante="secundario" onPress={() => quitar(i)}>
                {textos.botones.quitar}
              </Boton>
            </View>
          ))
        : null}
      {franja}
      {subiendo && tipo === 'imagen' && lista.length === 0 ? <Text style={estilos.nombre}>{textos.mensajes.subiendoArchivo}</Text> : null}
      {camara ? (
        <Boton cargando={subiendo} variante="secundario" onPress={() => foto('camara')}>
          {textos.botones.sacarFoto}
        </Boton>
      ) : null}
      {galeria ? (
        <Pressable accessibilityRole="button" disabled={subiendo} onPress={() => foto('galeria')} style={estilos.enlace}>
          <MaterialIcons name="photo-library" size={22} color={colores.marca} />
          <Text style={estilos.textoEnlace}>{camara ? textos.tecnicos.oElegirDeGaleria : textos.botones.elegirFoto}</Text>
        </Pressable>
      ) : null}
      {!lleno && tipo === 'archivo' ? (
        <Boton variante="secundario" cargando={subiendo} onPress={archivo}>
          {textos.botones.adjuntarArchivo}
        </Boton>
      ) : null}
    </View>
  );
}

/** Miniatura de una foto: la del celular si todavía no se subió, si no la de la base. */
export function Miniatura({ adjunto, lado = 88 }: { adjunto: Pick<Adjunto, 'adjunto_id'> & { uri_local?: string }; lado?: number }) {
  const local = esAdjuntoLocal(adjunto) ? adjunto.uri_local : null;
  const id = adjunto.adjunto_id;
  const [remota, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (local) return;
    let vigente = true;
    urlAdjunto(id)
      .then((u) => vigente && setUrl(u))
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
  }, [id, local]);
  const url = local ?? remota;
  const tam = { width: lado, height: lado };
  return url ? (
    <Image source={{ uri: url }} style={[estilos.miniatura, tam]} accessibilityIgnoresInvertColors />
  ) : (
    <View style={[estilos.miniatura, tam]} />
  );
}

const estilos = StyleSheet.create({
  caja: { gap: SEPARACION_BOTONES },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
  celda: { width: 96, height: 96 },
  subiendo: { borderRadius: 8, borderWidth: 1, borderColor: colores.borde, alignItems: 'center', justifyContent: 'center' },
  equis: { position: 'absolute', top: 4, right: 4, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center' },
  enlace: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, minHeight: ALTO_TACTIL, alignSelf: 'flex-start' },
  textoEnlace: { fontSize: letra.base, fontWeight: '700', color: colores.marca, textDecorationLine: 'underline' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  nombre: { flex: 1, fontSize: letra.base, color: colores.texto },
  miniatura: { borderRadius: 8, backgroundColor: colores.superficie },
});
