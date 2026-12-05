/**
 * Textos fijos de la interfaz (español rioplatense, voseo).
 * Cada grupo tiene un largo máximo (doc 11 §4.3) verificado por una prueba automática.
 * Si un texto no entra, se reescribe más corto: nunca se achica la letra ni se parte el botón.
 */

export const LIMITES = {
  botones: 22,
  etiquetas: 32,
  menu: 18,
  estados: 16,
  titulos: 28,
  mensajes: 80,
  ayudas: 120,
} as const;

export const textos = {
  botones: {
    ingresar: 'Ingresar',
    salir: 'Salir',
    guardar: 'Guardar',
    guardarCambios: 'Guardar cambios',
    descartar: 'Descartar',
    cancelar: 'Cancelar',
    crearRol: 'Nuevo rol',
    crear: 'Crear',
    borrarFiltros: 'Borrar filtros',
    aplicar: 'Aplicar',
    seleccionarTodo: 'Seleccionar todo',
    ajustarColumnas: 'Ajustar columnas',
    restablecerVista: 'Restablecer vista',
    abrirMenu: 'Menú',
    cerrar: 'Cerrar',
    ordenarAsc: 'Ordenar A → Z',
    ordenarDesc: 'Ordenar Z → A',
    quitarOrden: 'Quitar orden',
    mostrarContrasena: 'Mostrar contraseña',
    ocultarContrasena: 'Ocultar contraseña',
  },
  etiquetas: {
    email: 'Email',
    contrasena: 'Contraseña',
    empresa: 'Empresa',
    nombreRol: 'Nombre del rol',
    descripcion: 'Descripción',
    copiarDe: 'Copiar permisos de',
    buscar: 'Buscar',
    rolVisible: 'Rol',
    contiene: 'Contiene',
  },
  menu: {
    inicio: 'Inicio',
    roles: 'Roles y permisos',
  },
  estados: {
    activo: 'Activo',
    inactivo: 'Inactivo',
    plantilla: 'Plantilla',
    sinGuardar: 'Sin guardar',
    soloLectura: 'Solo lectura',
  },
  titulos: {
    ingresar: 'Ingresar al sistema',
    inicio: 'Inicio',
    roles: 'Roles y permisos',
    nuevoRol: 'Nuevo rol',
    modoDemo: 'Modo demostración',
  },
  mensajes: {
    credencialesInvalidas: 'Email o contraseña incorrectos. Revisalos y probá de nuevo.',
    cambiosGuardados: 'Los cambios se guardaron.',
    cambiosPendientes: 'Tenés cambios sin guardar.',
    sinPermisoEditar: 'Podés ver los roles, pero no modificarlos.',
    conflictoVersion: 'Otra persona modificó este rol. Recargá la página y volvé a intentar.',
    ultimoAdmin: 'La empresa tiene que tener al menos un administrador activo.',
    errorGeneral: 'No se pudo completar la acción. Probá de nuevo en unos minutos.',
    sinResultados: 'No hay resultados con estos filtros.',
    sinEmpresa: 'Tu usuario todavía no pertenece a ninguna empresa.',
    nombreObligatorio: 'Ingresá un nombre para el rol.',
  },
  ayudas: {
    modoDemo:
      'Estás viendo datos de prueba. Nada de lo que hagas se guarda de forma permanente.',
    alcances:
      'Empresa: todos los datos. Locales: solo los locales asignados. Propio: solo lo suyo.',
    matrizMovil: 'Elegí un rol para ver y editar sus permisos.',
  },
} as const;

export type GrupoTextos = keyof typeof textos;
