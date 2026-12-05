import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

test.describe('Agenda de órdenes', () => {
  test('el coordinador ve las OT de la semana por técnico, con su turno', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page, 'coordinador@demo.gior');
    await page.getByRole('navigation', { name: 'Menú principal' }).getByRole('link', { name: 'Agenda' }).click();
    await expect(page.getByRole('heading', { name: 'Agenda de órdenes' })).toBeVisible();
    const grilla = page.getByRole('table', { name: 'Agenda de órdenes' });
    const tomas = grilla.getByRole('row', { name: /Tomás Técnico/ });
    await expect(tomas).toContainText('Freidora no calienta');
    await expect(tomas).toContainText('Trabajo 08:00–16:00');
    await expect(grilla.getByRole('row', { name: /Sin asignar/ })).toContainText('Revisar pérdida del lavavajillas');
    await tomas.getByRole('link', { name: /Freidora no calienta/ }).click();
    await expect(page).toHaveURL(/\/admin\/ordenes\/ot-1$/);

    await page.goto('/admin/agenda');
    await page.getByRole('link', { name: 'Semana siguiente' }).click();
    await expect(page.getByText('No hay órdenes programadas esta semana.')).toBeVisible();
  });

  test('el técnico ve solo su agenda', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/agenda');
    await expect(page.getByRole('heading', { name: 'Mi agenda' })).toBeVisible();
    await expect(page.getByText('Freidora no calienta')).toBeVisible();
    await expect(page.getByText('Revisar pérdida del lavavajillas')).toHaveCount(0);
  });
});
