'use client';

import { useEffect, useState } from 'react';
import { BellOff, BellRing } from 'lucide-react';
import { Alerta, Boton, textos } from '@gior/ui';
import { activarAvisosWeb, desactivarAvisosWeb } from './acciones';

type Estado = 'revisando' | 'no_disponible' | 'iphone' | 'bloqueado' | 'apagado' | 'activo';

/** La clave pública VAPID viene en base64url; el navegador la quiere en bytes. */
function bytes(base64url: string): Uint8Array<ArrayBuffer> {
  const relleno = '='.repeat((4 - (base64url.length % 4)) % 4);
  const crudo = atob((base64url + relleno).replace(/-/g, '+').replace(/_/g, '/'));
  const salida = new Uint8Array(new ArrayBuffer(crudo.length));
  for (let i = 0; i < crudo.length; i++) salida[i] = crudo.charCodeAt(i);
  return salida;
}

function claves(s: PushSubscription) {
  const j = s.toJSON();
  return { endpoint: s.endpoint, p256dh: j.keys?.p256dh ?? '', auth: j.keys?.auth ?? '' };
}

/**
 * "Avisos en este celular" (ADR 125): el encargado activa los avisos del navegador (Web Push) y le llegan
 * aunque no tenga Mi local abierto. En iPhone solo funciona con Mi local agregado a la pantalla de inicio.
 * En el panel (`panel`, ADR 145) lo usan coordinación y gerencia, en la PC o en el celular.
 */
export function AvisosCelular({ clavePublica, panel = false }: { clavePublica: string | null; panel?: boolean }) {
  const [estado, setEstado] = useState<Estado>('revisando');
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const soporta = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
      if (!soporta || !clavePublica) {
        const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches;
        if (vivo) setEstado(iphone && clavePublica ? 'iphone' : 'no_disponible');
        return;
      }
      if (Notification.permission === 'denied') {
        if (vivo) setEstado('bloqueado');
        return;
      }
      const registro = await navigator.serviceWorker.register('/sw.js');
      const sus = await registro.pushManager.getSubscription();
      if (sus) await activarAvisosWeb(claves(sus)); // Renueva el registro (por si cambió la persona del celular).
      if (vivo) setEstado(sus ? 'activo' : 'apagado');
    })().catch(() => vivo && setEstado('no_disponible'));
    return () => {
      vivo = false;
    };
  }, [clavePublica]);

  async function activar() {
    if (!clavePublica) return;
    setTrabajando(true);
    setError(null);
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== 'granted') {
        setEstado(permiso === 'denied' ? 'bloqueado' : 'apagado');
        return;
      }
      const registro = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const sus =
        (await registro.pushManager.getSubscription()) ??
        (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(clavePublica) }));
      const res = await activarAvisosWeb(claves(sus));
      if (!res.ok) {
        await sus.unsubscribe();
        setError(res.mensaje ?? textos.mensajes.avisosNoSeActivaron);
        return;
      }
      setEstado('activo');
    } catch {
      setError(textos.mensajes.avisosNoSeActivaron);
    } finally {
      setTrabajando(false);
    }
  }

  async function desactivar() {
    setTrabajando(true);
    setError(null);
    try {
      const registro = await navigator.serviceWorker.getRegistration('/sw.js');
      const sus = await registro?.pushManager.getSubscription();
      if (sus) {
        await desactivarAvisosWeb(sus.endpoint);
        await sus.unsubscribe();
      }
      setEstado('apagado');
    } finally {
      setTrabajando(false);
    }
  }

  if (estado === 'revisando') return null;
  return (
    <section aria-labelledby="avisos-celular" className="hoja flex flex-col gap-3 p-4">
      <h2 id="avisos-celular" className="text-xl font-semibold">{panel ? textos.titulos.avisosEsteEquipo : textos.titulos.avisosCelular}</h2>
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      {estado === 'no_disponible' ? <p className="text-texto-2">{textos.mensajes.avisosNoDisponibles}</p> : null}
      {estado === 'iphone' ? <p className="text-texto-2">{panel ? textos.mensajes.avisosIphonePanel : textos.mensajes.avisosIphone}</p> : null}
      {estado === 'bloqueado' ? <Alerta tono="alerta">{textos.mensajes.avisosBloqueados}</Alerta> : null}
      {estado === 'apagado' ? (
        <>
          <p className="text-texto-2">{panel ? textos.mensajes.avisosApagadosPanel : textos.mensajes.avisosApagados}</p>
          <div>
            <Boton type="button" icono={<BellRing className="size-5" />} cargando={trabajando} onClick={() => void activar()}>
              {textos.botones.activarAvisos}
            </Boton>
          </div>
        </>
      ) : null}
      {estado === 'activo' ? (
        <>
          <p>{panel ? textos.mensajes.avisosActivosPanel : textos.mensajes.avisosActivos}</p>
          <div>
            <Boton type="button" variante="secundario" icono={<BellOff className="size-5" />} cargando={trabajando} onClick={() => void desactivar()}>
              {textos.botones.desactivarAvisos}
            </Boton>
          </div>
        </>
      ) : null}
    </section>
  );
}
