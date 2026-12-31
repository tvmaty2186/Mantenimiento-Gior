import 'server-only';
import type { Repositorio } from '@/lib/datos/tipos';
import { archivosSupabase } from './archivos';
import { auditoriasSupabase } from './auditorias';
import { avisosSupabase } from './avisos';
import { cuadrillasSupabase } from './cuadrillas';
import { empresasSupabase } from './empresas';
import { entregasSupabase } from './entregas';
import { formulariosSupabase } from './formularios';
import { herramientasSupabase } from './herramientas';
import { localesSupabase } from './locales';
import { ordenesSupabase } from './ordenes';
import { planesSupabase } from './planes';
import { portalSupabase } from './portal';
import { proveedoresSupabase } from './proveedores';
import { seguimientoSupabase } from './seguimiento';
import { sistemaSupabase } from './sistema';
import { solicitudesSupabase } from './solicitudes';
import { stockSupabase } from './stock';
import { ticketsSupabase } from './tickets';
import { turnosSupabase } from './turnos';
import { usuariosSupabase } from './usuarios';
import { vehiculosSupabase } from './vehiculos';

/** Producción: los datos están en Supabase, con las reglas de la base. Un archivo por tema; si falta un método, TypeScript avisa acá. */
export const repositorioSupabase: Repositorio = {
  modo: 'supabase',
  ...usuariosSupabase,
  ...empresasSupabase,
  ...localesSupabase,
  ...formulariosSupabase,
  ...ordenesSupabase,
  ...proveedoresSupabase,
  ...planesSupabase,
  ...stockSupabase,
  ...entregasSupabase,
  ...solicitudesSupabase,
  ...herramientasSupabase,
  ...auditoriasSupabase,
  ...archivosSupabase,
  ...seguimientoSupabase,
  ...cuadrillasSupabase,
  ...vehiculosSupabase,
  ...avisosSupabase,
  ...portalSupabase,
  ...turnosSupabase,
  ...ticketsSupabase,
  ...sistemaSupabase,
};
