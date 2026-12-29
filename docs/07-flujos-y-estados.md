# 07 – Flujos y estados

Cada cambio de estado queda en un historial inmutable con usuario, fecha/hora del servidor, motivo y, cuando aplica,
sello de ubicación. Las transiciones no listadas no están permitidas (se validan en la base de datos).

## 1. Orden de trabajo (OT)

```
 nueva ──▶ asignada ──▶ en_curso ──▶ finalizada ──▶ validada
   │          │  ▲         │  ▲          │
   │          │  │         ▼  │          └──▶ devuelta ──▶ en_curso
   │          │  └──── pausada (motivo)
   ▼          ▼
 cancelada  cancelada
```

| Transición | Quién | Condiciones |
|-----------|-------|-------------|
| nueva → asignada | `ordenes.asignar` o el sistema (despacho automático) | Al menos un técnico, o un proveedor (`proveedores.asignar`, ADR 164). Recién ahí avisa al técnico (urgente si es inmediata). Ver §1.1. |
| asignada → en_curso | Técnico asignado | Ubicación activa; check-in en el local (o confirmar ubicación si el local no tiene). Sello `inicio_ot`. |
| en_curso → pausada | Técnico | Motivo obligatorio (falta repuesto, local cerrado, requiere otro técnico…). |
| pausada → en_curso | Técnico | Nuevo sello de ubicación. |
| en_curso → finalizada | Técnico | Formularios obligatorios enviados; conformidad del encargado firmada (si el tipo de OT lo exige); sello `fin_ot`. |
| finalizada → validada | `ordenes.validar` | Revisión de coordinación. Cierra el ticket asociado. |
| finalizada → devuelta | `ordenes.validar` | Comentario obligatorio; notifica al técnico. |
| asignada/pausada/devuelta → finalizada | `proveedores.asignar` | Solo si la hace un proveedor: comentario obligatorio, sin exigir formularios (ADR 164). |
| nueva/asignada → cancelada | `ordenes.crear` | Motivo obligatorio. |

### 1.1 Despacho (ADR 029)
- Toda OT y ticket entra al sistema de gestión con **atención** `programada` o `inmediata`.
- **Manual:** la OT queda `nueva` y la asigna una persona. Si es inmediata, avisa "Urgente para asignar"; si no, le avisa al Supervisor regional del local para que la asigne (ADR 165).
- **Automático:** el sistema elige por especialidad, cobertura del local, disponibilidad (turnos, vacaciones),
  guardia, carga y cercanía. Sin nadie apto, avisa "Sin técnico disponible".
- Inmediata sin empezar pasado el tiempo configurado: avisa una vez a quien gestiona.
- En automático, un ticket con especialidad pasa solo a OT (si está activado) y se despacha igual.

## 2. Ticket de local

```
 abierto ──▶ en_revision ──▶ convertido_en_ot ──▶ resuelto ──▶ cerrado
                 │                                   │
                 ├──▶ rechazado (motivo)             └──▶ reabierto ──▶ en_revision
                 └──▶ unido_a (otro ticket)
```

- `convertido_en_ot` crea una OT correctiva vinculada; el ticket sigue el estado de la OT.
- `resuelto` cuando la OT se valida; el encargado puede **reabrir** dentro del plazo configurado.
- Cada cambio notifica al encargado; el hilo de mensajes está disponible en todos los estados.

## 3. Solicitud de técnico

```
 creada ──▶ pendiente_aprobacion ──▶ aprobada ──▶ verificacion_stock
                    │                                 │
                    ▼                     ┌───────────┴────────────┐
                rechazada           con stock                 sin stock / parcial
                                        ▼                          ▼
                              derivada_deposito            derivada_compras
                                        │                  (recibida → en_gestion → resuelta | rechazada)
                                        ▼                          │ ingreso a stock
                                   preparada ◀─────────────────────┘
                                        ▼
                                entregada (firma) ──▶ cerrada
```

- Si el tipo no requiere aprobación, pasa directo de `creada` a `verificacion_stock`.
- La verificación de stock es automática; con stock parcial se divide: lo disponible a depósito, el resto a Compras.
- El área destino se decide por `reglas_derivacion` (tipo de solicitud + categoría de artículo).
- Servicios externos no tienen stock: se derivan al área configurada para ese tipo.
- Compras **no** genera órdenes de compra ni costos: solo actualiza estado y comenta.

## 4. Entrega con firma

1. Pañol/Suministro abre "Nueva entrega" (desde una solicitud o directa) y elige técnico e ítems
   (escaneando QR de herramientas o artículos).
2. Indica el destino: local, equipo, OT o uso personal.
3. El técnico, en su propia app (o en el dispositivo del pañol con su sesión), revisa el detalle y **firma**.
4. El servidor, en una sola transacción: guarda la entrega e ítems, registra hora del servidor, sello de ubicación,
   movimientos de stock (egreso o transferencia a su depósito móvil), asignación de herramientas/EPP, actualiza la
   solicitud, calcula el hash y encola la generación del PDF.
5. Ambos reciben el comprobante.

**Préstamo de herramienta (sale del pañol y vuelve):**

```
 disponible ──▶ prestada ──(vence el plazo)──▶ prestamo_vencido
     ▲             │                                  │
     │             └──────────── devolución ◀─────────┘
     │                               │
     └── ok ◀── pañolero revisa ─────┴──▶ dañada → en_reparacion
                                     └──▶ no devuelta → extraviada
```

1. El técnico pide la herramienta (solicitud tipo Herramienta, modalidad préstamo) o el pañolero la presta directamente.
2. El pañolero escanea el QR, indica la **fecha/hora prevista de devolución** (se propone el plazo por defecto de la herramienta) y para qué OT/local se usa.
3. El técnico firma el retiro → la herramienta pasa a `prestada`.
4. Recordatorio al técnico antes del vencimiento; si vence, alerta al técnico y al pañol.
5. Devolución: el técnico firma la entrega al pañol y el pañolero confirma recepción y estado.

**Asignación permanente:** igual, pero sin fecha prevista de devolución; la herramienta queda a cargo del técnico
hasta que se le retire (por cambio, rotura o baja del técnico).

**Devolución de herramienta:** mismo flujo con tipo `devolucion`; se registra el estado de la herramienta
(ok / dañada → `en_reparacion` / faltante → `extraviada`).

**Corrección:** no se edita una entrega; se registra una nueva vinculada (`corrige_entrega_id`) con el motivo.

## 5. Visita al local (check-in / check-out)

1. El técnico toca "Llegué al local". La app verifica que la ubicación esté activa y con permiso; si no, bloquea y muestra cómo activarla.
2. Toma la posición (alta precisión, espera hasta lograr precisión aceptable o un tiempo máximo).
3. Si el local **no tiene ubicación**: pregunta "¿Estás en el local?" → si confirma, la posición se guarda como
   ubicación **provisoria** del local y queda pendiente de validación en el panel.
4. El servidor calcula distancia y `dentro_radio`. Si está fuera de radio, la app avisa al técnico y permite continuar
   pero el registro queda marcado con alerta.
5. Durante la visita, cada acción importante agrega un sello de ubicación.
6. "Me voy del local" → check-out, con el mismo control; se calcula la duración.
7. Si el técnico se olvida del check-out, el sistema lo cierra automáticamente al iniciar otra visita o a una hora límite, marcado como "cierre automático".

## 6. Consulta de ubicación a demanda

1. Coordinador con `tecnicos.consultar_ubicacion` toca "Consultar ubicación" en la ficha del técnico.
2. Se verifica horario laboral (si está configurado) y se crea la consulta en estado `pendiente` (queda auditada).
3. Se envía push de datos silencioso a los dispositivos activos del técnico.
4. La app, en segundo plano, toma la posición y la envía con el id de la consulta.
5. El panel muestra el resultado en tiempo real: mapa, hora, precisión, local más cercano y distancia.
6. Si no hay respuesta en 60 s → `sin_respuesta`, se muestra la última ubicación conocida con su antigüedad.

## 7. Plan preventivo → OT

1. Tarea diaria recorre los planes activos.
2. Para cada equipo del plan calcula la próxima fecha según la recurrencia.
3. Si la fecha cae dentro de la anticipación configurada y no existe ya una OT para esa fecha, crea la OT
   (`origen = plan`) en estado `nueva` o `asignada` si el plan tiene técnico definido.
4. La próxima fecha se calcula desde la fecha programada o la de realización, según el plan.

## 8. No conformidad en formulario → OT correctiva

Si una medición está fuera de rango o un campo marcado como crítico responde "no", la respuesta queda
`no_conforme` y, según la configuración del formulario, se sugiere o crea automáticamente una OT correctiva.

## 9. Avisos (ADR 030)
| Quién | Qué le avisamos |
|-------|-----------------|
| Técnico | Le asignan una OT (urgente si es inmediata), se la devuelven o la cancelan; una OT suya venció sin terminar; entregas para retirar o canceladas; ropa o EPP para reponer (ADR 074). |
| Encargado | Urgencia u OT nueva en su local, qué técnico va, cuándo empieza / se pausa / termina; estado y respuestas de su ticket; documentos de su local por vencer. |
| Gestión | Ticket nuevo, urgencia para asignar, sin técnico, urgencia sin empezar, OT terminada para validar, OT vencida sin terminar (ADR 074). |
| Pañol / administración | Entrega recibida, artículo bajo el mínimo, documentos por vencer, ropa o EPP para reponer (ADR 074). |

Cada persona elige en **Avisos → Mis avisos**. Nunca se avisa a quien hizo la acción.

