# 12 – Puesta en marcha (Supabase + Vercel)

Pasos para pasar del modo demo al sistema real. Las claves **nunca** se pegan en un chat ni se guardan en el
repositorio: viven en los secretos de GitHub y en las variables de Vercel (ADR 028).

## Cuentas
| Servicio | Para qué | Plan |
|----------|----------|------|
| GitHub | Código y publicación de la base | Gratis |
| Supabase | Base de datos, usuarios y archivos | Free para empezar |
| Vercel | Panel web | Hobby para probar; Pro para uso comercial |
| Expo | App de técnicos (compilar y push) | Gratis |
| Google Play Console | Publicar la app en Android | Pago único (cuenta personal existente) |

## 1. Proyecto en Supabase
1. Organización **Gior** (plan Free) → **New project** `mantenimiento-gior`, región **South America (São Paulo)**.
2. Contraseña de la base: **Generate** y guardarla en un gestor de contraseñas.
3. Anotar el **Project ID** (Project Settings → General).

## 2. Secretos en GitHub
En el repositorio: **Settings → Secrets and variables → Actions → New repository secret**:

| Nombre | De dónde sale |
|--------|---------------|
| `SUPABASE_ACCESS_TOKEN` | supabase.com/dashboard/account/tokens → Generate new token |
| `SUPABASE_PROJECT_REF` | Project ID del paso 1 |
| `SUPABASE_DB_PASSWORD` | La contraseña de la base del paso 1 |

## 3. Publicar la base
**Actions → Publicar base de datos → Run workflow**. Aplica todas las migraciones de `supabase/migrations`
(con RLS, permisos y auditoría). Se vuelve a correr cada vez que se agregan migraciones; solo aplica las nuevas.
Requisito: el código tiene que estar en la rama `main` (el flujo manual de GitHub se lanza desde la rama principal).
Antes de la primera publicación se activa **pg_cron** (Database → Extensions) para que se programe la generación diaria
de OTs preventivas.

**Estado (2026-12-05):** proyecto `mantenimiento gior` (us-east-1, Postgres 17) con las 17 migraciones aplicadas por la
API de administración de Supabase, registradas en `supabase_migrations.schema_migrations` (así `supabase db push` solo
aplica las nuevas). pg_cron activo, RLS en las 70 tablas de `public`.
Auth: Site URL `https://mantenimiento-gior.vercel.app`, **registro abierto desactivado** (las cuentas se crean desde
Supabase o por invitación), contraseñas de 8 caracteres o más.

**Panel:** proyecto Vercel `mantenimiento-gior` (Root Directory `apps/web`, variables de Supabase cargadas), publicado en
**https://mantenimiento-gior.vercel.app**. Todavía no está unido al repositorio (la app de Vercel en GitHub no tiene acceso a
este repositorio): se publica con `vercel deploy --prod` desde una copia limpia (`git archive`). Para que publique solo
en cada cambio: GitHub → Settings → Applications → Vercel → Configure → sumar `Mantenimiento-Gior`, y en Vercel →
Settings → Git conectar el repositorio.

## 4. Primer usuario (superadministrador)
1. Supabase → **Authentication → Users → Add user** (email y contraseña, marcar "Auto confirm").
2. Supabase → **SQL Editor**, una sola vez:
   ```sql
   update public.usuarios set es_superadmin = true
   where id = (select id from auth.users where email = 'TU-EMAIL');
   ```
3. Con ese usuario se crean las empresas desde el panel; el resto de las personas entra por invitación.

## 5. Panel en Vercel
1. **Add New → Project** → importar el repositorio. **Root Directory:** `apps/web` (Next.js se detecta solo).
2. **Environment Variables** (Supabase → Project Settings → API):
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = clave `anon` / publishable (es pública; la protege RLS)
   - **Nunca** cargar la clave `service_role` ni `GIOR_MODO_DEMO`.
3. **Deploy**. Después, en Supabase → **Authentication → URL Configuration**, poner la dirección de Vercel
   como **Site URL** (para los correos de invitación y de cambio de contraseña).

## 6. Después
- Correo propio para invitaciones (Supabase → Authentication → SMTP), por ejemplo Resend: el correo incluido manda pocos por hora.
- Copias de seguridad: cada madrugada al Google Drive del dueño (ADR 178, [cómo se instalan y se recuperan](copias/README.md)).
- App de técnicos: se arma con Expo en `apps/mobile` y se reparte por **prueba interna** de Google Play (hasta 100 personas): pasos y respuestas en [google-play](google-play/README.md).
