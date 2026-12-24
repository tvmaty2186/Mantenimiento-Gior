import { useEffect, useState } from 'react';
import { Image, StyleSheet } from 'react-native';
import { urlAdjunto } from '@/lib/archivos';
import { colores } from '@/theme';

/** Foto ya subida (de un artículo o una herramienta, ADR 163). Sin foto o sin conexión, no ocupa lugar. */
export function FotoGuardada({ id, nombre, lado = 56 }: { id: string | null; nombre: string; lado?: number }) {
  const [foto, setFoto] = useState<{ id: string; uri: string } | null>(null);
  useEffect(() => {
    if (!id) return;
    let vigente = true;
    urlAdjunto(id)
      .then((uri) => vigente && uri && setFoto({ id, uri }))
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
  }, [id]);
  // La de otro artículo no se muestra mientras carga la nueva.
  if (!id || foto?.id !== id) return null;
  return (
    <Image
      source={{ uri: foto.uri }}
      style={[estilos.foto, { width: lado, height: lado }]}
      accessibilityLabel={nombre}
      accessibilityIgnoresInvertColors
      onError={() => setFoto(null)}
    />
  );
}

const estilos = StyleSheet.create({
  foto: { borderRadius: 6, backgroundColor: colores.borde },
});
