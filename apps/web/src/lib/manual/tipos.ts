/** Manual que se ve en Ayuda (ADR 173). Lo arma `generar.ts` desde `docs/manual`. */
export type Bloque =
  | { t: 'p'; x: string }
  | { t: 'ul' | 'ol'; i: string[] }
  | { t: 'tabla'; c: string[]; f: string[][] };

/** Una pregunta con su respuesta: una acción, una parte de la pantalla o un mensaje. */
export interface Tema {
  id: string;
  titulo: string;
  /** Es un paso a paso (de "Acciones"): va primero en el buscador. */
  accion?: true;
  bloques: Bloque[];
}

export interface Ficha {
  id: string;
  perfil: 'gestion' | 'encargados' | 'tecnicos';
  titulo: string;
  para: string;
  llega: string;
  /** Con uno de estos permisos se ve la ficha. Vacío: la ve cualquiera. */
  permisos: string[];
  soloSuperadmin: boolean;
  temas: Tema[];
}
