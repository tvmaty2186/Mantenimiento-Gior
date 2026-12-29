import { expect, test } from '@playwright/test';
import { elegidasEn, elegirEnDesplegable, ingresar } from './ayudas';

/** Cuadrillas de técnicos (ADR 154). En la demo hoy Tomás y Tamara están en la Cuadrilla 1 y falta que ella confirme. */
test.describe('Cuadrillas de técnicos', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('en Nueva OT se suma al compañero de un toque', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/ordenes/nueva');
    await elegirEnDesplegable(page, 'Técnicos (opcional)', 'Tomás Técnico');
    await expect(page.getByText('Tamara Técnica hoy está en cuadrilla con Tomás Técnico.')).toBeVisible();
    await page.getByRole('button', { name: 'Sumar a la OT' }).click();
    await expect(elegidasEn(page).first()).toContainText('Tamara Técnica');
    await expect(page.getByRole('button', { name: 'Sumar a la OT' })).toHaveCount(0);
  });

  test('sacar, armar, mover y terminar desde Cuadrillas y desde la tabla de Técnicos', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/tecnicos');
    await page.getByRole('navigation', { name: 'Técnicos' }).getByRole('link', { name: 'Cuadrillas' }).click();
    await expect(page.getByRole('heading', { name: 'Cuadrillas', exact: true })).toBeVisible();

    // Un día que viene, para no pisar lo de hoy: se deja armada desde la ventana.
    await page.getByRole('link', { name: 'Día siguiente' }).click();
    await expect(page.getByText('No hay cuadrillas armadas para este día.')).toBeVisible();
    await page.getByRole('button', { name: 'Armar cuadrilla' }).click();
    const ventana = page.getByRole('dialog', { name: 'Armar cuadrilla' });
    await ventana.getByLabel('Tomás Técnico').check();
    await expect(ventana.getByRole('button', { name: 'Armar cuadrilla' })).toBeDisabled();
    await ventana.getByLabel('Tamara Técnica').check();
    await ventana.getByRole('button', { name: 'Armar cuadrilla' }).click();
    await expect(page.getByText('Cuadrilla armada. Les llegó el aviso para confirmar.')).toBeVisible();
    const tarjeta = page.getByRole('listitem', { name: 'Cuadrilla 1' });
    await expect(tarjeta).toContainText('Tamara Técnica');
    await expect(tarjeta).toContainText('La armó Carlos Coordinador');
    await expect(tarjeta.getByText('Falta confirmar')).toHaveCount(2);

    // Sacar a uno con los tres puntos: queda uno solo y la cuadrilla termina.
    await tarjeta.getByRole('button', { name: 'Acciones de cuadrilla: Tamara Técnica' }).click();
    await page.getByRole('menuitem', { name: 'Sacar de la cuadrilla' }).click();
    await expect(page.getByText('Listo. La cuadrilla quedó actualizada.')).toBeVisible();
    await expect(page.getByRole('region', { name: /Sin cuadrilla/ })).toContainText('Tamara Técnica');
    await expect(tarjeta).toHaveCount(0);

    // Hoy, desde la tabla de Técnicos.
    await page.goto('/admin/tecnicos');
    const fila = page.getByRole('row', { name: /^Elegir a Tomás Técnico/ });
    await expect(fila).toContainText('Cuadrilla 1');
    await expect(fila).toContainText('con Tamara Técnica');
    await fila.click({ button: 'right' });
    const menu = page.getByRole('menu', { name: 'Tomás Técnico' });
    await expect(menu.getByRole('menuitem', { name: 'Armar otra cuadrilla' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await fila.click({ button: 'right' });
    await menu.getByRole('menuitem', { name: 'Sacar de la cuadrilla' }).click();
    await expect(fila).toContainText('Sin cuadrilla');
    // Con dos tildados, un solo botón.
    await page.getByLabel('Elegir a Tomás Técnico').check();
    await page.getByLabel('Elegir a Tamara Técnica').check();
    await page.getByRole('button', { name: 'Armar cuadrilla (2)' }).click();
    await expect(fila).toContainText('Cuadrilla 2');

    // Se ve en la ficha y se ofrece al compañero en la OT nueva.
    await page.goto('/admin/tecnicos/usr-tec');
    await expect(page.getByRole('region', { name: 'Cuadrilla de hoy' })).toContainText('Con Tamara Técnica');
    await page.goto('/admin/tecnicos/cuadrillas');
    await page.getByRole('listitem', { name: 'Cuadrilla 2' }).getByRole('button', { name: 'Terminar' }).click();
    await expect(page.getByRole('region', { name: /Sin cuadrilla/ })).toContainText('Tomás Técnico');
  });

  test('el supervisor regional ve sus cuadrillas; el encargado y el técnico no entran', async ({ page }) => {
    await ingresar(page, 'supervisor@demo.gior');
    await expect(page.getByRole('link', { name: 'Cuadrillas' }).first()).toBeVisible();
    await page.goto('/admin/tecnicos/cuadrillas');
    await expect(page.getByRole('heading', { name: 'Cuadrillas', exact: true })).toBeVisible();
    await ingresar(page, 'tecnico@demo.gior');
    expect((await page.goto('/admin/tecnicos/cuadrillas'))?.status()).toBe(404);
  });

  test('lo hecho juntos queda en el informe de los dos', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tecnicos/usr-tec2/informe');
    await page.getByRole('link', { name: 'Día anterior' }).click();
    await expect(page.getByText('Cargada por Tomás Técnico')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Cuadrillas' })).toContainText('Con Tomás Técnico');
  });
});
