import { expect, test } from '@playwright/test';
import { elegirEnDesplegable, ingresar, irAlMenu } from './ayudas';

/** Todo el personal por rol y el personal de cada local (ADR 088). */
test.describe('Personal', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('Personal muestra a todos y filtra por rol', async ({ page }) => {
    await ingresar(page);
    await irAlMenu(page, 'Personal', 'Todo el personal');
    await expect(page.getByRole('heading', { name: 'Personal', level: 1 })).toBeVisible();
    const roles = page.getByRole('navigation', { name: 'Rol' });
    await expect(roles.getByRole('link', { name: /^Todos/ })).toHaveAttribute('aria-current', 'page');
    await roles.getByRole('link', { name: /^Supervisor regional/ }).click();
    await expect(page.getByRole('row', { name: /Sergio Supervisor/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Tamara Técnica/ })).toHaveCount(0);
  });

  test('en la ficha del local se ve y se cambia quién lo tiene a cargo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/locales/loc-palermo');
    const seccion = page.getByRole('region', { name: 'Personal del local' });
    await expect(seccion.getByText('Elena Encargada')).toBeVisible();
    await expect(seccion.getByText('Sergio Supervisor')).toBeVisible();
    await expect(seccion.getByRole('listitem').filter({ hasText: 'Sergio Supervisor' })).toContainText('Supervisor regional');

    await elegirEnDesplegable(seccion, 'Persona', 'Carlos Coordinador · Coordinador');
    await seccion.getByRole('button', { name: 'Asignar al local' }).click();
    await expect(seccion.getByText('Listo. Ya tiene este local a cargo.')).toBeVisible();
    await expect(seccion.getByRole('link', { name: 'Carlos Coordinador' })).toBeVisible();

    await seccion.getByRole('button', { name: 'Quitar: Carlos Coordinador' }).click();
    await expect(seccion.getByRole('link', { name: 'Carlos Coordinador' })).toHaveCount(0);
  });

  test('el supervisor regional entra al panel (hace recorridas, ADR 114) y reporta en sus dos locales', async ({ page }) => {
    await ingresar(page, 'supervisor@demo.gior');
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('navigation', { name: 'Aplicaciones' }).getByRole('link', { name: 'Nueva recorrida' })).toBeVisible();
    await page.goto('/local/nuevo');
    // Una sola pantalla (ADR 131): el local se elige en la lista ¿En qué local?.
    const locales = page.getByLabel('¿En qué local?');
    await expect(locales.locator('option', { hasText: 'Palermo' })).toHaveCount(1);
    await expect(locales.locator('option', { hasText: 'Belgrano' })).toHaveCount(1);
    await expect(locales.locator('option', { hasText: 'Caballito' })).toHaveCount(0);
  });
});
