import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Grupo, Opcion } from '@/components/formulario/grupo';
import { achicarFoto, subirArchivo, urlAdjunto } from '@/lib/archivos';
import { quitarItem, responderItem } from '@/lib/auditorias';
import { posicionActual, type Posicion } from '@/lib/ubicacion';
import { colores, espacio, letra } from '@/theme';
import { ESTADO_HERR, SITUACION_HERR, validarItem, type EstadoHerr, type ItemAuditoriaApp, type SituacionHerr } from '@/utils/auditorias';
import { mensajeError } from '@/utils/errores';

/**
 * Una herramienta de la auditoría (ADR 063): foto nueva solo con la cámara, cómo está y dónde está.
 * La foto se sube apenas se saca (a esa herramienta) y se guarda la ubicación de ese momento.
 */
export function ItemAuditoria({
  item,
  empresaId,
  usuarioId,
  tecnicos,
  alGuardar,
}: {
  item: ItemAuditoriaApp;
  empresaId: string;
  usuarioId: string;
  tecnicos: Array<{ id: string; nombre: string }>;
  alGuardar: () => void;
}) {
  const [estado, setEstado] = useState<EstadoHerr | null>(item.estado);
  const [situacion, setSituacion] = useState<SituacionHerr | null>(item.situacion);
  const [prestadaA, setPrestadaA] = useState<string | null>(item.prestadaA);
  const [foto, setFoto] = useState<{ id: string; uri: string } | null>(null);
  const [posicion, setPosicion] = useState<Posicion | null>(null);
  const [anterior, setAnterior] = useState<string | null>(null);
  const [errores, setErrores] = useState<ReturnType<typeof validarItem>>({});
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [ocupado, setOcupado] = useState<'foto' | 'guardar' | 'quitar' | null>(null);

  useEffect(() => {
    if (!item.fotoId) return;
    let vigente = true;
    urlAdjunto(item.fotoId)
      .then((u) => vigente && setAnterior(u))
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
  }, [item.fotoId]);

  async function sacarFoto() {
    setError(null);
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) return setError(textos.mensajes.sinPermisoCamara);
    // Solo cámara: en las auditorías no se elige de la galería (ADR 041).
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false });
    const tomada = r.canceled ? null : r.assets[0];
    if (!tomada) return;
    setOcupado('foto');
    try {
      const uri = await achicarFoto(tomada.uri, tomada.width, tomada.height);
      const subida = await subirArchivo(empresaId, 'auditoria_item', item.id, uri, `herramienta-${Date.now()}.jpg`, ['jpg']);
      setFoto({ id: subida.adjunto_id, uri });
      setErrores((e) => ({ ...e, foto: undefined }));
      posicionActual()
        .then(setPosicion)
        .catch(() => setPosicion(null));
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setOcupado(null);
    }
  }

  async function guardar() {
    setOk(false);
    setError(null);
    const e = validarItem({ estado, situacion, prestadaA, tieneFoto: !!foto || !!item.fotoId });
    setErrores(e);
    if (Object.keys(e).length || !estado || !situacion) return;
    setOcupado('guardar');
    try {
      await responderItem(item.id, { estado, situacion, prestadaA, fotoId: foto?.id ?? null, posicion, version: item.version });
      setOk(true);
      alGuardar();
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setOcupado(null);
    }
  }

  async function quitar() {
    setOcupado('quitar');
    try {
      await quitarItem(item.id);
      alGuardar();
    } catch (err) {
      setError(mensajeError(err));
      setOcupado(null);
    }
  }

  const vista = foto?.uri ?? anterior;
  const otros = tecnicos.filter((t) => t.id !== usuarioId);
  return (
    <View style={estilos.tarjeta}>
      <Text style={estilos.nombre}>{item.descripcion}</Text>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {ok ? <Aviso tono="exito">{textos.mensajes.itemAuditoriaGuardado}</Aviso> : null}
      <Grupo
        etiqueta={foto ? textos.etiquetas.fotoNueva : textos.etiquetas.fotoActual}
        error={errores.foto}
        opcional={false}
      >
        {vista ? <Image source={{ uri: vista }} style={estilos.foto} accessibilityIgnoresInvertColors /> : null}
        <Boton variante="secundario" onPress={sacarFoto} cargando={ocupado === 'foto'} deshabilitado={ocupado !== null}>
          {textos.botones.sacarFoto}
        </Boton>
      </Grupo>
      <Grupo etiqueta={textos.etiquetas.comoEsta} error={errores.estado} opcional={false}>
        {(Object.keys(ESTADO_HERR) as EstadoHerr[]).map((x) => (
          <Opcion key={x} tipo="radio" marcada={estado === x} onPress={() => setEstado(x)}>
            {ESTADO_HERR[x]}
          </Opcion>
        ))}
      </Grupo>
      <Grupo etiqueta={textos.etiquetas.dondeLaTenes} error={errores.situacion} opcional={false}>
        {(Object.keys(SITUACION_HERR) as SituacionHerr[]).map((x) => (
          <Opcion key={x} tipo="radio" marcada={situacion === x} onPress={() => setSituacion(x)} peligro={x === 'perdida'}>
            {SITUACION_HERR[x]}
          </Opcion>
        ))}
      </Grupo>
      {situacion === 'prestada' ? (
        <Grupo etiqueta={textos.etiquetas.prestadaA} error={errores.prestadaA} opcional={false}>
          {otros.map((t) => (
            <Opcion key={t.id} tipo="radio" marcada={prestadaA === t.id} onPress={() => setPrestadaA(t.id)}>
              {t.nombre}
            </Opcion>
          ))}
        </Grupo>
      ) : null}
      <Boton onPress={guardar} cargando={ocupado === 'guardar'} deshabilitado={ocupado !== null}>
        {textos.botones.guardarHerramientaAud}
      </Boton>
      {item.esNueva ? (
        <Boton variante="secundario" onPress={quitar} cargando={ocupado === 'quitar'} deshabilitado={ocupado !== null}>
          {textos.botones.quitarHerramientaAud}
        </Boton>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.l, gap: espacio.l },
  nombre: { fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  foto: { width: 160, height: 120, borderRadius: 8, backgroundColor: colores.superficie },
});
