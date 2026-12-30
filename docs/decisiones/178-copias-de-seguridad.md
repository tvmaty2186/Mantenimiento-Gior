# ADR 178 – Copias de seguridad cifradas en el Google Drive del dueño

**Fecha:** 2026-12-30 · **Estado:** aceptada

## Contexto
El plan gratis de Supabase no trae copias. Si se pierde el proyecto o alguien borra datos, no hay cómo volver. El dueño eligió guardarlas en su Google Drive.

## Decisión
- La Edge Function `copia-seguridad` lee toda la base en una sola foto y arma un `.sql` que se carga con `psql`. Las fotos y papeles van
  aparte, en paquetes `.tar` con lo nuevo desde la última copia guardada.
- **Google la viene a buscar** (Apps Script, `docs/copias/Copias.gs`), en vez de mandarla Supabase: así no hay que crear un proyecto en Google Cloud ni guardar en Supabase una llave del Drive.
- Se cifra **antes de salir** (AES-256-GCM, clave por PBKDF2) con una frase del dueño, que está solo en Supabase y en su papel. Antes de entregar se vuelve a abrir y se compara.
- El programa se conecta con un código que sirve una vez y crea su propia clave; la base guarda solo las huellas. Quien robe esa clave recibe copias cerradas.
- Cada copia se confirma recién cuando quedó en Drive con el tamaño justo. A las 36 horas sin copia, aviso a quien administra la configuración.
- De la base quedan 30 días y una por mes durante un año; los archivos quedan siempre.

## Consecuencias
- Si se pierde la frase, las copias no se pueden abrir. No hay otra forma de entrar.
- El permiso que pide Google es sobre todo el Drive, porque su servicio para crear carpetas no ofrece uno menor; el programa solo toca su carpeta.
- Se puede perder como mucho un día de trabajo.
- Tope de 45 MB por copia cerrada (hoy, alrededor de 1 MB). Si se llega, no se guarda y avisa: habrá que partir la auditoría por mes.
- Sin COPY de `postgres.js` ni `pg-copy-streams`: en Deno se cuelgan con las tablas vacías.
