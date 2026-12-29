import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** ADR 084: botón Volver en todas las pantallas (menos el inicio). */
test.describe('Botón Volver', () => {
  test('vuelve a la pantalla anterior y no aparece en el inicio', async ({ page }) => {
    await ingresar(page);
    await expect(page.getByRole('link', { name: 'Volver', exact: true })).toHaveCount(0);
    await page.goto('/admin/solicitudes?ver=firmar');
    await page.goto('/admin/entregas/ent-4');
    await page.getByRole('link', { name: 'Volver', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/solicitudes\?ver=firmar$/);
  });

  test('si se entra directo (desde un aviso), va a la lista de la sección', async ({ page, context }) => {
    await ingresar(page);
    const otra = await context.newPage();
    await otra.goto('/admin/ordenes/ot-3/informe');
    await otra.getByRole('link', { name: 'Volver', exact: true }).click();
    await expect(otra).toHaveURL(/\/admin\/ordenes$/);
  });

  test('el encargado también lo tiene en su portal', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/nuevo');
    await page.getByRole('link', { name: 'Volver', exact: true }).click();
    await expect(page).toHaveURL(/\/local$/);
  });
});
