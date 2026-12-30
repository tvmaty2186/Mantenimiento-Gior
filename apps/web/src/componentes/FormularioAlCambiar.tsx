'use client';

import type { FormHTMLAttributes } from 'react';

/**
 * Formulario de filtros (GET) que se aplica solo al cambiar un campo: no hace falta tocar "Filtrar"
 * (auditoría de diseño, hallazgo 12). El botón queda para quien navega con teclado o sin JavaScript.
 */
export function FormularioAlCambiar(props: FormHTMLAttributes<HTMLFormElement>) {
  return (
    <form
      method="get"
      {...props}
      onChange={(e) => {
        const campo = e.target as HTMLElement;
        if (campo instanceof HTMLSelectElement || (campo instanceof HTMLInputElement && (campo.type === 'checkbox' || campo.type === 'radio'))) {
          e.currentTarget.requestSubmit();
        }
      }}
    />
  );
}
