import { expect, test } from '@playwright/test';
import { confirmarYFirmar, elegirEnDesplegable, ingresar, irAlMenu, elegirOpcion, irAAvisos } from './ayudas';

test.describe('Seguimiento GPS, sitios y entregas a técnicos', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('programar una entrega, avisar al llegar al pañol y firmar la recepción', async ({ page }) => {
    await ingresar(page);
    await irAlMenu(page, 'Materiales', 'Pedidos y entregas');
    await expect(page.getByRole('heading', { name: 'Pedidos y entregas', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Entregar algo' }).click();
    await expect(page.getByRole('heading', { name: 'Entregar algo', level: 1 })).toBeVisible();
    await page.getByLabel('Lo retira en un pañol').check();
    await elegirEnDesplegable(page, 'Técnico', 'Tamara Técnica');
    await elegirEnDesplegable(page, 'Dónde retira', 'Taller y pañol Barracas');
    await elegirEnDesplegable(page, /^Artículo 1/, 'GUA-NIT · Guantes de nitrilo');
    await page.getByLabel(/^Cantidad/).fill('1');
    await page.getByLabel(/^Descripción u observaciones/).fill('Los de puño largo');
    await page.getByRole('button', { name: 'Agregar renglón' }).click();
    await page.getByLabel(/^Descripción/).nth(1).fill('Taladro percutor');
    await elegirOpcion(page.getByLabel('Categoría').nth(1), { label: 'Herramienta' });
    await page.getByRole('button', { name: 'Crear entrega' }).click();
    await expect(page.getByText('Listo. Le avisamos al técnico.')).toBeVisible();
    await expect(page.getByText('Taladro percutor')).toBeVisible();
    await expect(page.getByText('Los de puño largo')).toBeVisible();
    const url = page.url();

    // Simulamos que el celular de Tamara llega al pañol: avisa a los dos.
    await irAlMenu(page, 'Personal', 'Seguimiento GPS');
    await elegirOpcion(page.getByRole('region', { name: 'Simular (solo demo)' }).getByLabel('Técnico', { exact: true }), { label: 'Tamara Técnica' });
    await elegirOpcion(page.getByLabel('Lugar'), { label: 'Taller y pañol Barracas' });
    await page.getByRole('button', { name: 'Simular llegada' }).click();
    await expect(page.getByText(/Se avisó de \d+ entregas?\./)).toBeVisible();
    await irAAvisos(page);
    await expect(page.getByRole('link', { name: 'Tamara Técnica está en Taller y pañol Barracas' }).first()).toBeVisible();

    // La técnica ve su aviso.
    await ingresar(page, 'tecnico2@demo.gior');
    await irAAvisos(page, /^Avisos: \d+ sin leer/);
    await expect(page.getByRole('link', { name: 'Tu pedido está listo para retirar' }).first()).toBeVisible();
    await page.getByRole('link', { name: 'Estás en Taller y pañol Barracas: retirá tu entrega' }).first().click();
    await expect(page.getByText('Taladro percutor')).toBeVisible();

    // Al tenerla, la firma ella misma: el pañol no registra nada más (ADR 169).
    await page.goto(url.replace(/\?.*$/, ''));
    await confirmarYFirmar(page);
    await expect(page.getByRole('heading', { name: 'Recepción firmada' })).toBeVisible();
    await expect(page.getByText(/SHA-256: [0-9a-f]{64}/)).toBeVisible();
  });

  test('ver el recorrido de hoy y configurar el horario', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/seguimiento');
    await expect(page.getByRole('region', { name: 'Seguimiento GPS' })).toBeVisible();
    const lista = page.getByRole('region', { name: 'Última posición' });
    await expect(lista.getByText('Tomás Técnico')).toBeVisible();
    await lista.getByRole('listitem').filter({ hasText: 'Tomás Técnico' }).getByRole('link', { name: 'Ver recorrido' }).click();
    await expect(page.getByRole('heading', { name: 'Recorrido de hoy: Tomás Técnico', level: 2 }).last()).toBeVisible();
    // Los tramos van al lado del mapa (ADR 187); la lista queda con el elegido y "Ver todos los técnicos".
    await expect(page.getByRole('region', { name: 'Tramos del recorrido' }).getByText('Palermo Soho').first()).toBeVisible();
    await expect(lista.getByRole('link', { name: 'Ver todos los técnicos' })).toBeVisible();

    await page.getByRole('link', { name: 'Configurar' }).click();
    await page.getByLabel('Sábado').check();
    await page.getByLabel('Hasta').fill('20:00');
    await page.getByLabel(/^Enviar posición cada/).fill('10');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Mínimo 30 s.')).toBeVisible();
    await page.getByLabel(/^Enviar posición cada/).fill('90');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Listo. Se guardó la configuración.')).toBeVisible();
  });

  test('pedir la ubicación en vivo al celular de un técnico (ADR 095)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/seguimiento');
    const enVivo = page.getByRole('region', { name: 'Ubicación en vivo' });
    await enVivo.getByRole('button', { name: 'Pedir ubicación' }).click();
    await expect(enVivo.getByText('Elegí el técnico.')).toBeVisible();
    await elegirOpcion(enVivo.getByLabel('Técnico', { exact: true }), { label: 'Tomás Técnico' });
    await enVivo.getByRole('button', { name: 'Pedir ubicación' }).click();
    await expect(enVivo.getByText('Le pedimos la ubicación. Aparece acá y en el mapa cuando el celular responda.')).toBeVisible();
    // En la demo el celular responde al instante con su última posición.
    const fila = enVivo.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Tomás Técnico' }) });
    await expect(fila.getByRole('link', { name: 'Ver recorrido' })).toBeVisible();
  });

  test('cargar un sitio que es depósito y pañol a la vez', async ({ page }) => {
    await ingresar(page);
    await irAlMenu(page, 'Configuración', 'Sitios');
    await page.getByRole('link', { name: 'Nuevo sitio' }).click();
    await page.getByLabel('Nombre', { exact: true }).fill('Depósito Norte');
    await page.getByLabel('Latitud').fill('-34,5');
    await page.getByLabel('Longitud').fill('-58.5');
    await page.getByRole('button', { name: 'Crear sitio' }).click();
    await expect(page.getByText('Elegí al menos un tipo.')).toBeVisible();
    await page.getByLabel('Depósito').check();
    await page.getByLabel('Pañol').check();
    await page.getByRole('button', { name: 'Crear sitio' }).click();
    await expect(page.getByText('Listo. Se guardó el sitio.')).toBeVisible();
    const fila = page.getByRole('listitem').filter({ hasText: 'Depósito Norte' });
    await expect(fila.getByText('Pañol')).toBeVisible();
    await expect(fila.getByText('Depósito', { exact: true })).toBeVisible();
  });

  test('buscar técnico cerca para asignar una OT y para un ticket', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes/ot-1');
    await page.getByRole('button', { name: 'Buscar técnico cerca' }).click();
    const cerca = page.getByRole('region', { name: 'Técnicos cerca' });
    await expect(cerca.getByRole('columnheader', { name: 'Distancia' })).toBeVisible();
    const filas = cerca.getByRole('row');
    await expect(filas.nth(2)).toBeVisible();
    expect(await filas.count()).toBeGreaterThanOrEqual(3);
    // Cada fila tiene distancia (los dos técnicos mandaron posición hoy).
    await expect(filas.nth(1).getByRole('cell').nth(3)).toHaveText(/\d+(,\d)? k?m/);
    // Elegir desde la lista marca al técnico en la asignación.
    // (La asignación muestra a los elegidos como etiquetas con "Quitar …", ADR 058.)
    const elegir = cerca.getByLabel('Elegir Tamara Técnica');
    const antes = await elegir.isChecked();
    await elegir.setChecked(!antes);
    await expect(page.getByRole('button', { name: 'Quitar Tamara Técnica' })).toHaveCount(antes ? 0 : 1);

    await page.goto('/admin/tickets/tk-1');
    await page.getByRole('button', { name: 'Buscar técnico cerca' }).click();
    await expect(page.getByRole('region', { name: 'Técnicos cerca' }).getByRole('cell', { name: 'Tomás Técnico' })).toBeVisible();
  });

  test('el mapa muestra los puntos de interés y se pueden ocultar por tipo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/seguimiento');
    // Las capas van en un botón "Capas" sobre el mapa (ADR 187), con buscador; Escape lo cierra.
    await page.getByRole('button', { name: 'Capas' }).click();
    const leyenda = page.getByRole('group', { name: 'Mostrar en el mapa' });
    await page.getByRole('searchbox', { name: 'Buscar' }).fill('pañ');
    await expect(leyenda.getByLabel('Locales')).toHaveCount(0);
    await expect(leyenda.getByLabel('Pañoles')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(leyenda).toHaveCount(0);
    await page.getByRole('button', { name: 'Capas' }).click();
    for (const tipo of ['Técnicos', 'Locales', 'Oficinas', 'Talleres', 'Depósitos', 'Pañoles']) {
      await expect(leyenda.getByLabel(tipo)).toBeChecked();
    }
    const mapa = page.getByRole('region', { name: 'Seguimiento GPS' });
    await expect(mapa.locator('.gior-poi', { hasText: /^L$/ }).first()).toBeVisible();
    await expect(mapa.locator('.gior-poi', { hasText: 'TP' })).toBeVisible();
    await leyenda.getByLabel('Locales').uncheck();
    await expect(mapa.locator('.gior-poi', { hasText: /^L$/ })).toHaveCount(0);
    await expect(mapa.locator('.gior-poi', { hasText: 'TP' })).toBeVisible();
    await leyenda.getByLabel('Ver nombres').check();
    await expect(mapa.getByText('Oficina Palermo')).toBeVisible();
  });

  test('el mapa no tapa la barra de arriba ni el menú desplegado', async ({ page }) => {
    await page.setViewportSize({ width: 1300, height: 900 });
    await ingresar(page);
    await page.goto('/admin/seguimiento');
    const mapa = page.getByRole('region', { name: 'Seguimiento GPS' });
    await expect(mapa.locator('.gior-poi').first()).toBeVisible();
    // El mapa queda debajo de la barra (que es fija) y del menú.
    await mapa.evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 20));
    const barra = page.getByRole('banner');
    const seVe = (el: Element) => {
      const r = el.getBoundingClientRect();
      const arriba = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!arriba && el.contains(arriba);
    };
    const personal = barra.getByRole('button', { name: 'Personal' });
    expect(await barra.evaluate(seVe)).toBe(true);
    await personal.click();
    // Vehículos pasó a Activos (ADR 184).
    const opciones = barra.getByRole('link', { name: /^(Técnicos|Cuadrillas en vivo|KPI de técnicos)$/ });
    await expect(opciones).toHaveCount(3);
    for (const o of await opciones.all()) expect(await o.evaluate(seVe)).toBe(true);
    const m = (await mapa.boundingBox())!;
    const ultima = (await opciones.last().boundingBox())!;
    expect(m.y).toBeLessThan(ultima.y); // De verdad estaban uno sobre otro.
  });

  test('filtrar el mapa y ver los locales que piden asistencia o tienen tareas (ADR 089)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/seguimiento');
    const mapa = page.getByRole('region', { name: 'Seguimiento GPS' });
    // Los técnicos van en su propia capa, encima de los locales.
    await expect(mapa.locator('.leaflet-tecnicos-pane path').first()).toBeAttached();
    const zTecnicos = await mapa.locator('.leaflet-tecnicos-pane').evaluate((e) => Number(getComputedStyle(e).zIndex));
    const zLocales = await mapa.locator('.leaflet-marker-pane').evaluate((e) => Number(getComputedStyle(e).zIndex));
    expect(zTecnicos).toBeGreaterThan(zLocales);
    // Avisos en el mapa y en la lista.
    await expect(mapa.locator('.gior-aviso-asistencia').first()).toBeVisible();
    const lista = page.getByRole('region', { name: 'Locales que piden atención' });
    await expect(lista.getByRole('row').nth(1)).toBeVisible();

    // El filtro se aplica solo al elegir (ADR 183).
    await elegirOpcion(page.getByLabel('Qué locales'), { label: 'Solo los que piden asistencia' });
    await expect(page).toHaveURL(/ver=asistencia/);
    await expect(mapa.locator('.gior-pin').first()).toBeVisible();
    const pines = await mapa.locator('.gior-pin').count();
    expect(pines).toBe(await mapa.locator('.gior-aviso-asistencia').count());
    // Sin pedidos de asistencia no se dibujan oficinas ni pañoles.
    await expect(mapa.locator('.gior-poi', { hasText: 'TP' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Quitar filtros' }).click();
    await expect(page).toHaveURL(/\/admin\/seguimiento$/);
    await expect(mapa.locator('.gior-poi', { hasText: 'TP' })).toBeVisible();
  });
});
