import { expect, test } from '@playwright/test';
import { abrirMenuUsuario, ingresar } from './ayudas';

/** Auditoría de diseño, tanda 4 (ADR 183): Inicio con lo de hoy, listas por pestaña, fichas y navegación. */
test.describe('Para hacer hoy y navegación', () => {
  test('Inicio muestra lo pendiente y cada tarjeta lleva a la lista ya filtrada', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin');
    const hoy = page.getByRole('region', { name: 'Para hacer hoy' });
    await expect(hoy).toBeVisible();
    await hoy.locator('[data-prueba="hoy-tickets"]').click();
    await expect(page).toHaveURL(/\/admin\/tickets\?estado=pendientes$/);
    await expect(page.getByRole('link', { name: /^Pendientes/ })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('cell', { name: 'Cerrado', exact: true })).toHaveCount(0);
  });

  test('las OT abren en Pendientes y se puede ver todo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes');
    await expect(page.getByRole('link', { name: /^Pendientes/ })).toHaveAttribute('aria-current', 'page');
    await page.getByRole('link', { name: /^Todas/ }).click();
    await expect(page).toHaveURL(/todas=1|estado=todas/);
  });

  test('Salir está dentro del menú de la cuenta', async ({ page }) => {
    await ingresar(page);
    await expect(page.getByRole('button', { name: 'Salir' })).toHaveCount(0);
    await abrirMenuUsuario(page);
    await page.getByRole('button', { name: 'Salir' }).click();
    await expect(page).toHaveURL(/\/ingresar/);
  });

  test('la ficha de la OT se guarda sola', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes/ot-8');
    await page.getByRole('group', { name: 'Horas comunes' }).getByRole('button', { name: '14:00' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByLabel('Hora (opcional)', { exact: true })).toHaveValue('14:00');
  });

  test('los informes diarios no piden revisión (ADR 190)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin');
    await expect(page.getByRole('region', { name: 'Para hacer hoy' })).not.toContainText('sin revisar');
    await page.goto('/admin/tecnicos/usr-tec/informe');
    await expect(page.getByRole('button', { name: 'Marcar revisado' })).toHaveCount(0);
    await page.goto('/admin/informes');
    await expect(page.getByRole('columnheader', { name: 'Revisado' })).toHaveCount(0);
  });

  test('la campanita abre los últimos avisos y cada uno lleva a su destino', async ({ page }) => {
    await ingresar(page);
    const campana = page.getByRole('banner').getByRole('button', { name: /^Avisos/ });
    await campana.click();
    const menu = page.getByRole('region', { name: 'Últimos avisos' });
    await expect(menu.getByRole('link').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await expect(campana).toBeFocused();
    await campana.click();
    await page.mouse.click(5, 400);
    await expect(menu).toHaveCount(0);
    await campana.click();
    await menu.locator('[data-prueba^="campana-"]').first().click();
    await expect(page).not.toHaveURL(/\/admin$/);
  });

  test('en el portal la campanita ocupa el ancho del celular y lleva a Ver todos', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await ingresar(page, 'encargado@demo.gior');
    await page.getByRole('banner').getByRole('button', { name: /^Avisos/ }).click();
    const menu = page.getByRole('region', { name: 'Últimos avisos' });
    const caja = (await menu.boundingBox())!;
    expect(caja.width).toBeGreaterThan(360);
    await menu.getByRole('link', { name: 'Ver todos' }).click();
    await expect(page).toHaveURL(/\/local\/avisos$/);
  });
});

