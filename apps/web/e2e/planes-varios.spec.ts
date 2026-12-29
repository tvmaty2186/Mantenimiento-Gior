import { expect, test } from '@playwright/test';
import { ingresar, elegirOpcion } from './ayudas';

/** Plan en varios locales (ADR 052). */
test.describe('Plan en varios locales', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el mismo plan en dos locales de una vez, y por tipo de equipo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/planes');
    await page.getByRole('link', { name: 'Plan en varios locales' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Plan en varios locales' })).toBeVisible();

    // Sin locales no deja crear.
    await page.getByLabel('Título').fill('Limpieza de filtros');
    await page.getByRole('button', { name: 'Crear planes' }).click();
    await expect(page.getByText('Elegí al menos un local.')).toBeVisible();

    // Todos los locales tilda todos; después elegimos solo dos.
    await page.getByRole('checkbox', { name: 'Todos los locales' }).check();
    await expect(page.getByRole('checkbox', { name: 'Belgrano', exact: true })).toBeChecked();
    await page.getByRole('checkbox', { name: 'Todos los locales' }).uncheck();
    await page.getByRole('checkbox', { name: 'Palermo Soho', exact: true }).check();
    // Con buscador (ADR 158): lo elegido sigue elegido aunque no se vea.
    await page.getByRole('searchbox', { name: 'Buscar local' }).fill('belgr');
    await expect(page.getByRole('checkbox', { name: 'Palermo Soho', exact: true })).toBeHidden();
    await page.getByRole('checkbox', { name: 'Belgrano', exact: true }).check();
    await page.getByRole('searchbox', { name: 'Buscar local' }).fill('');
    await expect(page.getByRole('checkbox', { name: 'Palermo Soho', exact: true })).toBeChecked();
    await expect(page.getByText('Planes que se van a crear: 2')).toBeVisible();

    // Por tipo: un plan por cada termotanque de esos locales (hay uno, en Belgrano) y se sugiere su formulario.
    await elegirOpcion(page.getByLabel(/^Tipo de equipo/), { label: 'Termotanque' });
    await expect(page.getByText('Se va a crear 1 plan.')).toBeVisible();
    await page.getByRole('button', { name: /^Formulario/ }).click();
    await expect(page.getByRole('listbox').getByRole('group', { name: 'Sugeridos' }).getByRole('option')).toHaveText(['Revisión de termotanque']);
    await page.keyboard.press('Escape');

    // Sin tipo: uno por local.
    await elegirOpcion(page.getByLabel(/^Tipo de equipo/), { label: 'Sin equipo (uno por local)' });
    await elegirOpcion(page.getByLabel('Frecuencia'), { label: 'Meses' });
    await page.getByLabel('Cada', { exact: true }).fill('3');
    // Lejos en el tiempo: así no genera OTs ahora (no cambia lo que ven las otras pruebas).
    const enUnAnio = new Date(Date.now() + 400 * 86_400_000).toISOString().slice(0, 10).split('-').reverse().join('/');
    await page.getByLabel('Primera fecha').fill(enUnAnio);
    await page.getByRole('button', { name: 'Crear planes' }).click();
    await expect(page).toHaveURL(/\/admin\/planes\?creados=2/);
    await expect(page.getByText('Planes creados: 2')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Limpieza de filtros' })).toHaveCount(2);
  });

  test('sin permiso no se entra', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    const r = await page.goto('/admin/planes/varios');
    expect(r?.status()).toBe(404);
  });
});
