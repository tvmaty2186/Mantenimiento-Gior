# Subir Gior Técnicos a Google Play

Todo lo que pide Play Console, listo para copiar (ADR 201). Las imágenes están en esta carpeta. **Acá no va ninguna
contraseña**: el repositorio es público.

## Orden
1. Crear la app en [Play Console](https://play.google.com/console) (**Crear app**): solo lo puede hacer el dueño con su cuenta.
2. Cargar **Contenido de la app** (abajo están las respuestas).
3. **Pruebas → Prueba interna → Crear versión** y subir el archivo `.aab`. **Antes de aceptar la firma de Google, leer "La firma"**.
4. Agregar a la lista los mails de quienes la van a probar (hasta 100) y mandarles el enlace.
5. Más adelante, producción. Si la cuenta personal se creó después del 13/11/2023, antes hay que hacer una prueba
   cerrada con 12 personas durante 14 días seguidos
   ([regla de Google](https://support.google.com/googleplay/android-developer/answer/14151465?hl=es-419)).

## Estado
El proceso completo, los enlaces y lo que sigue están en la [bitácora, §13](../BITACORA.md#13-google-play-store-todo-el-proceso-al-2026-12-31).

- **31/12/2026:** app creada en Play Console (`ar.gior.tecnicos`) y versión 2 (1.1.0) publicada en **prueba interna**, por ahora
  solo para el dueño. Hasta que Google la revise se ve con el nombre temporal "ar.gior.tecnicos (unreviewed)".
- **31/12/2026, prueba cerrada** (pedido del dueño: compartir un enlace, sin cargar mails). **Enviado a revisión el 31/12/2026**
  (suele tardar hasta 7 días; con ubicación en segundo plano puede ser más):
  los 12 formularios de contenido (clasificación: todas las edades), categoría y mail de contacto, ficha completa (el ícono
  y la portada declarados como hechos con IA, con el visto bueno del dueño), país Argentina, versión 2 y, como
  verificadores, el Grupo de Google [gior-tecnicos](https://groups.google.com/g/gior-tecnicos), al que cualquiera puede unirse.
- **Cuando Google apruebe:** cada persona entra al grupo con su cuenta de Google, toca **Unirse al grupo** y después instala desde
  https://play.google.com/apps/testing/ar.gior.tecnicos. Recién con 12 personas durante 14 días se puede pedir producción.
- **Video de ubicación:** en el YouTube del dueño, "No listado", 16 segundos. No borrarlo: los dos formularios apuntan a él.
- **Revisores de Google:** entran con un técnico inventado de la empresa "Prueba Google Play", aislada de Gior. Su clave está en
  el documento privado de claves. No borrar esa empresa ni sus usuarios: Google los usa en cada
  revisión. Tiene el seguimiento prendido las 24 horas para que el revisor vea el botón **Permitir ubicación** en el Inicio.
- **Abierta para todos (producción):** Play Console avisa que esta cuenta primero tiene que completar la prueba cerrada y pedir
  el acceso a producción.

## Crear app
| Pregunta | Respuesta |
|---|---|
| Nombre | Gior Técnicos |
| Idioma predeterminado | Español (Latinoamérica) – es-419 |
| App o juego | App |
| Gratis o pagada | Gratis |

## Ficha de la tienda
**Descripción breve** (hasta 80 caracteres):
> Órdenes de trabajo de mantenimiento: recibilas, hacelas y firmalas en tu celular

**Descripción completa:**
> Gior Técnicos es la app de los técnicos de mantenimiento. Es una herramienta de trabajo: la cuenta la crea tu empresa.
>
> Con la app podés:
> • Ver las órdenes de trabajo que te asignaron y cómo llegar a cada local.
> • Iniciar, pausar y finalizar cada trabajo, con fotos y firma.
> • Pedir materiales desde la orden y ver en qué estado está cada pedido.
> • Cargar el informe del día.
> • Recibir entregas y devolver herramientas con firma.
> • Leer el código QR de los equipos.
> • Seguir trabajando sin señal: se manda solo cuando vuelve.
>
> Ubicación: en tu horario de trabajo, y solo si das el permiso, la app manda tu ubicación a tu empresa aunque esté
> cerrada. Sirve para asignarte el trabajo más cercano y registrar tus llegadas y salidas de cada local.
>
> Para entrar necesitás el usuario y la contraseña que te da tu empresa.

| Dato | Valor |
|---|---|
| Ícono | `icono-512.png` |
| Gráfico de funciones | `portada-1024x500.png` |
| Capturas de teléfono | `captura-1-inicio.png` a `captura-4-informe.png` |
| Categoría | Negocios |
| Mail de contacto | El del dueño (lo eligió el 31/12/2026). **Queda público** en la tienda |
| Política de privacidad | https://mantenimiento-gior.vercel.app/privacidad |

## Contenido de la app
| Formulario | Respuesta |
|---|---|
| Anuncios | No contiene anuncios |
| Acceso a la app | Todo o parte está restringido. Usuario y contraseña de una cuenta de prueba (se crean en ese momento y se guardan en el documento privado de claves) |
| Público objetivo | 18 años o más |
| Clasificación del contenido | Categoría: el resto de los tipos de app. Violencia, sexo, drogas, apuestas y compras: no. Contenido en línea: sí (órdenes y documentos). ¿Los usuarios se comunican entre sí?: sí (mensajes con el local), sin bloquear, denunciar ni moderar. ¿Comparte la ubicación del usuario con otros usuarios?: sí (con su empresa) |
| App de noticias, salud, finanzas, gobierno | No |
| Identificador de publicidad | No lo usa |

### Seguridad de los datos
No hace falta mientras esté solo en prueba interna; sí para la prueba cerrada y producción
([regla](https://support.google.com/googleplay/android-developer/answer/10787469?hl=es-419)).

- ¿Recopila datos? **Sí**. ¿Viajan cifrados? **Sí**. ¿Se puede pedir que se borren? **Sí** (dirección: la de la política de privacidad).
- ¿Se puede crear una cuenta en la app? **No**: las crea la empresa (cuentas de trabajo).
- El formulario se carga de una vez con **Importar desde CSV** (antes, **Exportar a CSV** para bajar el modelo).
- ¿Comparte datos con terceros? **No** (Supabase, Expo y Firebase los procesan por cuenta de la empresa).

| Dato | Obligatorio | Para qué |
|---|---|---|
| Ubicación aproximada y precisa | Sí | Funciones de la app |
| Nombre, mail, teléfono, identificador de usuario | Sí (el mail y el teléfono, opcionales) | Funciones de la app, administración de la cuenta |
| Otra información personal (talles, sector, vehículo) | Opcional | Funciones de la app |
| Otro contenido que escribe la persona (informes, observaciones) | Sí | Funciones de la app |
| Fotos | Opcional | Funciones de la app |
| Archivos y documentos (formularios y firmas) | Sí | Funciones de la app |
| Mensajes en la app | Opcional | Funciones de la app |
| Registros de fallas y diagnóstico | Sí | Estadísticas (arreglar errores) |
| Identificador del dispositivo (avisos) | Opcional | Funciones de la app |

### Ubicación en segundo plano
Se declara también para la prueba interna, y la revisión puede tardar varias semanas
([regla](https://support.google.com/googleplay/android-developer/answer/9799150?hl=es-419)).

**Función principal:**
> Gior Técnicos es una app de trabajo para técnicos de mantenimiento que recorren locales. Durante el horario laboral, la
> empresa ve qué técnico está más cerca de una urgencia para asignársela, y el sistema registra la hora de llegada y de
> salida de cada local.

**Por qué en segundo plano:**
> El técnico maneja o trabaja con el celular guardado, con la app cerrada. Si la ubicación se tomara solo con la app
> abierta, no se registrarían las llegadas y salidas ni se sabría quién está más cerca de una urgencia. Se envía cada 2
> minutos como máximo, solo en el horario laboral, con una notificación fija a la vista, y se borra a los 15 días. El
> técnico acepta un aviso dentro de la app antes de que se pida el permiso.

**Video** (30 segundos, grabado con la pantalla de un Android; se sube a YouTube como "No listado"):
1. En los ajustes del celular, sacarle a la app el permiso de ubicación.
2. Empezar a grabar y abrir **Gior Técnicos**.
3. En el Inicio, tocar **Permitir ubicación**. Dejar el aviso "Tu ubicación en el trabajo" cinco segundos, para que se lea.
4. Tocar **Ahora no**: el aviso se cierra y no se pide nada.
5. Tocar otra vez **Permitir ubicación** y **Acepto**.
6. En los carteles del celular: **Mientras se usa la app** y después **Permitir todo el tiempo**.
7. Volver a la app, cerrarla y bajar la barra de avisos: se ve "Compartís tu ubicación en el horario de trabajo.".

### Servicio en primer plano (tipo ubicación)
Mismo video que arriba. Tarea marcada: **Uso compartido de la ubicación iniciado por el usuario**.

## La firma
La APK que ya se instaló está firmada con una clave que guarda Expo. Si Google firma la app con otra, **esos celulares no
pueden actualizar desde Play**: hay que desinstalar e instalar de nuevo (lo guardado sin enviar se pierde). Al crear la
primera versión se puede elegir **usar una clave propia** y subir la de Expo; es una decisión que después no se cambia
con facilidad. Mientras la app esté en prueba en pocos celulares, lo simple es dejar la clave de Google y reinstalar.

## Cada versión
- Archivo: `eas build --platform android --profile production` (o el conector de Expo). El número de versión sube solo.
- Las actualizaciones chicas van por EAS a **dos** canales: `preview` (APK) y `production` (Google Play).
- Permisos que la app no usa y se sacan del archivo: micrófono y mostrarse sobre otras apps (`blockedPermissions`).
