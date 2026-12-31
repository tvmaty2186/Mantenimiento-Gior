import { useCallback, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { CodigoQr } from '@/components/codigo-qr';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { cambiarFotoPerfil, fotoPerfil, miPerfil, type PerfilApp } from '@/lib/perfil';
import { useSesion } from '@/lib/sesion';
import { colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { fechaCorta } from '@/utils/ordenes';
import { iniciales, urlCredencial } from '@/utils/perfil';

const hora = (iso: string) => new Date(iso).toTimeString().slice(0, 5);

/** Mi perfil: credencial digital con foto y QR, y los datos de la persona en la empresa (ADR 067). */
export default function Perfil() {
  const { sesion, empresa } = useSesion();
  const [p, setP] = useState<PerfilApp | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [subiendo, setSubiendo] = useState(false);

  const cargar = useCallback(async () => {
    if (!empresa) return;
    try {
      const r = await miPerfil(empresa.id);
      setP(r.datos);
      setGuardadoEn(r.guardadoEn);
      setError(null);
      setFoto(r.datos.foto ? await fotoPerfil(r.datos.foto) : null);
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.sinConexion : mensajeError(e));
    }
  }, [empresa]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  async function sacarFoto() {
    if (!empresa || !sesion) return;
    setError(null);
    setOk(false);
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) return setError(textos.mensajes.sinPermisoCamara);
    // Solo cámara (la de adelante): la foto de la credencial tiene que ser actual (ADR 067).
    const r = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      cameraType: ImagePicker.CameraType.front,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
      exif: false,
    });
    const tomada = r.canceled ? null : r.assets[0];
    if (!tomada) return;
    setSubiendo(true);
    try {
      const ruta = await cambiarFotoPerfil(empresa.id, sesion.user.id, tomada.uri, tomada.width, tomada.height);
      setFoto(await fotoPerfil(ruta));
      setOk(true);
      void cargar();
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.sinConexion : mensajeError(e));
    } finally {
      setSubiendo(false);
    }
  }

  const nombre = p ? `${p.nombre} ${p.apellido}`.trim() || (sesion?.user.email ?? '') : '';
  const qr = p ? urlCredencial(p.credencial) : null;
  const datos: Array<[string, string]> = p
    ? [
        // Sin mail (entra con su usuario): no se muestra el interno.
        [textos.etiquetas.email, sesion?.user.email?.endsWith('@sin-mail.invalid') ? '' : (sesion?.user.email ?? '')],
        [textos.etiquetas.telefono, p.telefono ?? ''],
        [textos.etiquetas.empresa, p.empresa],
        [textos.etiquetas.rol, p.rol],
        [textos.etiquetas.enLaEmpresaDesde, fechaCorta(p.desde)],
        [textos.botones.especialidades, p.especialidades.join(', ')],
        [textos.etiquetas.locales, p.locales.join(', ')],
      ]
    : [];

  return (
    <Pantalla>
      {guardadoEn ? <Aviso tono="info">{`${textos.mensajes.viendoGuardado} (${hora(guardadoEn)}).`}</Aviso> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {ok ? <Aviso tono="exito">{textos.mensajes.fotoPerfilGuardada}</Aviso> : null}
      {p ? (
        <View style={estilos.credencial} accessibilityLabel={textos.titulos.credencialDigital}>
          <View style={estilos.cabecera}>
            <Text numberOfLines={1} style={estilos.empresa}>
              {p.empresa}
            </Text>
            <Text style={estilos.subtitulo}>{textos.titulos.credencialDigital}</Text>
          </View>
          <View style={estilos.cuerpo}>
            {foto ? (
              <Image source={{ uri: foto }} style={estilos.foto} accessibilityLabel={textos.etiquetas.fotoDelTecnico} />
            ) : (
              <View style={[estilos.foto, estilos.sinFoto]}>
                <Text style={estilos.iniciales}>{iniciales(p.nombre, p.apellido)}</Text>
              </View>
            )}
            <Text style={estilos.nombre}>{nombre}</Text>
            <Text style={estilos.rol}>{p.rol}</Text>
            <View style={estilos.centro}>
              <Insignia tono={p.vigente ? 'exito' : 'peligro'} texto={p.vigente ? textos.estados.vigente : textos.estados.inactivo} />
            </View>
            {qr ? (
              <View style={estilos.qr}>
                <CodigoQr texto={qr} tamano={160} etiqueta={textos.etiquetas.escaneaParaVerificar} />
                <Text style={estilos.chico}>{textos.etiquetas.escaneaParaVerificar}</Text>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
      {p ? (
        <Boton variante={foto ? 'secundario' : 'principal'} onPress={sacarFoto} cargando={subiendo}>
          {foto ? textos.botones.cambiarFoto : textos.botones.sacarFoto}
        </Boton>
      ) : null}
      {p ? (
        <Boton variante="secundario" onPress={() => router.push('/mi-legajo')}>
          {textos.botones.editarMisDatos}
        </Boton>
      ) : null}
      {datos.map(([etiqueta, valor]) =>
        valor ? (
          <View key={etiqueta} style={estilos.dato}>
            <Text style={estilos.chico}>{etiqueta}</Text>
            <Text style={estilos.valor}>{valor}</Text>
          </View>
        ) : null,
      )}
      {error && !p ? (
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  credencial: { borderWidth: 1, borderColor: colores.borde, borderRadius: 12, overflow: 'hidden', backgroundColor: colores.fondo },
  cabecera: { backgroundColor: colores.marca, paddingHorizontal: espacio.l, paddingVertical: espacio.m, gap: 2 },
  empresa: { color: colores.sobreMarca, fontSize: letra.grande, fontWeight: '700' },
  subtitulo: { color: colores.sobreMarca, fontSize: letra.chica },
  cuerpo: { alignItems: 'center', padding: espacio.l, gap: espacio.s },
  foto: { width: 140, height: 140, borderRadius: 70, backgroundColor: colores.superficie },
  sinFoto: { alignItems: 'center', justifyContent: 'center' },
  iniciales: { fontSize: 44, fontWeight: '700', color: colores.texto2 },
  nombre: { fontSize: letra.grande, fontWeight: '700', color: colores.texto, textAlign: 'center' },
  rol: { fontSize: letra.base, color: colores.texto2 },
  centro: { alignItems: 'center' },
  qr: { alignItems: 'center', gap: espacio.s, marginTop: espacio.m },
  dato: { gap: 2, borderBottomWidth: 1, borderBottomColor: colores.borde, paddingBottom: espacio.m },
  chico: { fontSize: letra.chica, color: colores.texto2 },
  valor: { fontSize: letra.base, color: colores.texto },
});
