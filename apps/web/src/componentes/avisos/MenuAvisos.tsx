"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { cx, textos } from "@gior/ui";
import Link from "@/componentes/Enlace";
import { leerTodosCampana, ultimosAvisos, type AvisoCampana } from "./acciones";
import { CIRCULO_AVISO, ICONO_AVISO, PUNTO_AVISO } from "./iconos";

/**
 * La campanita de la barra (ADR 183): abre los últimos avisos en tarjetas compactas, como en Avisos (ADR 182):
 * círculo de color, título en negrita si no se leyó, dónde/cuándo y hace cuánto; lo urgente sin leer en rojo y arriba.
 * Cada uno lleva a su destino. Al pie, **Ver todos** y **Marcar todo leído**. Se cierra con Escape o tocando afuera.
 */
export function MenuAvisos({
  base,
  sinLeer,
  claseNumero,
}: {
  base: "/admin" | "/local";
  sinLeer: number;
  claseNumero: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState<{
    avisos: AvisoCampana[];
    sinLeer: number;
  } | null>(null);
  const [cargando, iniciar] = useTransition();
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const ruta = usePathname();
  const router = useRouter();
  useEffect(() => setAbierto(false), [ruta]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node))
        setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  const cargar = () => iniciar(async () => setDatos(await ultimosAvisos(base)));
  const abrir = () => {
    const sigue = !abierto;
    setAbierto(sigue);
    if (sigue) cargar();
  };
  const leer = () =>
    iniciar(async () => {
      await leerTodosCampana();
      setDatos(await ultimosAvisos(base));
      router.refresh();
    });

  const n = datos?.sinLeer ?? sinLeer;
  return (
    <div ref={caja} className="sm:relative">
      {/* El número va afuera del botón para que el control de diseño mida solo la campanita. */}
      <span className="relative inline-flex">
        <button
          ref={boton}
          type="button"
          aria-expanded={abierto}
          aria-controls="menu-avisos"
          aria-label={
            n > 0
              ? `${textos.titulos.avisos}: ${n} ${textos.estados.sinLeer.toLowerCase()}`
              : textos.titulos.avisos
          }
          title={textos.titulos.avisos}
          onClick={abrir}
          className="relative inline-flex size-11 items-center justify-center rounded hover:bg-marca-hover sm:size-10"
        >
          <Bell aria-hidden="true" className="size-5" />
        </button>
        {n > 0 ? (
          <span
            aria-hidden="true"
            className={cx("pointer-events-none", claseNumero)}
          >
            {n > 9 ? "9+" : n}
          </span>
        ) : null}
      </span>
      {abierto ? (
        <div
          id="menu-avisos"
          role="region"
          aria-label={textos.titulos.ultimosAvisos}
          // En el celular ocupa el ancho; en la computadora, una columna a la derecha.
          className="fixed inset-x-2 top-14 z-50 flex max-h-[calc(100dvh-4.5rem)] flex-col overflow-hidden rounded-lg border border-borde bg-fondo text-texto shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[26rem]"
        >
          <p className="border-b border-borde px-4 py-3 font-semibold">
            {textos.titulos.ultimosAvisos}
          </p>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {!datos ? (
              <p role="status" className="px-2 py-6 text-center text-texto-2">
                {textos.estados.cargando}
              </p>
            ) : datos.avisos.length === 0 ? (
              <p className="px-2 py-6 text-center text-texto-2">
                {textos.mensajes.sinAvisos}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {datos.avisos.map((a) => {
                  const Icono = ICONO_AVISO[a.dibujo];
                  return (
                    <li key={a.id}>
                      <a
                        href={a.href}
                        data-prueba={`campana-${a.id}`}
                        className={cx(
                          "flex items-start gap-3 rounded-lg border p-3 hover:underline",
                          a.urgente
                            ? "border-peligro bg-peligro text-fondo"
                            : a.nuevo
                              ? "border-borde bg-fondo shadow-sm"
                              : "border-transparent bg-superficie-2",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cx(
                            "inline-flex size-9 shrink-0 items-center justify-center rounded-full",
                            a.urgente
                              ? "bg-fondo text-peligro"
                              : CIRCULO_AVISO[a.color],
                            !a.nuevo && "opacity-60",
                          )}
                        >
                          <Icono className="size-5" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span
                            className={cx(
                              "leading-snug [overflow-wrap:anywhere]",
                              a.nuevo
                                ? "font-bold"
                                : "font-medium text-texto-2",
                            )}
                          >
                            {a.titulo}
                          </span>
                          {a.nuevo ? (
                            <span className="sr-only">
                              {textos.avisos.sinLeer}
                            </span>
                          ) : null}
                          {a.detalle ? (
                            <span
                              className={cx(
                                "line-clamp-2 text-sm [overflow-wrap:anywhere]",
                                a.urgente ? "text-fondo" : "text-texto-2",
                              )}
                            >
                              {a.detalle}
                            </span>
                          ) : null}
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1.5">
                          <span
                            className={cx(
                              "numeros text-xs",
                              a.urgente ? "text-fondo" : "text-texto-2",
                            )}
                          >
                            {a.cuando}
                          </span>
                          {a.nuevo ? (
                            <span
                              aria-hidden="true"
                              className={cx(
                                "size-2.5 rounded-full",
                                a.urgente ? "bg-fondo" : PUNTO_AVISO[a.color],
                              )}
                            />
                          ) : null}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borde px-3 py-2">
            <Link
              href={`${base}/avisos`}
              className="inline-flex min-h-11 items-center px-1 font-semibold text-marca underline underline-offset-4 sm:min-h-9"
            >
              {textos.botones.verTodos}
            </Link>
            {n > 0 ? (
              <button
                type="button"
                onClick={leer}
                disabled={cargando}
                className="inline-flex min-h-11 items-center gap-2 rounded px-2 font-semibold text-texto hover:bg-superficie-2 disabled:opacity-60 sm:min-h-9"
              >
                <CheckCheck aria-hidden="true" className="size-5" />
                {textos.botones.marcarLeidos}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
