import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Download, LogOut, Smartphone } from "lucide-react";
import { Boton, textos } from "@gior/ui";
import { contexto } from "@/lib/contexto";
import { usaSoloApp } from "@/lib/portal";
import { marcaActual } from "@/lib/marca";
import { LogoMarca } from "@/componentes/LogoMarca";
import { BotonEnlace } from "@/componentes/BotonEnlace";
import { salir } from "../admin/acciones";

export const metadata: Metadata = { title: textos.soloApp.titulo };

/**
 * Los técnicos solo entran a la app (ADR 136): si abren el sistema o el portal en el navegador, llegan acá.
 * Un botón para bajar la app (/app, ADR 123) y otro para salir.
 */
export default async function PaginaSoloApp() {
  const { permisos, sesion } = await contexto();
  if (sesion.esSuperadmin || !usaSoloApp(permisos)) redirect("/");
  const marca = await marcaActual();
  return (
    <main
      id="contenido"
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10"
    >
      <div className="flex w-full flex-col gap-6">
        <p className="text-base font-semibold text-marca">
          <LogoMarca marca={marca} />
        </p>
        <div className="hoja flex flex-col gap-4 p-5 sm:p-6">
          <Smartphone aria-hidden="true" className="size-10 text-marca" />
          <h1 className="text-2xl font-bold">{textos.soloApp.titulo}</h1>
          <p>{textos.soloApp.texto.replace("{nombre}", sesion.nombre)}</p>
          <p className="text-texto-2">{textos.soloApp.ayuda}</p>
          <BotonEnlace
            href="/app"
            tamano="grande"
            icono={<Download className="size-5" />}
            externo
            className="w-full"
          >
            {textos.soloApp.bajarApp}
          </BotonEnlace>
          <form action={salir}>
            {/* Salir como enlace de texto: que no compita con Bajar la app (ADR 181). */}
            <Boton
              type="submit"
              variante="terciario"
              className="w-full underline underline-offset-4"
              icono={<LogOut className="size-5" />}
            >
              {textos.botones.salir}
            </Boton>
          </form>
        </div>
      </div>
    </main>
  );
}
