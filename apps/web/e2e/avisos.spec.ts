import { expect, test, type Page } from '@playwright/test';
import { completarNuevaOt, ingresar, elegirEnDesplegable } from './ayudas';

/** Cada persona elige sus avisos (ADR 030). */
async function crearOt(page: Page, titulo: string) {
  await ingresar(page);
  await page.goto('/admin/ordenes/nueva');
  await elegirEnDesplegable(page, 'Local', 'Palermo Soho');
  await page.getByLabel('Título', { exact: true }).fill(titulo);
  await completarNuevaOt(page);
  await page.getByRole('button', { name: 'Crear OT' }).click();
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(titulo) })).toBeVisible();
}

async function elegir(page: Page, aviso: string, activo: boolean) {
  await page.goto('/admin/avisos/configurar');
  const casilla = page.getByLabel(aviso);
  if (activo) await casilla.check();
  else await casilla.uncheck();
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Guardamos tus avisos.')).toBeVisible();
}

test.describe('Mis avisos', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('a cada uno le muestra sus avisos y respeta lo que elige', async ({ page }) => {
    // Encargado: sus tickets y su local; no los de técnico.
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/avisos');
    await page.getByRole('link', { name: 'Mis avisos' }).click();
    await expect(page.getByRole('heading', { name: 'Mis avisos', level: 1 })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Mi local y sus técnicos' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Mis tickets' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Mis tareas' })).toHaveCount(0);
    await expect(page.getByLabel('OT nueva en mi local')).toBeChecked();

    // Le llega la OT nueva de su local.
    await crearOt(page, 'Aviso al encargado');
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/avisos');
    await expect(page.getByRole('link', { name: /^OT nueva en Palermo Soho: OT-\d{6}$/ }).first()).toBeVisible();
    // Al crearla con técnico también llega "va a Palermo": se mira el aviso de la OT nueva.
    await expect(page.getByRole('listitem').filter({ hasText: 'OT nueva en Palermo Soho' }).getByText('Aviso al encargado').first()).toBeVisible();

    // La apaga: ya no le llega.
    await elegir(page, 'OT nueva en mi local', false);
    await crearOt(page, 'Sin aviso al encargado');
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/avisos');
    await expect(page.getByRole('listitem').filter({ hasText: 'OT nueva en Palermo Soho' }).filter({ hasText: 'Sin aviso al encargado' })).toHaveCount(0);
    await elegir(page, 'OT nueva en mi local', true);

    // Gerencia: ve toda la empresa, "mi local" viene apagado y lo puede prender.
    await ingresar(page);
    await page.goto('/admin/avisos/configurar');
    await expect(page.getByLabel('Urgencia en mi local')).not.toBeChecked();
    await expect(page.getByLabel('Hay una urgencia para asignar')).toBeChecked();

    // Técnico: sus tareas y sus entregas.
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/avisos/configurar');
    await expect(page.getByRole('group', { name: 'Mis tareas' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Herramientas y entregas' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Pañol y stock' })).toHaveCount(0);
    // La OT asignada no se puede apagar (ADR 130).
    await expect(page.getByLabel('Me asignan una OT')).toBeChecked();
    await expect(page.getByLabel('Me asignan una OT')).toBeDisabled();
    await expect(page.getByLabel('Me asignan una urgencia')).toBeDisabled();
    await expect(page.getByText('Siempre activo: no se puede apagar.').first()).toBeVisible();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Guardamos tus avisos.')).toBeVisible();
    await expect(page.getByLabel('Me asignan una OT')).toBeChecked();
  });
});
