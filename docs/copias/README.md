# Copias de seguridad: instalar y recuperar (ADR 178)

La función `copia-seguridad` arma y cifra la copia; `Copias.gs` corre todas las madrugadas en la cuenta de Google del dueño,
la retira y la guarda en su Drive.

## Instalar
1. El dueño carga el secreto `COPIAS_FRASE` en Supabase › Edge Functions › Secrets (16 letras o más) y la anota en papel.
   Si después se cambia, las copias anteriores se siguen abriendo con la frase vieja.
2. Quien mantiene el sistema crea un código que sirve una vez, y le pasa `Copias.gs` con el código puesto. **El código no va al repo.**
   ```sql
   update privado.copias_config set codigo_hash = privado.copia_hash('<código al azar>'), codigo_vence = now() + interval '7 days';
   ```
3. El dueño lo pega en script.google.com, toca **Ejecutar** y acepta los permisos.
4. Comprobar: `select tipo, creada_en, bytes, cantidad, confirmada_en from privado.copias_seguridad order by creada_en desc;`

## Recuperar en un proyecto nuevo
1. Crear el proyecto de Supabase y aplicar las migraciones **hasta la versión que figura en el primer renglón de la copia**.
2. Bajar de Drive el último `base_…` y todos los `archivos_…`, y abrirlos (pide la frase):
   ```bash
   python3 scripts/produccion/abrir_copia.py base_….gior archivos_….gior
   ```
3. Cargar los datos. Se niega si la base ya tiene usuarios o está en otra migración, y es todo o nada:
   ```bash
   psql "<conexión del proyecto nuevo>" -v ON_ERROR_STOP=1 -f base_….sql
   ```
4. Descomprimir los `.tar` **del más viejo al más nuevo** y subir cada carpeta (`archivos`, `fotos-perfil`, `marca`) a su balde
   de Storage con la misma ruta.
5. Volver a publicar las Edge Functions, cargar los secretos de Vault y las llaves de Vercel y de la app (doc 12), y conectar de nuevo las copias.

Entran las personas y sus contraseñas. **No** entran las sesiones abiertas (todos ingresan de nuevo) ni los secretos.
Lo abierto tiene datos de personas: borrarlo al terminar.

## Probarlo
Se probó en local el 30/12: base con 10.414 filas y 250 archivos → copia → base vacía, idéntica tabla por tabla. Repetirlo cada tanto.
