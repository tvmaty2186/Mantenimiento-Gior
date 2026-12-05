import { useActionState, useTransition, type FormEvent } from 'react';

/**
 * Envío de formularios con una acción del servidor SIN que React vacíe los campos al terminar
 * (si hay errores, lo escrito queda). Uso: `<form onSubmit={enviar} noValidate>`.
 */
export function useEnvio<E extends object>(accion: (previo: E, datos: FormData) => Promise<E>, inicial: E) {
  const [estado, ejecutar, enviando] = useActionState<E, FormData>(accion, inicial as Awaited<E>);
  const [, iniciar] = useTransition();
  const enviar = (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const datos = new FormData(ev.currentTarget);
    const boton = (ev.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (boton?.name) datos.set(boton.name, boton.value);
    iniciar(async () => {
      await ejecutar(datos);
    });
  };
  return { estado, enviar, enviando };
}
