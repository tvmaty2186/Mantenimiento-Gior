'use client';

import { useEffect, useState } from 'react';
import { Copy, MessageCircle } from 'lucide-react';
import { Alerta, Boton, GrupoBotones, textos } from '@gior/ui';
import Enlace from '@/componentes/Enlace';
import { enlaceWhatsapp } from '@/lib/legajo';

/** Invitación por WhatsApp (ADR 093): el enlace listo para mandar (a su número o eligiendo el contacto) o copiar. */
/** Usuario con el que entra, y adónde seguir: su ficha o invitar a otra persona (ADR 184). */
function DespuesDelAlta({ usuarioId, aviso }: { usuario?: string; usuarioId?: string | null | undefined; aviso?: string | null | undefined }) {
  return (
    <>
      {aviso ? <Alerta tono="alerta">{aviso}</Alerta> : null}
      <GrupoBotones alinear="inicio">
        {usuarioId ? (
          <Enlace href={`/admin/usuarios/${usuarioId}`} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-md border border-borde-campo px-4 font-semibold sm:min-h-10">
            {textos.botones.verSuFicha}
          </Enlace>
        ) : null}
        {/* Recarga la pantalla de invitar para que el formulario quede vacío. */}
        <a href="/admin/usuarios/invitar" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-md border border-borde-campo px-4 font-semibold sm:min-h-10">
          {textos.botones.invitarOtra}
        </a>
        <Enlace href="/admin/personal" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-md px-4 font-semibold text-marca underline underline-offset-4 sm:min-h-10">
          {textos.botones.irAPersonal}
        </Enlace>
      </GrupoBotones>
    </>
  );
}

export function CompartirInvitacion({
  enlace, nombre, telefono, usuario, claveNueva = false, usuarioId, aviso,
}: {
  enlace: string; nombre: string; telefono: string; usuario: string; claveNueva?: boolean;
  usuarioId?: string | null; aviso?: string | null;
}) {
  const [completo, setCompleto] = useState(enlace);
  const [copiado, setCopiado] = useState(false);
  // En la demo el enlace es relativo: se completa con la dirección del panel.
  useEffect(() => {
    if (enlace.startsWith('/')) setCompleto(`${window.location.origin}${enlace}`);
  }, [enlace]);
  const mensaje = claveNueva
    ? `Hola ${nombre}, entrá a este enlace para elegir una contraseña nueva del sistema de Mantenimiento: ${completo} . ` +
      `Tu usuario para entrar es ${usuario}.`
    : `Hola ${nombre}, te invitamos al sistema de Mantenimiento. ` +
      `Entrá a este enlace para elegir tu contraseña y completar tu legajo: ${completo} . ` +
      `Tu usuario para entrar es ${usuario}.`;
  return (
    <section aria-labelledby="invitacion-lista" className="hoja flex flex-col gap-4 p-5">
      <h2 id="invitacion-lista" className="text-xl font-semibold">{claveNueva ? textos.titulos.enlaceClaveNuevaListo : textos.titulos.invitacionLista}</h2>
      <Alerta tono="exito">{textos.mensajes.invitacionWhatsapp}</Alerta>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-md border border-borde bg-superficie p-3">
        <dt className="font-semibold">{textos.etiquetas.nombreUsuario}</dt>
        <dd className="break-all text-lg font-semibold" data-prueba="usuario-invitado">{usuario}</dd>
        <dt className="font-semibold">{textos.oficina.enlaceInvitacion}</dt>
        <dd className="break-all text-sm">{completo}</dd>
      </dl>
      <GrupoBotones alinear="inicio">
        <a
          href={enlaceWhatsapp(telefono, mensaje)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md bg-[#15803d] px-4 font-semibold text-white hover:bg-[#166534] sm:min-h-10"
        >
          <MessageCircle aria-hidden="true" className="size-5" />
          {textos.botones.mandarWhatsapp}
        </a>
        <Boton
          variante="secundario"
          icono={<Copy className="size-5" />}
          onClick={async () => {
            await navigator.clipboard?.writeText(mensaje);
            setCopiado(true);
          }}
        >
          {copiado ? textos.botones.enlaceCopiado : textos.botones.copiarEnlace}
        </Boton>
      </GrupoBotones>
      {claveNueva || usuarioId === undefined ? null : <DespuesDelAlta usuario={usuario} usuarioId={usuarioId} aviso={aviso} />}
    </section>
  );
}

/**
 * Alta con contraseña (ADR 112): la cuenta ya está lista. Muestra con qué usuario entra y deja avisarle por
 * WhatsApp dónde entrar. La contraseña no va en el mensaje: quien la puso se la pasa.
 */
export function UsuarioCreado({
  nombre, telefono, usuario, usuarioId, aviso,
}: { nombre: string; telefono: string; usuario: string; usuarioId?: string | null; aviso?: string | null }) {
  const [direccion, setDireccion] = useState('');
  const [copiado, setCopiado] = useState(false);
  useEffect(() => setDireccion(`${window.location.origin}/ingresar`), []);
  const mensaje =
    `Hola ${nombre}, ya tenés usuario en el sistema de Mantenimiento. Entrá en ${direccion} ` +
    `con tu usuario ${usuario} y la contraseña que te paso.`;
  return (
    <section aria-labelledby="usuario-creado" className="hoja flex flex-col gap-4 p-5">
      <h2 id="usuario-creado" className="text-xl font-semibold">{textos.titulos.usuarioCreado}</h2>
      <Alerta tono="exito">{textos.mensajes.usuarioCreado}</Alerta>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-md border border-borde bg-superficie p-3">
        <dt className="font-semibold">{textos.etiquetas.nombreUsuario}</dt>
        <dd className="break-all" data-prueba="usuario-creado">{usuario}</dd>
        <dt className="font-semibold">{textos.etiquetas.dondeEntra}</dt>
        <dd className="break-all">{direccion}</dd>
      </dl>
      <GrupoBotones alinear="inicio">
        <a
          href={enlaceWhatsapp(telefono, mensaje)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md bg-[#15803d] px-4 font-semibold text-white hover:bg-[#166534] sm:min-h-10"
        >
          <MessageCircle aria-hidden="true" className="size-5" />
          {textos.botones.avisarWhatsapp}
        </a>
        <Boton
          variante="secundario"
          icono={<Copy className="size-5" />}
          onClick={async () => {
            await navigator.clipboard?.writeText(mensaje);
            setCopiado(true);
          }}
        >
          {copiado ? textos.botones.enlaceCopiado : textos.botones.copiarDatos}
        </Boton>
      </GrupoBotones>
      <DespuesDelAlta usuario={usuario} usuarioId={usuarioId} aviso={aviso} />
    </section>
  );
}
