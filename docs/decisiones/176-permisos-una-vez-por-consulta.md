# ADR 176 – Los permisos se calculan una vez por consulta

**Fecha:** 2026-12-30 · **Estado:** aceptada

## Contexto
La auditoría técnica del 30/12 midió en una copia local que las reglas de lectura llamaban a `privado.tiene_permiso` por cada fila. Con
20.000 OT, contarlas llevaba 8 s (el tope de la base) y con 670 locales el Coordinador regional esperaba 5,6 s la lista de locales.
`mis_permisos`, que se pide en cada pantalla, repetía la misma búsqueda por cada permiso del catálogo.

## Decisión
- Las reglas de **lectura** preguntan por conjuntos que se calculan una vez: `empresa_id in (select privado.empresas_con('ordenes.ver'))`,
  `local_id in (select privado.locales_con(...))`, `id in (select privado.ots_con(...))`. `privado.mis_empresas()` reemplaza a `es_miembro`.
- Lo que cuelga de una OT o de un pedido pregunta si esa OT o ese pedido se ve, y así usa la misma regla.
- En tablas chicas con alcance por local o propio queda `tiene_permiso`, pero antes se pregunta si el permiso vale para toda la empresa.
- `mis_permisos` es una sola consulta. Las reglas de escritura y las funciones no cambian.
- **Nadie ve ni más ni menos que antes**: la prueba 107 compara cada regla con `tiene_permiso`, fila por fila, con 8 personas y 2 empresas.

## Consecuencias
| Copia local | Antes | Ahora |
|---|---|---|
| Permisos de cada pantalla | 16 ms | 1 ms |
| Contar OT abiertas entre 20.000 (Gerente) | 9.860 ms | 4 ms |
| Primeras 1.000 OT de 20.000 (Coordinador regional) | 2.119 ms | 44 ms |
| Locales, empresa de 670 locales (Coordinador regional) | 5.619 ms | 157 ms |

- Una regla de lectura nueva se escribe con estas funciones; la prueba 107 rechaza `tiene_permiso('x', empresa_id)` y `es_miembro(empresa_id)`.
- Sigue pendiente que las pantallas pidan solo lo que muestran, en vez de traer todas las OT y los tickets.
