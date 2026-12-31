import 'server-only';
import type { Repositorio } from '@/lib/datos/tipos';
import { archivosDemo } from './archivos';
import { auditoriasDemo } from './auditorias';
import { avisosDemo } from './avisos';
import { cuadrillasDemo } from './cuadrillas';
import { empresasDemo } from './empresas';
import { entregasDemo } from './entregas';
import { formulariosDemo } from './formularios';
import { herramientasDemo } from './herramientas';
import { localesDemo } from './locales';
import { ordenesDemo } from './ordenes';
import { planesDemo } from './planes';
import { portalDemo } from './portal';
import { proveedoresDemo } from './proveedores';
import { seguimientoDemo } from './seguimiento';
import { sistemaDemo } from './sistema';
import { solicitudesDemo } from './solicitudes';
import { stockDemo } from './stock';
import { ticketsDemo } from './tickets';
import { turnosDemo } from './turnos';
import { usuariosDemo } from './usuarios';
import { vehiculosDemo } from './vehiculos';

export { guardarVideoDemo } from './apoyo/archivos';

/** Modo demostración: los datos viven en la memoria del servidor. Un archivo por tema; si falta un método, TypeScript avisa acá. */
export const repositorioDemo: Repositorio = {
  modo: 'demo',
  ...usuariosDemo,
  ...empresasDemo,
  ...localesDemo,
  ...formulariosDemo,
  ...ordenesDemo,
  ...proveedoresDemo,
  ...planesDemo,
  ...stockDemo,
  ...entregasDemo,
  ...solicitudesDemo,
  ...herramientasDemo,
  ...auditoriasDemo,
  ...archivosDemo,
  ...seguimientoDemo,
  ...cuadrillasDemo,
  ...vehiculosDemo,
  ...avisosDemo,
  ...portalDemo,
  ...turnosDemo,
  ...ticketsDemo,
  ...sistemaDemo,
};
