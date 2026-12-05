# ADR 018 – Estilo visual del panel inspirado en Odoo

**Estado:** Aceptada · **Fecha:** 2026-12-05

## Contexto
El dueño del producto pidió que el panel se vea "con el estilo de Odoo", un sistema de gestión que los
usuarios ya conocen. El sistema de diseño propio (ADR 010) y las reglas del doc 11 siguen valiendo: solo
cambia la apariencia, no los componentes ni los controles automáticos.

## Decisión
- **Paleta:** marca ciruela `#714b67` (botón principal, barra superior), acento verde azulado `#017e84`
  (foco, avatar, marca de menú actual), lienzo gris claro `#f3f4f6` y contenido en **hojas** blancas
  (clase `.hoja`: borde, radio 6 px y sombra suave). Modo oscuro con los mismos contrastes AA.
- **Barra superior** de color marca con: acceso a Inicio, **menús desplegables por grupo** (Operación,
  Personal, Activos, Configuración), empresa, avatar con iniciales y Salir. Reemplaza al menú lateral.
  En pantallas de menos de 1024 px el botón "Menú" abre la misma lista agrupada debajo de la barra.
  Los desplegables se cierran con Escape, clic afuera o al cambiar de página.
- **Inicio = grilla de aplicaciones** (íconos grandes de color con su nombre), como la pantalla de inicio
  de Odoo. Solo aparecen las que el usuario puede usar según sus permisos.
- **Barra de estados** (`BarraEstados` en `@gior/ui`): los pasos del flujo en flechas, con el actual
  resaltado y tilde en los ya hechos. Se usa en la ficha de OT y de ticket. En celular muestra
  "Paso n de m" con el estado actual. Los estados fuera del flujo normal (pausada, devuelta, cancelada,
  rechazado, unido) se ven solo con su insignia.
- **Botones:** radio 4 px; el secundario es gris con texto oscuro (como Odoo). Variante nueva `barra`
  para botones sobre la barra de color.
- Se mantiene la fuente Atkinson Hyperlegible (pensada para lectura fácil, incluida la dislexia).
- No se usa el logo, los íconos ni el nombre de Odoo: es una inspiración visual, no una copia.

## Consecuencias
- Todas las pantallas cambian de aspecto sin tocar su lógica.
- Las pruebas de punta a punta entran a las pantallas abriendo el menú del grupo (`irAlMenu` en `e2e/ayudas.ts`).
- Los controles de diseño (doc 11 §13) y de accesibilidad AA siguen corriendo en todos los anchos.
