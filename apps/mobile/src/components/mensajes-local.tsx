import { useState } from 'react';
import { Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { fechaHoraLatina } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Seccion, estilosSeccion as e } from '@/components/seccion';
import { achicarFoto, subirArchivo } from '@/lib/archivos';
import { escribirAlLocal, type FichaOt } from '@/lib/ficha';
import { colores, espacio } from '@/theme';
import { mensajeError } from '@/utils/errores';

const RAPIDAS = [textos.botones.rapidaVoy, textos.botones.rapidaLlego, textos.botones.rapidaLlegue, textos.botones.rapidaQuedo];

/**
 * Conversación del pedido del local (ADR 138): la misma que el encargado ve en su portal. Respuestas de un toque,
 * texto libre y fotos (quedan en "Fotos y archivos" del pedido).
 */
export function MensajesLocal({
  ficha,
  empresaId,
  alCambiar,
  avisar,
}: {
  ficha: FichaOt & { ticketId: string };
  empresaId: string;
  alCambiar: () => void;
  avisar: (ok: string | null, error: string | null) => void;
}) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState<string | null>(null);

  async function enviar(t: string, clave: string) {
    if (!t.trim()) return;
    setEnviando(clave);
    try {
      await escribirAlLocal(empresaId, ficha.ticketId, t.trim());
      if (clave === 'texto') setTexto('');
      avisar(textos.mensajes.mensajeEnviado, null);
      alCambiar();
    } catch (err) {
      avisar(null, mensajeError(err));
    } finally {
      setEnviando(null);
    }
  }

  async function mandarFoto() {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) return avisar(null, textos.mensajes.sinPermisoCamara);
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false });
    const foto = r.canceled ? null : r.assets[0];
    if (!foto) return;
    setEnviando('foto');
    try {
      const uri = await achicarFoto(foto.uri, foto.width, foto.height);
      await subirArchivo(empresaId, 'ticket', ficha.ticketId, uri, `foto-${Date.now()}.jpg`, ['jpg']);
      await escribirAlLocal(empresaId, ficha.ticketId, textos.mensajes.fotoAlLocal);
      avisar(textos.mensajes.mensajeEnviado, null);
      alCambiar();
    } catch (err) {
      avisar(null, mensajeError(err));
    } finally {
      setEnviando(null);
    }
  }

  return (
    <Seccion titulo={textos.titulos.mensajesConElLocal}>
      <Text style={e.ayuda}>{textos.ayudas.mensajesLocal}</Text>
      {ficha.mensajes.length === 0 ? <Text style={e.vacio}>{textos.mensajes.sinMensajes}</Text> : null}
      {ficha.mensajes.map((m) => (
        <View
          key={m.id}
          style={{
            borderWidth: 1,
            borderColor: colores.borde,
            borderRadius: 8,
            padding: espacio.m,
            gap: espacio.s,
            backgroundColor: m.sistema ? colores.superficie : m.mio ? colores.marcaSuave : colores.fondo,
          }}
        >
          <Text style={e.meta}>
            {m.sistema ? '' : `${m.por ?? '—'} · `}
            {fechaHoraLatina(m.fecha)}
          </Text>
          <Text style={e.texto}>{m.texto}</Text>
        </View>
      ))}
      <View style={{ gap: espacio.m }}>
        {RAPIDAS.map((r) => (
          <Boton key={r} variante="secundario" cargando={enviando === r} deshabilitado={enviando !== null} onPress={() => void enviar(r, r)}>
            {r}
          </Boton>
        ))}
      </View>
      <Campo etiqueta={textos.etiquetas.escribileAlLocal} value={texto} onChangeText={setTexto} maxLength={2000} multiline />
      <Boton cargando={enviando === 'texto'} deshabilitado={enviando !== null || !texto.trim()} onPress={() => void enviar(texto, 'texto')}>
        {textos.botones.enviarMensaje}
      </Boton>
      <Boton variante="secundario" cargando={enviando === 'foto'} deshabilitado={enviando !== null} onPress={() => void mandarFoto()}>
        {textos.botones.mandarFoto}
      </Boton>
    </Seccion>
  );
}
