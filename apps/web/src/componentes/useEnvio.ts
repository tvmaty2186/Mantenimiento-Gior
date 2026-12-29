import { useActionState, useTransition, type FormEvent } from 'react';
import { textos } from '@gior/ui';
import { EVENTO_VERSION_VIEJA, esVersionVieja } from '@/lib/versionVieja';
import { useIrAlMensaje } from './irAlMensaje';

/**
 * Envío de formularios con una acción del servidor SIN que React vacíe los campos al terminar
 * (si hay errores, lo escrito queda). Al terminar, la pantalla va hasta el error o el cartel (ADR 158).
 * Si se publicó una versión nueva y el servidor ya no reconoce el envío, lo escrito también queda (ADR 168).
 * Uso: `<form onSubmit={enviar} noValidate>`.
 */
export function useEnvio<E extends object>(accion: (previo: E, datos: FormData) => Promise<E>, inicial: E) {
  const [estado, ejecutar, enviando] = useActionState<E, FormData>(async (previo, datos) => {
    try {
      return await accion(previo as E, datos);
    } catch (e) {
      if (!esVersionVieja(e)) throw e;
      window.dispatchEvent(new Event(EVENTO_VERSION_VIEJA));
      return { ...inicial, mensaje: textos.mensajes.versionVieja } as Awaited<E>;
    }
  }, inicial as Awaited<E>);
  const [, iniciar] = useTransition();
  const formulario = useIrAlMensaje(estado, enviando);
  const enviar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    formulario.current = ev.currentTarget;
    const datos = new FormData(ev.currentTarget);
    const boton = (ev.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (boton?.name) datos.set(boton.name, boton.value);
    iniciar(async () => {
      await ejecutar(datos);
    });
  };
  return { estado, enviar, enviando };
}
