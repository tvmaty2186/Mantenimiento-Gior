import { useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { textos } from '@gior/ui/textos';
import { Boton } from '@/components/boton';
import { urlArchivoPedido, type PedidoDeOt } from '@/lib/pedido';
import { enlaceTelefono, textosPedido } from '@/utils/pedido';
import { colores, espacio, letra } from '@/theme';

/**
 * Lo que contó el local para la OT (ADR 137; mismo título y datos que el panel, ADR 138): peligro, qué pasa, lo que escribió, horario para ir, contacto con
 * Llamar, fotos y videos. Las fotos se ven acá; los videos se abren en el reproductor del celular.
 */
export function PedidoLocal({ pedido, alFallar }: { pedido: PedidoDeOt; alFallar: (mensaje: string) => void }) {
  const t = textosPedido(pedido);
  const fotos = pedido.archivos.filter((a) => !a.esVideo);
  const videos = pedido.archivos.filter((a) => a.esVideo);
  const [vistas, setVistas] = useState<Record<string, string>>({});
  const [abriendo, setAbriendo] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    void Promise.all(fotos.map(async (f) => [f.id, await urlArchivoPedido(f.id, false)] as const)).then((lista) => {
      if (vivo) setVistas(Object.fromEntries(lista.filter((x): x is readonly [string, string] => !!x[1])));
    });
    return () => {
      vivo = false;
    };
    // Una vez por pedido.
  }, [pedido.numero]);

  const abrir = async (id: string, esVideo: boolean) => {
    setAbriendo(id);
    const url = await urlArchivoPedido(id, esVideo).catch(() => null);
    setAbriendo(null);
    if (url) void Linking.openURL(url);
    else alFallar(textos.mensajes.noSePudoAbrirArchivo);
  };

  return (
    <View style={estilos.caja} accessibilityLabel={textos.reporte.loQueConto}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        {textos.reporte.loQueConto}
      </Text>
      {t.peligros ? (
        <View style={estilos.peligro}>
          <Text style={estilos.textoPeligro}>
            {textos.reporte.peligro}: {t.peligros}
          </Text>
        </View>
      ) : null}
      {t.quePasa ? <Dato etiqueta={textos.reporte.sintomasEtiqueta} valor={t.quePasa} /> : null}
      {t.funciona ? <Dato etiqueta={textos.reporte.funciona} valor={t.funciona} /> : null}
      {t.afecta ? <Dato etiqueta={textos.reporte.afectaVenta} valor={t.afecta} /> : null}
      {t.desde ? <Dato etiqueta={textos.reporte.desde} valor={t.desde} /> : null}
      {pedido.descripcion ? <Dato etiqueta={textos.reporte.loQueEscribio} valor={pedido.descripcion} /> : null}
      {t.horario ? <Dato etiqueta={textos.reporte.horarioEtiqueta} valor={t.horario} /> : null}
      {pedido.contactoNombre || pedido.contactoTelefono ? (
        <View style={estilos.dato}>
          <Dato etiqueta={textos.reporte.contactoEtiqueta} valor={[pedido.contactoNombre, pedido.contactoTelefono].filter(Boolean).join(' · ')} />
          {pedido.contactoTelefono ? (
            <Boton variante="secundario" onPress={() => void Linking.openURL(enlaceTelefono(pedido.contactoTelefono!))}>
              {textos.inicio.llamar}
            </Boton>
          ) : null}
        </View>
      ) : null}
      {fotos.length ? (
        <View style={estilos.fotos}>
          {fotos.map((f, i) => (
            <Pressable
              key={f.id}
              accessibilityRole="button"
              accessibilityLabel={textos.botones.verFoto.replace('{n}', String(i + 1))}
              onPress={() => void abrir(f.id, false)}
              style={estilos.foto}
            >
              {vistas[f.id] ? <Image source={{ uri: vistas[f.id] }} style={estilos.imagen} accessibilityIgnoresInvertColors /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
      {videos.map((v, i) => (
        <Boton key={v.id} variante="secundario" cargando={abriendo === v.id} onPress={() => void abrir(v.id, true)}>
          {textos.botones.verVideo.replace('{n}', String(i + 1))}
        </Boton>
      ))}
    </View>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={estilos.dato}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <Text style={estilos.valor}>{valor}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.m, gap: espacio.m },
  titulo: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  peligro: { backgroundColor: colores.peligroSuave, borderColor: colores.peligro, borderWidth: 1, borderRadius: 8, padding: espacio.m },
  textoPeligro: { fontSize: letra.base, fontWeight: '700', color: colores.peligro },
  dato: { gap: espacio.s },
  etiqueta: { fontSize: letra.chica, fontWeight: '600', color: colores.texto2 },
  valor: { fontSize: letra.base, color: colores.texto, lineHeight: 24 },
  fotos: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.s },
  foto: { width: 96, height: 96, borderRadius: 8, borderWidth: 1, borderColor: colores.borde, overflow: 'hidden', backgroundColor: colores.borde },
  imagen: { width: '100%', height: '100%' },
});
