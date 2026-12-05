'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';

interface DetectorDeCodigos {
  detect(fuente: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
}
type ConstructorDetector = new (opciones: { formats: string[] }) => DetectorDeCodigos;

/**
 * Lee un QR con la cámara (BarcodeDetector del navegador). Donde no existe (p. ej. Safari),
 * avisa que se use un lector o se escriba el código: los lectores USB/Bluetooth escriben como un teclado.
 */
export function EscanerQr({ alLeer }: { alLeer: (texto: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const Detector = (globalThis as unknown as { BarcodeDetector?: ConstructorDetector }).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setProblema(textos.mensajes.camaraNoDisponible);
      setAbierto(false);
      return;
    }
    let flujo: MediaStream | null = null;
    let activo = true;
    const detector = new Detector({ formats: ['qr_code'] });
    (async () => {
      try {
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!video.current || !activo) return;
        video.current.srcObject = flujo;
        await video.current.play();
        while (activo && video.current) {
          const [codigo] = await detector.detect(video.current);
          if (codigo?.rawValue) {
            alLeer(codigo.rawValue);
            setAbierto(false);
            return;
          }
          await new Promise((r) => setTimeout(r, 250));
        }
      } catch {
        if (activo) {
          setProblema(textos.mensajes.camaraDenegada);
          setAbierto(false);
        }
      }
    })();
    return () => {
      activo = false;
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, [abierto, alLeer]);

  return (
    <div className="flex flex-col gap-3">
      {problema ? <Alerta tono="alerta">{problema}</Alerta> : null}
      {abierto ? (
        <div className="flex flex-col gap-3">
          <p className="text-texto-2">{textos.mensajes.apuntaAlQr}</p>
          <video ref={video} muted playsInline className="aspect-square w-full max-w-xs rounded-lg bg-texto object-cover" />
          <div>
            <Boton variante="terciario" icono={<X className="size-5" />} onClick={() => setAbierto(false)}>
              {textos.botones.cerrarCamara}
            </Boton>
          </div>
        </div>
      ) : (
        <div>
          <Boton
            variante="secundario"
            icono={<Camera className="size-5" />}
            onClick={() => {
              setProblema(null);
              setAbierto(true);
            }}
          >
            {textos.botones.escanear}
          </Boton>
        </div>
      )}
    </div>
  );
}
