import { expect, test, type Page } from '@playwright/test';
import { ingresar, irAlMenu } from './ayudas';

/** Deja la semana "Por técnico" (la preferencia se guarda por usuario y los datos de demo se comparten). */
async function porTecnico(page: Page) {
  const boton = page.getByRole('button', { name: 'Por técnico' });
  if (await boton.isVisible()) await boton.click();
  await expect(page.getByRole('table', { name: 'Agenda de órdenes' })).toBeVisible();
}

test.describe('Agenda de órdenes (almanaque, ADR 127)', () => {
  test('el coordinador pasa de mes a semana y a día, y ve las OT con su estado', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page, 'coordinador@demo.gior');
    await irAlMenu(page, 'Operación', 'Agenda');
    await expect(page.getByRole('heading', { name: 'Agenda de órdenes' })).toBeVisible();

    await page.getByRole('navigation', { name: 'Vista' }).getByRole('link', { name: 'Mes' }).click();
    await expect(page).toHaveURL(/vista=mes/);
    await expect(page.getByRole('link', { name: /Freidora no calienta/ }).first()).toBeVisible();

    await page.getByRole('navigation', { name: 'Vista' }).getByRole('link', { name: 'Semana' }).click();
    await expect(page).toHaveURL(/vista=semana/);
    await porTecnico(page);
    const grilla = page.getByRole('table', { name: 'Agenda de órdenes' });
    const tomas = grilla.getByRole('row', { name: /Tomás Técnico/ });
    await expect(tomas).toContainText('Freidora no calienta');
    await expect(tomas).toContainText('Trabajo 08:00–16:00');
    await expect(grilla.getByRole('row', { name: /Sin asignar/ })).toContainText('Revisar pérdida del lavavajillas');
    await tomas.getByRole('link', { name: /Freidora no calienta/ }).click();
    await expect(page).toHaveURL(/\/admin\/ordenes\/ot-1$/);

    await page.goto('/admin/agenda?vista=semana');
    await page.getByRole('link', { name: 'Semana siguiente' }).click();
    await expect(page.getByText('No hay OT programadas en estas fechas.')).toBeVisible();

    await page.goto('/admin/agenda?vista=dia');
    await expect(page.getByRole('heading', { name: 'Turnos del día' })).toBeVisible();
  });

  test('busca sin recargar y muestra los filtros', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/agenda?vista=mes');
    const buscar = page.getByRole('searchbox', { name: 'Buscar OT, local o equipo' });
    await buscar.fill('lavavajillas');
    await expect(page.getByRole('link', { name: /Revisar pérdida del lavavajillas/ }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Freidora no calienta/ })).toHaveCount(0);
    await buscar.fill('');
    await expect(page.getByRole('link', { name: /Freidora no calienta/ }).first()).toBeVisible();

    await page.getByRole('button', { name: /^Filtros/ }).click();
    await expect(page.getByRole('button', { name: 'Tipo de equipo' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Técnico', exact: true })).toBeVisible();
  });

  test('el técnico ve solo su agenda', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/agenda?vista=semana');
    await expect(page.getByRole('heading', { name: 'Mi agenda' })).toBeVisible();
    await expect(page.getByText('Freidora no calienta')).toBeVisible();
    await expect(page.getByText('Revisar pérdida del lavavajillas')).toHaveCount(0);
  });

  test('el coordinador arrastra una OT a otro día y la vuelve a su lugar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/agenda?vista=semana');
    await porTecnico(page);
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

  test('en el celular se abre "Cambiar día" desde la vista Día', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/agenda?vista=semana');
    const dia = page.locator('li', { has: page.locator('article', { hasText: 'Revisar pérdida del lavavajillas' }) });
    await dia.getByRole('link', { name: /^Día / }).click();
    await expect(page).toHaveURL(/vista=dia/);
    await page.locator('article', { hasText: 'Revisar pérdida del lavavajillas' }).getByRole('button', { name: 'Cambiar día' }).click();
    const ventana = page.getByRole('dialog', { name: 'Cambiar el día de la OT' });
    await expect(ventana).toBeVisible();
    await expect(ventana.getByText('Nuevo día')).toBeVisible();
    await ventana.getByRole('button', { name: 'Cancelar' }).click();
    await expect(ventana).toBeHidden();
  });
});
