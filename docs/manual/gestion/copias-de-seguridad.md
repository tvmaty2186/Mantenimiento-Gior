# Copias de seguridad

**Para qué sirve:** que nada se pierda. Cada madrugada se guarda en el Google Drive de la gerencia una copia de todo: órdenes,
tickets, locales, equipos, personas, fotos y papeles.
**Quién la ve:** las copias, solo quien tiene ese Google Drive. El aviso de que falta una copia les llega a quienes
administran la configuración · permiso `configuracion.administrar` · **Cómo se llega:** Google Drive › **Copias de seguridad Gior**

## Qué hay en la carpeta
| Elemento | Qué es | Cuánto queda |
|---|---|---|
| base_… | Todos los datos de ese día | 30 días, y la primera de cada mes durante un año |
| archivos_… | Las fotos y los papeles nuevos desde la copia anterior | Siempre |

Los archivos están **cerrados con una frase**. No se abren con doble clic, y sin la frase nadie los puede abrir.

## Acciones
### Saber si las copias funcionan
1. Abrí Google Drive y entrá en **Copias de seguridad Gior**.
2. Mirá la fecha del último archivo que empieza con **base_**.
**Resultado:** tiene que ser de hoy o de ayer. Si pasan 36 horas sin una copia, el sistema avisa solo.

### Volver a ponerlas en marcha
1. Entrá en **script.google.com** con la cuenta de Google donde están las copias y abrí el proyecto de las copias.
2. Elegí **instalar** y tocá **Ejecutar**.
3. Si Google pide permiso, aceptalo.
**Resultado:** al terminar dice **LISTO** y aparece una copia nueva en la carpeta. Si dice que no está autorizado, hay que
pedir un código nuevo a quien mantiene el sistema.

### Recuperar los datos
Lo hace quien mantiene el sistema, con el último archivo **base_**, todos los **archivos_** y la frase.

## Estados y reglas
- **La frase no se puede recuperar.** Si se pierde, las copias no sirven: guardala escrita en papel, lejos de la computadora.
- No cambies el nombre de los archivos ni los borres: los viejos se borran solos.

## Errores y mensajes
| Mensaje (texto exacto) | Por qué aparece | Qué hacer |
|---|---|---|
| No se está guardando la copia de seguridad | Pasaron 36 horas sin una copia | Volver a ponerlas en marcha |
| Falta cargar la frase en Supabase, o tiene menos de 16 letras. | No está la frase, o es muy corta | Cargarla de nuevo, más larga |
| El código ya se usó o venció. | Cada código sirve una sola vez | Pedir uno nuevo |
