import { useActionState, useTransition, type FormEvent } from 'react';
import { useIrAlMensaje } from './irAlMensaje';

/**
 * Envío de formularios con una acción del servidor SIN que React vacíe los campos al terminar
 * (si hay errores, lo escrito queda). Al terminar, la pantalla va hasta el error o el cartel (ADR 158).
 * Uso: `<form onSubmit={enviar} noValidate>`.
 */
export function useEnvio<E extends object>(accion: (previo: E, datos: FormData) => Promise<E>, inicial: E) {
  const [estado, ejecutar, enviando] = useActionState<E, FormData>(accion, inicial as Awaited<E>);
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
