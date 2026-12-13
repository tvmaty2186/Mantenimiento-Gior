import { expect, test } from '@playwright/test';
import { ingresar, irAlMenu } from './ayudas';

test.describe('Agenda de órdenes', () => {
  test('el coordinador ve las OT de la semana por técnico, con su turno', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page, 'coordinador@demo.gior');
    await irAlMenu(page, 'Operación', 'Agenda');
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

  test('el coordinador arrastra una OT a otro día y la vuelve a su lugar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/agenda');
    await expect(page.getByText('Arrastrá una OT a otro día para cambiarla. Mantiene la hora y el técnico.')).toBeVisible();
    const fila = page.getByRole('table', { name: 'Agenda de órdenes' }).getByRole('row', { name: /Sin asignar/ });
    const ot = fila.locator('[data-ot]').filter({ hasText: 'Revisar pérdida del lavavajillas' });
    // El locator de `has` se busca dentro de cada celda, por eso va sin la tabla ni la fila delante.
    const conLaOt = page.locator('[data-ot]', { hasText: 'Revisar pérdida del lavavajillas' });
    const origen = await fila.locator('[data-dia]').filter({ has: conLaOt }).getAttribute('data-dia');
    const dias = await fila.locator('[data-dia]').evaluateAll((xs) => xs.map((x) => x.getAttribute('data-dia')));
    const otro = dias.find((d) => d !== origen)!;

    await ot.dragTo(fila.locator(`[data-dia="${otro}"]`));
    await expect(page.getByText('Listo, la OT cambió de día.')).toBeVisible();
    await expect(fila.locator(`[data-dia="${otro}"]`)).toContainText('Revisar pérdida del lavavajillas');

    // La deja como estaba para el resto de las pruebas (los datos de demo se comparten).
    await fila.locator('[data-ot]').filter({ hasText: 'Revisar pérdida del lavavajillas' }).dragTo(fila.locator(`[data-dia="${origen}"]`));
    await expect(fila.locator(`[data-dia="${origen}"]`)).toContainText('Revisar pérdida del lavavajillas');
  });
});
