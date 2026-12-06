import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { textos } from '@gior/ui/textos';
import { Boton } from '@/components/boton';
import { colores, espacio, letra } from '@/theme';
import { codigoDesdeQr } from '@/utils/adjuntos';

/** Escanea la etiqueta QR del equipo; guarda su código (32 caracteres), como pide el formulario. */
export function EscanearQr({
  valor, alCambiar, alError,
}: { valor: unknown; alCambiar: (v: string | undefined) => void; alError: (m: string | null) => void }) {
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [abierta, setAbierta] = useState(false);

  async function abrir() {
    alError(null);
    const p = permiso?.granted ? permiso : await pedirPermiso();
    if (!p.granted) {
      alError(textos.mensajes.sinPermisoCamara);
      return;
    }
    setAbierta(true);
  }

  return (
    <View style={estilos.caja}>
      {typeof valor === 'string' && valor ? <Text style={estilos.codigo}>✓ {valor.slice(0, 8)}…</Text> : null}
      {abierta ? (
        <>
          <Text style={estilos.ayuda}>{textos.ayudas.qrApp}</Text>
          <CameraView
            style={estilos.camara}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              const codigo = codigoDesdeQr(data);
              setAbierta(false);
              if (codigo) alCambiar(codigo);
              else alError(textos.mensajes.qrNoEsEquipo);
            }}
          />
          <Boton variante="secundario" onPress={() => setAbierta(false)}>{textos.botones.cancelar}</Boton>
        </>
      ) : (
        <Boton variante="secundario" onPress={abrir}>{textos.botones.escanear}</Boton>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: espacio.m },
  camara: { height: 280, borderRadius: 8, overflow: 'hidden' },
  ayuda: { fontSize: letra.chica, color: colores.texto2 },
  codigo: { fontSize: letra.base, color: colores.exito, fontWeight: '700' },
});
