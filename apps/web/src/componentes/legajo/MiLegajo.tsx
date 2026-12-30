import { notFound } from 'next/navigation';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { FormularioLegajo } from './FormularioLegajo';
import { FormularioContrasena } from './FormularioContrasena';
import { CambiarContrasenaPlegable } from './CambiarContrasenaPlegable';

/** Mi legajo (ADR 093): en el panel o en el portal del encargado (ADR 125; en el portal, sin datos de técnico – ADR 181). */
export async function MiLegajo({ volver, guardado, bienvenida }: { volver: '/admin/mi-legajo' | '/local/mi-legajo'; guardado: boolean; bienvenida: boolean }) {
  const { empresa, sesion } = await contexto();
  if (!empresa) notFound();
  const repo = await repositorio();
  const [legajo, sectores] = await Promise.all([repo.legajo(empresa.id, sesion.usuarioId), repo.sectoresLegajo(empresa.id)]);
  if (!legajo) notFound();
  const portal = volver === '/local/mi-legajo';
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.miLegajo} ayuda={textos.ayudas.miLegajo} />
      {bienvenida ? <Alerta tono="info">{textos.mensajes.completaLegajo}</Alerta> : null}
      {guardado ? <Alerta tono="exito">{textos.mensajes.legajoGuardado}</Alerta> : null}
      {portal ? (
        // En el portal, lo que más se busca arriba: cambiar la contraseña, en su propio paso (ADR 181).
        <CambiarContrasenaPlegable>
          <FormularioContrasena />
        </CambiarContrasenaPlegable>
      ) : null}
      <section aria-label={portal ? textos.portal.misDatos : undefined} className={portal ? 'hoja p-4' : 'hoja p-5'}>
        <FormularioLegajo legajo={legajo} modo={portal ? 'local' : 'propio'} volver={volver} sectores={sectores} />
      </section>
      {portal ? null : (
        <section aria-labelledby="cambiar-contrasena" className="hoja flex flex-col gap-4 p-5">
          <h2 id="cambiar-contrasena" className="text-xl font-semibold">{textos.titulos.cambiarContrasena}</h2>
          <FormularioContrasena />
        </section>
      )}
    </div>
  );
}
