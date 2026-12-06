import { useEffect, useRef, useState } from 'react';

/**
 * Borrador de una planilla mientras se crea algo en otra pantalla ("Guardar y volver", ADR 058).
 * Vive en la pestaña (sessionStorage): no viaja al servidor y se borra al leerlo.
 */
const PREFIJO = 'gior:borrador:';

export function guardarBorrador(clave: string, datos: unknown) {
  try {
    sessionStorage.setItem(PREFIJO + clave, JSON.stringify(datos));
  } catch {
    // Sin almacenamiento (modo privado lleno): se vuelve igual, sin lo cargado.
  }
}

export function tomarBorrador<T>(clave: string): T | null {
  try {
    const texto = sessionStorage.getItem(PREFIJO + clave);
    sessionStorage.removeItem(PREFIJO + clave);
    return texto ? (JSON.parse(texto) as T) : null;
  } catch {
    return null;
  }
}

/** Valores de texto de un formulario (un valor por nombre; los repetidos, en lista). */
export function valoresFormulario(form: HTMLFormElement): Record<string, string | string[]> {
  const datos: Record<string, string | string[]> = {};
  for (const [k, v] of new FormData(form).entries()) {
    if (typeof v !== 'string') continue;
    const previo = datos[k];
    datos[k] = previo === undefined ? v : Array.isArray(previo) ? [...previo, v] : [previo, v];
  }
  return datos;
}

/**
 * Borrador de una planilla con "+ Nuevo …" que lleva a otra pantalla y vuelve (ADR 058).
 * - `formulario`: ref del `<form>`; `vuelta`: usarla como `key` del form para recargar los valores al volver.
 * - `valor(nombre, siNo)`: valor inicial de un campo no controlado (lo del borrador, o `siNo`).
 * - `guardar(estado)`: guarda los campos del form más el estado controlado antes de salir.
 * - `alRestaurar(estado)`: recibe el estado controlado guardado, al volver.
 */
export function useBorrador<E extends object>(clave: string, restaurar: boolean, alRestaurar: (estado: E) => void) {
  const formulario = useRef<HTMLFormElement>(null);
  const [campos, setCampos] = useState<Record<string, string | string[]> | null>(null);
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    if (!restaurar) return;
    const b = tomarBorrador<{ campos: Record<string, string | string[]>; estado: E }>(clave);
    if (!b) return;
    alRestaurar(b.estado);
    setCampos(b.campos);
    setVuelta((v) => v + 1);
    // Solo al llegar a la pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const valor = (nombre: string, siNo: string) => {
    const v = campos?.[nombre];
    return typeof v === 'string' ? v : siNo;
  };
  const guardar = (estado: E) => {
    if (formulario.current) guardarBorrador(clave, { campos: valoresFormulario(formulario.current), estado });
  };
  return { formulario, vuelta, valor, guardar };
}
