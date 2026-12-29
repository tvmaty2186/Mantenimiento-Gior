import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { fechaHoraLatina } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Insignia } from '@/components/insignia';
import { Dato, Seccion, SeccionPlegable, estilosSeccion as e } from '@/components/seccion';
import { achicarFoto, subirAdjunto, urlAdjunto } from '@/lib/archivos';
import { comentarOt, type FichaOt } from '@/lib/ficha';
import { Miniatura } from '@/components/formulario/fotos';
import { colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { ESTADO_ORDEN } from '@/utils/ordenes';
import { PANEL_URL } from '@/utils/perfil';

const fecha = (v: string | null) => (v ? fechaHoraLatina(v) : '—');

/**
 * La OT con los mismos datos y secciones que el panel (ADR 138): Datos de la OT, Técnicos asignados,
 * Fotos y archivos, Comentarios e Historial.
 */
export function DatosOt({ ficha }: { ficha: FichaOt }) {
  return (
    <Seccion titulo={textos.titulos.datosOrden}>
      <View style={e.fila}>
        <Text style={e.meta}>{textos.etiquetas.atencion}:</Text>
        <Insignia
          tono={ficha.atencion === 'inmediata' ? 'peligro' : 'neutro'}
          texto={ficha.atencion === 'inmediata' ? textos.estados.guardiaSi : textos.estados.guardiaNo}
        />
      </View>
      {ficha.especialidad ? <Dato etiqueta={textos.etiquetas.especialidad} valor={ficha.especialidad} /> : null}
      <Dato etiqueta={textos.etiquetas.creada} valor={fecha(ficha.creadaEn)} />
      <Dato etiqueta={textos.etiquetas.iniciada} valor={fecha(ficha.iniciadaEn)} />
      <Dato etiqueta={textos.etiquetas.finalizada} valor={fecha(ficha.finalizadaEn)} />
    </Seccion>
  );
}

export function TecnicosOt({ ficha, otId }: { ficha: FichaOt; otId: string }) {
  return (
    <Seccion titulo={textos.titulos.asignacion}>
      {ficha.proveedor ? <Text style={e.texto}>{textos.proveedores.enLista.replace('{nombre}', ficha.proveedor)}</Text> : null}
      {ficha.tecnicos.length === 0 ? (
        ficha.proveedor ? null : <Text style={e.vacio}>{textos.mensajes.sinAsignados}</Text>
      ) : (
        ficha.tecnicos.map((t, i) => (
          <Text key={`${t.nombre}-${i}`} style={e.texto}>
            {t.nombre}
            {t.principal ? <Text style={e.meta}> ({textos.etiquetas.principal.toLowerCase()})</Text> : null}
          </Text>
        ))
      )}
      {/* Técnicos y proveedores se eligen en el panel (ADR 165). */}
      {ficha.puedeAsignar ? (
        <Boton variante="secundario" onPress={() => void Linking.openURL(`${PANEL_URL}/admin/ordenes/${otId}`)}>
          {textos.proveedores.irAlPanel}
        </Boton>
      ) : null}
    </Seccion>
  );
}

export function ArchivosOt({
  ficha,
  empresaId,
  otId,
  puedeSubir,
  alCambiar,
  avisar,
}: {
  ficha: FichaOt;
  empresaId: string;
  otId: string;
  puedeSubir: boolean;
  alCambiar: () => void;
  avisar: (ok: string | null, error: string | null) => void;
}) {
  const [subiendo, setSubiendo] = useState(false);
  async function abrir(id: string) {
    const url = await urlAdjunto(id).catch(() => null);
    if (url) void Linking.openURL(url);
    else avisar(null, textos.mensajes.noSePudoAbrirArchivo);
  }
  async function agregar() {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) return avisar(null, textos.mensajes.sinPermisoCamara);
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false });
    const foto = r.canceled ? null : r.assets[0];
    if (!foto) return;
    setSubiendo(true);
    try {
      const uri = await achicarFoto(foto.uri, foto.width, foto.height);
      await subirAdjunto(empresaId, otId, uri, `foto-${Date.now()}.jpg`, ['jpg']);
      avisar(textos.mensajes.fotoAgregada, null);
      alCambiar();
    } catch (err) {
      avisar(null, mensajeError(err));
    } finally {
      setSubiendo(false);
    }
  }
  return (
    <Seccion titulo={textos.titulos.fotosArchivos}>
      {ficha.archivos.length === 0 ? <Text style={e.vacio}>{textos.mensajes.sinArchivos}</Text> : null}
      {ficha.archivos.length ? (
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
      ) : null}
      {puedeSubir ? (
        <Boton variante="secundario" cargando={subiendo} onPress={() => void agregar()}>
          {textos.botones.agregarFoto}
        </Boton>
      ) : null}
    </Seccion>
  );
}

export function ComentariosOt({
  ficha,
  empresaId,
  otId,
  puedeComentar,
  alCambiar,
  avisar,
}: {
  ficha: FichaOt;
  empresaId: string;
  otId: string;
  puedeComentar: boolean;
  alCambiar: () => void;
  avisar: (ok: string | null, error: string | null) => void;
}) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  async function comentar() {
    if (!texto.trim()) return;
    setEnviando(true);
    try {
      await comentarOt(empresaId, otId, texto.trim());
      setTexto('');
      avisar(textos.mensajes.comentarioAgregado, null);
      alCambiar();
    } catch (err) {
      avisar(null, mensajeError(err));
    } finally {
      setEnviando(false);
    }
  }
  return (
    <Seccion titulo={textos.titulos.comentarios}>
      {ficha.comentarios.length === 0 ? <Text style={e.vacio}>{textos.mensajes.sinComentarios}</Text> : null}
      {ficha.comentarios.map((c) => (
        <View key={c.id} style={e.renglon}>
          <View style={e.fila}>
            <Text style={[e.meta, { fontWeight: '700' }]}>{c.por ?? '—'}</Text>
            <Text style={e.meta}>{fecha(c.fecha)}</Text>
            {c.interno ? <Insignia tono="alerta" texto={textos.estados.interno} /> : null}
          </View>
          <Text style={e.texto}>{c.texto}</Text>
        </View>
      ))}
      {puedeComentar ? (
        <>
          <Campo etiqueta={textos.etiquetas.comentario} value={texto} onChangeText={setTexto} maxLength={2000} multiline />
          <Boton variante="secundario" cargando={enviando} deshabilitado={!texto.trim()} onPress={() => void comentar()}>
            {textos.botones.comentar}
          </Boton>
        </>
      ) : null}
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
