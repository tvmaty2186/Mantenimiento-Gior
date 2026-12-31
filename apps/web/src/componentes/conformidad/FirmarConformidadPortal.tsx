'use client';

import { useRef, useState } from 'react';
import { PenLine, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Entrada, PanelFirma, cx, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { firmarConformidad, type EstadoConformidad } from '@/app/admin/ordenes/conformidad';

const P = textos.portal;

/**
 * Firmar la conformidad desde el portal (ADR 181): dos botones grandes ("Quedó bien" / "Hay un problema"), el
 * recuadro de firma alto y a todo el ancho y un botón Firmar grande. Comentario siempre a la vista (si hay un
 * problema, se pide); sin puntaje ni cargo, igual que la app (ADR 191). Si falta la firma, lo dice y lleva al
 * recuadro sin enviar.
 */
export function FirmarConformidadPortal({ ordenId, volverA, nombreInicial }: { ordenId: string; volverA: string; nombreInicial: string }) {
  const { estado, enviar, enviando } = useEnvio<EstadoConformidad>(firmarConformidad.bind(null, ordenId, volverA), {});
  const [conforme, setConforme] = useState<'si' | 'no'>('si');
  const [escrita, setEscrita] = useState(false);
  const [faltaFirma, setFaltaFirma] = useState(false);
  const zonaFirma = useRef<HTMLDivElement>(null);
  const e = estado.errores ?? {};
  const errorFirma = escrita ? undefined : faltaFirma ? P.faltaFirma : e.firma;

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(ev) => {
        const datos = new FormData(ev.currentTarget);
        if (!escrita && !String(datos.get('firma') ?? '')) {
          ev.preventDefault();
          setFaltaFirma(true);
          const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          zonaFirma.current?.scrollIntoView({ block: 'center', behavior: quieto ? 'auto' : 'smooth' });
          zonaFirma.current?.querySelector('svg')?.focus({ preventScroll: true });
          return;
        }
        setFaltaFirma(false);
        enviar(ev);
      }}
    >
      {estado.mensaje && !faltaFirma ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-lg font-semibold">{P.comoQuedo}</legend>
        <input type="hidden" name="conforme" value={conforme} />
        <div className="flex flex-wrap gap-3">
          {(
            [
              ['si', P.quedoBienSi, <ThumbsUp key="si" className="size-6" />, 'border-exito bg-exito-suave text-exito'],
              ['no', P.quedoBienNo, <ThumbsDown key="no" className="size-6" />, 'border-peligro bg-peligro-suave text-peligro'],
            ] as const
          ).map(([valor, texto, icono, activo]) => (
            <button
              key={valor}
              type="button"
              aria-pressed={conforme === valor}
              onClick={() => setConforme(valor)}
              className={cx(
                'flex min-h-16 flex-1 basis-auto flex-col items-center justify-center gap-1 whitespace-nowrap rounded-lg border-2 px-4 py-2 text-base font-semibold',
                conforme === valor ? activo : 'border-borde bg-fondo text-texto hover:bg-superficie-2',
              )}
            >
              <span aria-hidden="true">{icono}</span>
              {texto}
            </button>
          ))}
        </div>
      </fieldset>

      {/* Comentario de quien firma, siempre a la vista; si hay un problema, hace falta (ADR 191). */}
      <Campo
        etiqueta={textos.etiquetas.comentario}
        opcional={conforme === 'si'}
        ayuda={conforme === 'si' ? undefined : P.queQuedoMal}
        error={e.comentario}
      >
        <AreaTexto name="comentario" maxLength={1000} />
      </Campo>

      <Campo etiqueta={textos.etiquetas.nombreFirmante} error={e.nombre}>
        <Entrada name="nombre" maxLength={120} autoComplete="name" defaultValue={nombreInicial} />
      </Campo>

      <div ref={zonaFirma} className="flex scroll-mt-24 flex-col gap-2">
        <p className="text-base font-semibold">{P.firmaAqui}</p>
        <PanelFirma name="firma" etiqueta={P.firmaTuya} textoBorrar={textos.botones.borrarFirma} error={errorFirma} deshabilitado={escrita} grande />
        <Casilla
          name="firmaEscrita"
          value="si"
          etiqueta={textos.etiquetas.firmarConNombre}
          ayuda={textos.ayudas.firmarConNombre}
          checked={escrita}
          onChange={(ev) => {
            setEscrita(ev.target.checked);
            setFaltaFirma(false);
          }}
        />
      </div>

      <Boton type="submit" tamano="grande" anchoCompleto icono={<PenLine className="size-5" />} cargando={enviando}>
        {P.firmar}
      </Boton>
      <p className="text-sm text-texto-2">{textos.ayudas.conformidadInmutable}</p>
    </form>
  );
}
