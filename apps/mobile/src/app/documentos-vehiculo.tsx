import { useCallback, useState } from 'react';
import { Image, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Pantalla } from '@/components/pantalla';
import { TarjetaVehiculo } from '@/components/vehiculo';
import { urlAdjunto } from '@/lib/archivos';
import { borrarFotosVehiculo, documentosDeVehiculo, fotoDocumento } from '@/lib/documentos';
import { useSesion } from '@/lib/sesion';
import { miVehiculo } from '@/lib/vehiculos';
import { colores, espacio, letra } from '@/theme';
import { vencimientoDocumento, type DocumentoVehiculo } from '@/utils/documentos';
import { mensajeError } from '@/utils/errores';
import { hoyArgentina } from '@/utils/materiales';

const t = textos.vehiculos;
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Papeles del vehículo que lleva (ADR 174): cédula, seguro, VTV… Las fotos quedan en el celular para mostrarlas sin señal. */
export default function DocumentosVehiculo() {
  const { sesion, empresa } = useSesion();
  const [d, setD] = useState<{ vehiculo: string; docs: DocumentoVehiculo[]; sinSenal: boolean } | null>(null);
  const [fotos, setFotos] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [grande, setGrande] = useState<{ uri: string; nombre: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!empresa || !sesion) return;
      let vigente = true;
      void (async () => {
        try {
          const mio = await miVehiculo(empresa.id, sesion.user.id);
          const v = mio.datos.actual?.vehiculo;
          if (!v) {
            borrarFotosVehiculo();
            if (vigente) setD({ vehiculo: t.sinVehiculo, docs: [], sinSenal: false });
            return;
          }
          const r = await documentosDeVehiculo(v.id, sesion.user.id);
          if (!vigente) return;
          setError(null);
          setD({ vehiculo: [v.nombre, v.patente].filter(Boolean).join(' · '), docs: r.datos, sinSenal: r.guardadoEn !== null });
          const ids = r.datos.flatMap((x) => x.archivos.filter((a) => a.esFoto).map((a) => a.id));
          if (r.guardadoEn === null) borrarFotosVehiculo(ids);
          for (const id of ids) {
            void fotoDocumento(id).then((uri) => {
              if (vigente && uri) setFotos((f) => ({ ...f, [id]: uri }));
            });
          }
        } catch (e) {
          if (vigente) setError(mensajeError(e));
        }
      })();
      return () => {
        vigente = false;
      };
    }, [empresa, sesion]),
  );

  async function abrir(id: string) {
    setAbriendo(id);
    const url = await urlAdjunto(id).catch(() => null);
    setAbriendo(null);
    setError(url ? null : t.archivoSinSenal);
    if (url) void Linking.openURL(url);
  }

  if (!d) return <Pantalla>{error ? <Aviso tono="peligro">{error}</Aviso> : null}</Pantalla>;
  return (
    <Pantalla>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {d.sinSenal ? <Aviso tono="alerta">{t.documentosSinSenal}</Aviso> : null}
      <Text accessibilityRole="header" style={estilos.titulo}>{d.vehiculo}</Text>
      {d.docs.length === 0 ? <Text style={estilos.ayuda}>{t.sinDocumentos}</Text> : null}
      {d.docs.map((x) => {
        const v = vencimientoDocumento(x, hoyArgentina());
        return (
          <TarjetaVehiculo
            key={x.id}
            tono={v.tono}
            icono="description"
            titulo={x.nombre}
            detalle={[x.numero, v.texto ? (x.numero ? v.texto : mayuscula(v.texto)) : null].filter(Boolean).join(' · ')}
          >
            {x.archivos.map((a) =>
              a.esFoto && fotos[a.id] ? (
                <Pressable
                  key={a.id}
                  accessibilityRole="button"
                  accessibilityLabel={t.fotoAmpliar.replace('{nombre}', x.nombre)}
                  onPress={() => setGrande({ uri: fotos[a.id]!, nombre: x.nombre })}
                >
                  <Image source={{ uri: fotos[a.id]! }} style={estilos.foto} resizeMode="contain" accessibilityIgnoresInvertColors />
                </Pressable>
              ) : (
                <Boton key={a.id} variante="secundario" cargando={abriendo === a.id} onPress={() => void abrir(a.id)}>{t.verDocumento}</Boton>
              ),
            )}
            {x.archivos.length === 0 ? (
              x.enlace ? (
                <Boton variante="secundario" onPress={() => void Linking.openURL(x.enlace!)}>{t.verDocumento}</Boton>
              ) : (
                <Text style={estilos.ayuda}>{t.documentoSinArchivo}</Text>
              )
            ) : null}
          </TarjetaVehiculo>
        );
      })}
      <Modal visible={grande !== null} animationType="fade" onRequestClose={() => setGrande(null)}>
        <View style={estilos.pantallaFoto}>
          {grande ? <Image source={{ uri: grande.uri }} style={{ flex: 1 }} resizeMode="contain" accessibilityLabel={grande.nombre} accessibilityIgnoresInvertColors /> : null}
          <Boton onPress={() => setGrande(null)}>{textos.botones.cerrar}</Boton>
        </View>
      </Modal>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  titulo: { fontSize: letra.titulo, fontWeight: '800', color: colores.texto },
  ayuda: { fontSize: letra.base, color: colores.texto2, lineHeight: 22 },
  foto: { width: '100%', height: 220, borderRadius: 8, backgroundColor: colores.superficie },
  pantallaFoto: { flex: 1, backgroundColor: '#000000', padding: espacio.l, paddingVertical: espacio.l * 3, gap: espacio.l },
});
