import type { Metadata } from 'next';
import { Alerta, Insignia, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { marcaActual } from '@/lib/marca';
import { LogoMarca } from '@/componentes/LogoMarca';

export const metadata: Metadata = { title: textos.titulos.verificarCredencial, robots: { index: false } };
export const dynamic = 'force-dynamic';

/**
 * Adonde lleva el QR de la credencial digital de la app (ADR 067). Página pública, sin sesión:
 * muestra solo nombre, empresa, rol y si está vigente, consultado a la base en este momento.
 */
export default async function VerificarCredencial({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const [marca, c] = await Promise.all([marcaActual(), (await repositorio()).verificarCredencial(codigo).catch(() => null)]);
  const ahora = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date());
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-marca">
          <LogoMarca marca={marca} />
        </p>
        <h1 className="text-2xl font-bold">{textos.titulos.verificarCredencial}</h1>
      </div>
      {c ? (
        <div className="hoja flex flex-col gap-3 p-5 sm:p-6" data-prueba="credencial">
          <p className="text-xl font-bold">{c.nombre}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt className="text-texto-2">{textos.etiquetas.empresa}</dt>
            <dd>{c.empresa}</dd>
            <dt className="text-texto-2">{textos.etiquetas.rol}</dt>
            <dd>{c.rol}</dd>
          </dl>
          <div>
            <Insignia tono={c.vigente ? 'exito' : 'peligro'}>{c.vigente ? textos.estados.vigente : textos.estados.inactivo}</Insignia>
          </div>
          <Alerta tono={c.vigente ? 'exito' : 'peligro'}>
            {c.vigente ? textos.mensajes.credencialVigente : textos.mensajes.credencialNoVigente}
          </Alerta>
          <p className="text-sm text-texto-2">{`${textos.etiquetas.verificadaEl} ${ahora}`}</p>
        </div>
      ) : (
        <Alerta tono="peligro">{textos.mensajes.credencialNoExiste}</Alerta>
      )}
    </main>
  );
}
