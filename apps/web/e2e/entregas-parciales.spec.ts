import { expect, test } from '@playwright/test';
import { ingresar, elegirOpcion } from './ayudas';

/** Entregar una parte de un pedido (ADR 129) desde su tarjeta, con "Otra forma" (ADR 169). */
test.describe('Entregar una parte de un pedido', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('sale una parte para retirar y el pedido sigue con lo que falta', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/solicitudes');
    const tarjeta = page.locator('[data-prueba="pedido-sol-8"]');
    await expect(tarjeta).toContainText('6 u Cinta aisladora');
    await expect(tarjeta).toContainText('Ya entregado: 4 u');
    await tarjeta.getByRole('button', { name: 'Más acciones', exact: true }).click();
    await tarjeta.getByRole('menuitem', { name: 'Entregar una parte' }).click();
    const ventana = page.getByRole('dialog', { name: 'Entregar a Tomás Técnico' });

    // No se puede dar más de lo que falta.
    const cantidad = ventana.getByLabel('Cantidad a entregar: Cinta aisladora');
    await expect(cantidad).toHaveValue('6');
    await cantidad.fill('7');
    await ventana.getByRole('button', { name: 'Entregar', exact: true }).click();
    await expect(ventana.getByText('De Cinta aisladora falta entregar 6.')).toBeVisible();

    // Sale una parte: 2 de las 6, para que la retire. El lugar se elige solo.
    await cantidad.fill('2');
    await ventana.getByLabel('Le aviso para que pase a retirarlo').check();
    await ventana.getByRole('button', { name: 'Avisar que está listo' }).click();
    await expect(page.getByText('Listo. Le avisamos a Tomás Técnico que pase a retirarlo.')).toBeVisible();
    await expect(tarjeta).toContainText('4 u Cinta aisladora');
    await expect(tarjeta).toContainText(/Listo para retirar en .+/);

    // En la ficha, el detalle por renglón.
    await tarjeta.getByRole('link', { name: /Ver detalle/ }).click();
    await expect(page.getByTitle('En camino: 2 u')).toBeVisible();
    await expect(page.getByTitle('Falta: 4 u')).toBeVisible();
    await expect(page.getByRole('link', { name: 'ENT-000005' })).toBeVisible();

    // Se deshace y vuelve a faltar todo.
    await page.goto('/admin/solicitudes');
    await tarjeta.getByRole('button', { name: 'Deshacer' }).click();
    await expect(tarjeta).toContainText('6 u Cinta aisladora');
  });

  test('lo que no sale ahora pasa a compras', async ({ page }) => {
    await ingresar(page, 'tecnico2@demo.gior');
    await page.goto('/admin/solicitudes/nueva');
    await elegirOpcion(page.getByLabel('Qué tipo de pedido'), { label: 'Repuesto' });
    await page.getByLabel('Descripción u observaciones').fill('Rodamiento 6204');
    await page.getByLabel(/^Cantidad/).fill('3');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Listo. Enviamos el pedido.')).toBeVisible();
    const url = page.url();
    await ingresar(page);
    await page.goto(url);
    await page.getByRole('button', { name: 'Más acciones', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Entregar una parte' }).click();
    await page.getByLabel('Cantidad a entregar: Rodamiento 6204').fill('1');
    await page.getByLabel('Lo que no sale ahora, pasarlo a compras').check();
    await page.getByRole('dialog').getByRole('button', { name: 'Entregar', exact: true }).click();
    await expect(page.getByText('Listo. Tamara Técnica ya lo tiene en su app para firmar.')).toBeVisible();
    await expect(page.getByRole('main').getByText('En compras', { exact: true }).first()).toBeVisible();
    await expect(page.getByTitle('Falta: 2 u')).toBeVisible();
  });

  test('"Entregar algo" avisa que hay pedidos por resolver', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/entregas/nueva');
    await page.getByRole('link', { name: 'Ver pedidos' }).click();
    await expect(page.getByRole('heading', { name: 'Pedidos y entregas', level: 1 })).toBeVisible();
  });
});
