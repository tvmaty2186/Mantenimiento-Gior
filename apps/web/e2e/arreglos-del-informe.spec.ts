import { expect, test } from '@playwright/test';
import { abrirMenuUsuario, abrirHistorial, controlarDiseno, elegirEnDesplegable, ingresar } from './ayudas';

/** Lo corregido después de la prueba completa del 24/12 (ADR 158). */
test.describe('Arreglos del informe del 24/12', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 700 });
  });

  test('al guardar con un error la pantalla va hasta el mensaje', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/locales/nuevo');
    await page.getByLabel(/^CUIT/).fill('123');
    const guardar = page.getByRole('button', { name: 'Guardar local' });
    await guardar.scrollIntoViewIfNeeded();
    await guardar.click();
    await expect(page.locator('[data-error-campo], [data-cartel="peligro"]').first()).toBeInViewport();
  });

  test('si errás la contraseña, el usuario queda escrito', async ({ page }) => {
    await page.goto('/ingresar');
    await page.locator('input[name="email"]').fill('admin@demo.gior');
    await page.locator('input[name="contrasena"]').fill('otracosa');
    await page.locator('button[type="submit"]').click();
    await expect(page.getByRole('alert').first()).toBeVisible();
    await expect(page.locator('input[name="email"]')).toHaveValue('admin@demo.gior');
  });

  test('una dirección que no existe lo dice en español y deja volver', async ({ page }) => {
    await ingresar(page);
    for (const ruta of ['/admin/esto-no-existe', '/admin/locales/no-existe']) {
      const r = await page.goto(ruta);
      expect(r?.status()).toBe(404);
      await expect(page.getByRole('heading', { name: 'No encontramos la página' })).toBeVisible();
      expect(await controlarDiseno(page)).toEqual([]);
    }
    await page.getByRole('link', { name: 'Ir al inicio' }).click();
    await expect(page).toHaveURL(/\/admin$/);
  });

  test('la lista de OT entra con lo importante y el resto se suma', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes');
    const columna = (name: RegExp) => page.getByRole('columnheader', { name });
    await expect(columna(/^Vence/)).toBeVisible();
    await expect(columna(/^Especialidad/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Ver más columnas' }).click();
    await expect(columna(/^Especialidad/)).toHaveCount(1);
    await page.getByRole('button', { name: 'Ver menos columnas' }).click();
    await expect(columna(/^Especialidad/)).toHaveCount(0);
  });

  test('en una pantalla de notebook las listas entran enteras', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await ingresar(page);
    for (const [ruta, lista] of [
      ['/admin/ordenes', 'Órdenes de trabajo'],
      ['/admin/tablero/locales', 'Tablero por local'],
      ['/admin/herramientas', 'Herramientas'],
    ] as const) {
      await page.goto(ruta);
      const tabla = page.getByRole('region', { name: lista, exact: true });
      await expect(tabla).toBeVisible();
      expect(await tabla.evaluate((e) => e.scrollWidth - e.clientWidth), `${ruta}: la lista no entra`).toBeLessThanOrEqual(1);
    }
  });

  test('en el celular la barra de arriba ocupa un renglón', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    // Con una sola empresa, como en el uso real (con varias se suma el selector de empresa).
    await ingresar(page, 'coordinador@demo.gior');
    const alto = await page.getByRole('banner').evaluate((e) => e.getBoundingClientRect().height);
    expect(alto).toBeLessThan(72);
    // Mi legajo y Salir van dentro del menú de la cuenta (ADR 183).
    await abrirMenuUsuario(page);
    await expect(page.getByRole('link', { name: 'Mi legajo' }).first()).toBeVisible();
  });

  test('Avisos separa lo que hay que hacer de lo que es para saber', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/avisos');
    const solapas = page.getByRole('navigation', { name: 'Avisos' });
    await expect(solapas.getByRole('link', { name: /^Para hacer/ })).toHaveAttribute('aria-current', 'page');
    await solapas.getByRole('link', { name: /^Para enterarte/ }).click();
    await expect(page).toHaveURL(/ver=saber/);
    await expect(solapas.getByRole('link', { name: /^Para enterarte/ })).toHaveAttribute('aria-current', 'page');
    expect(await controlarDiseno(page)).toEqual([]);
  });

  test('la ficha del equipo muestra sus OT y sus tickets', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/equipos/eq-emp-demo-1-1');
    const historial = await abrirHistorial(page, 'Historial del equipo');
    await expect(historial.getByRole('link', { name: /^OT-/ }).first()).toBeVisible();
    await expect(historial.getByRole('link', { name: /^TK-/ }).first()).toBeVisible();
  });

  test('un turno se repite de lunes a viernes y la semana marca hoy', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/turnos/semana');
    await expect(page.getByRole('columnheader', { name: /· Hoy\b/ })).toHaveCount(1);
    // Un viernes lejos de lo que usan las otras pruebas: repetido hasta el lunes, quedan 2 turnos y no 4.
    const hoy = new Date();
    const viernes = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate() + 70));
    viernes.setUTCDate(viernes.getUTCDate() + ((5 - viernes.getUTCDay() + 7) % 7));
    const latino = (d: Date) => d.toISOString().slice(0, 10).split('-').reverse().join('/');
    const lunes = new Date(viernes.getTime() + 3 * 86_400_000);
    await page.goto('/admin/turnos/nuevo');
    await elegirEnDesplegable(page, 'Persona', 'Tamara Técnica');
    await page.getByLabel('Desde', { exact: true }).fill(`${latino(viernes)} 08:00`);
    await page.getByLabel('Hasta', { exact: true }).fill(`${latino(viernes)} 16:00`);
    await page.getByLabel(/Repetir todos los días hasta/).fill(latino(lunes));
    await page.getByLabel('Saltear sábados y domingos').check();
    await page.getByRole('button', { name: 'Cargar turno' }).click();
    await expect(page.getByText('Se cargaron los turnos.')).toBeVisible();
    const fila = page.getByRole('table', { name: 'Turnos y guardias' }).getByRole('row', { name: /Tamara Técnica/ });
    await expect(fila.getByRole('link')).toHaveCount(1);
    await page.getByRole('link', { name: 'Semana siguiente' }).click();
    await expect(fila.getByRole('link')).toHaveCount(1);
  });
});
