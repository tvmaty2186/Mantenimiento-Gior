import { nombreUnidad, opcionesUnidad } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { SelectorLista } from './selector-lista';

/** Unidad como lista desplegable con buscador (ADR 189). Se guarda el código corto ("kg"). */
export function SelectorUnidad({ valor, alCambiar, etiqueta = textos.etiquetas.unidad }: { valor: string; alCambiar: (v: string) => void; etiqueta?: string }) {
  return (
    <SelectorLista
      etiqueta={etiqueta}
      textoElegido={nombreUnidad(valor) || null}
      valor={valor}
      opciones={opcionesUnidad(valor).map((u) => ({ id: u.valor, texto: u.nombre }))}
      alCambiar={alCambiar}
    />
  );
}
