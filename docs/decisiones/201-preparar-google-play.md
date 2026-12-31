# ADR 201 – Todo listo para Google Play

**Fecha:** 2026-12-31 · **Estado:** aceptada · **Completa:** ADR 054 (términos), ADR 090 (ubicación con la app cerrada), RNF-PRIV-04.

El dueño quiere subir la app a Google Play y pidió que se prepare todo lo que se pueda.

## Decisión
- **Política de privacidad** en `/privacidad`, abierta sin ingresar. El texto está en `packages/shared/src/privacidad.ts`
  con su fecha: si cambia qué se guarda, por cuánto tiempo o con qué servicio, se cambia ahí en el mismo cambio. No publica
  mails: remite al gerente y al contacto de la ficha de Google Play. En la app se abre desde los tres puntitos.
- **Aviso antes del permiso de ubicación:** al tocar **Permitir ubicación** la app dice qué recopila, para qué y que lo
  hace aunque esté cerrada, con **Acepto** y **Ahora no**. Recién con Acepto aparece el cartel del celular.
- **Ícono propio:** la app tenía el de fábrica de Expo. Ahora es la llave blanca sobre el violeta de la marca.
- **Menos permisos:** se sacan micrófono y mostrarse sobre otras apps, que agregan las librerías y la app no usa.
- **Fichas y respuestas** de los formularios en `docs/google-play/`.
- Se empieza por la **prueba interna** y las actualizaciones chicas van a los canales `preview` y `production`.

## Consecuencias
- El ícono y los permisos llegan con un archivo nuevo; el aviso y el enlace, por EAS a las apps ya instaladas.
- Si Google firma con otra clave, quien tenga la APK tiene que desinstalarla antes de instalar desde Play.
- Crear la app, aceptar los contratos de Google y grabar el video quedan para el dueño.
