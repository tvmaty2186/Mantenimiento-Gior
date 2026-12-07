# ADR 067 – Mi perfil y credencial digital en la app

**Fecha:** 2026-12-07 · **Estado:** aceptada (pedido del dueño)

## Contexto
El técnico no tenía dónde ver sus datos en la app (rol, especialidades, locales) ni una forma de identificarse en
un local. El dueño pidió **Mi perfil** en el menú ☰ y una foto de perfil para tener una **credencial digital**.

## Decisión
- **Mi perfil** (menú ☰): credencial arriba y abajo los datos (email, teléfono, empresa, rol, en la empresa desde,
  especialidades y locales). Se lee con `public.mi_perfil(empresa)` y se guarda en el celular (ADR 062): sin señal se
  ve lo último, foto incluida, porque la credencial se muestra en la puerta del local, donde puede no haber señal.
- **Credencial**: nombre de la empresa, foto, nombre y apellido, rol, Vigente/Inactivo y un **código QR**.
- **Foto**: solo con la cámara de adelante (no de la galería), recortada cuadrada a 600 × 600 JPEG. Tabla
  `fotos_perfil` solo INSERT (la vigente es la última; las anteriores quedan de historial, con SHA-256 y auditoría),
  bucket privado `fotos-perfil` (`{empresa}/{usuario}/{uuid}.jpg`, solo JPEG hasta 1 MB). La sube solo la propia
  persona; la ve ella y quien ve sus datos de técnico o los usuarios de la empresa.
- **QR**: lleva `https://<panel>/c/<código>`; `membresias.credencial` es un código al azar por persona y empresa.
  La página pública **Verificación de credencial** consulta `public.verificar_credencial` (sin sesión) y muestra
  solo nombre, empresa, rol y si está vigente **en ese momento** (baja de la persona o de la empresa = no vigente).
  No muestra la foto ni datos de contacto: quien verifica compara el nombre con la credencial que ve en el celular.
- Los datos no se editan desde la app: los carga administración en el panel.

## Consecuencias
- (+) Identificación en los locales que se puede comprobar al instante y deja de valer al dar de baja a la persona.
- (+) Sin paquetes nativos nuevos (`qrcode` es JavaScript; se dibuja con `react-native-svg`): llega por actualización.
- (−) La verificación no muestra la foto (para no publicar fotos de personas); pendiente evaluar mostrarla.
- Pendiente: ver la foto en la ficha del técnico del panel.
