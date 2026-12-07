import { expect, test } from '@playwright/test';

/** QR de la credencial digital de la app (ADR 067): página pública de verificación. */
test('la credencial vigente muestra nombre, empresa y rol sin ingresar', async ({ page }) => {
  await page.goto('/c/4d1242fa-c794-4ab6-847e-e3af556de6cd');
  const c = page.locator('[data-prueba="credencial"]');
  await expect(c.getByText('Tomás Técnico')).toBeVisible();
  await expect(c.getByText('Técnico', { exact: true })).toBeVisible();
  await expect(c.getByText('Credencial vigente: trabaja en la empresa.')).toBeVisible();
});

test('un código que no existe no muestra datos', async ({ page }) => {
  await page.goto('/c/00000000-0000-4000-8000-000000000000');
  await expect(page.getByText('No encontramos esta credencial.')).toBeVisible();
  await expect(page.locator('[data-prueba="credencial"]')).toHaveCount(0);
});
