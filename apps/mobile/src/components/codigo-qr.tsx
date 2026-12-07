import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { create } from 'qrcode';

/** Código QR dibujado con SVG (sin conexión ni paquetes nativos nuevos). */
export function CodigoQr({ texto, tamano, etiqueta }: { texto: string; tamano: number; etiqueta: string }) {
  const { n, d } = useMemo(() => {
    const qr = create(texto, { errorCorrectionLevel: 'M' });
    const n = qr.modules.size;
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.modules.get(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { n: n + 8, d };
  }, [texto]);
  return (
    <Svg width={tamano} height={tamano} viewBox={`0 0 ${n} ${n}`} accessibilityLabel={etiqueta}>
      <Rect width={n} height={n} fill="#ffffff" />
      <Path d={d} fill="#000000" />
    </Svg>
  );
}
