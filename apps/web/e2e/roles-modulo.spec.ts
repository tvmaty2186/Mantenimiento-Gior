import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

// Permisos de un rol con casillas por módulo (ADR 106).
test('marcar un permiso del rol, guardar y verlo después de recargar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ingresar(page);
  await page.goto('/admin/roles');
  await page.getByRole('link', { name: /^Compras/ }).first().click();
  await expect(page).toHaveURL(/\/admin\/roles\/.+/);

  const casilla = page.getByLabel('Enviar auditorías de herramientas', { exact: true });
  const antes = await casilla.isChecked();
  await casilla.click();
  await expect(page.getByText('Tenés cambios sin guardar.')).toBeVisible();
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Los cambios se guardaron.')).toBeVisible();

  await page.reload();
  const despues = page.getByLabel('Enviar auditorías de herramientas', { exact: true });
  if (antes) await expect(despues).not.toBeChecked();
  else await expect(despues).toBeChecked();

  // Dejar todo como estaba.
  await despues.click();
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Los cambios se guardaron.')).toBeVisible();
});
