import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** Entregas parciales de solicitudes (ADR 129): desde Entregas se ve lo que falta y se entrega todo o una parte. */
test.describe('Entregas parciales de solicitudes', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('desde Entregas se ve lo que falta y se entrega una parte; la solicitud sigue con el resto', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/entregas');
    const pedidos = page.getByRole('region', { name: 'Pedidos para entregar' }).first();
    await expect(pedidos).toBeVisible();
    const fila = pedidos.getByRole('row', { name: /SOL-000008/ });
    await expect(fila).toContainText('6 u Cinta aisladora');
    await fila.getByRole('link', { name: 'Entregar', exact: true }).click();

    // La ficha muestra lo entregado y lo que falta de cada renglón.
    await expect(page.getByTitle('Entregado: 4 u')).toBeVisible();
    await expect(page.getByTitle('Falta: 6 u')).toBeVisible();
    await expect(page.getByRole('link', { name: 'ENT-000005' })).toBeVisible();

    // No se puede dar más de lo que falta.
    const cantidad = page.getByLabel('Cantidad a entregar: Cinta aisladora');
    await expect(cantidad).toHaveValue('6');
    await cantidad.fill('7');
    await page.getByLabel('Dónde retira').selectOption({ label: 'Taller y pañol Barracas' });
    await page.getByRole('button', { name: 'Preparar entrega' }).click();
    await expect(page.getByText('De Cinta aisladora falta entregar 6.')).toBeVisible();

    // Sale una parte: 2 de las 6.
    await page.getByLabel('Cantidad a entregar: Cinta aisladora').fill('2');
    await page.getByLabel('Dónde retira').selectOption({ label: 'Taller y pañol Barracas' });
    await page.getByRole('button', { name: 'Preparar entrega' }).click();
    await expect(page.getByText('Listo. Armamos la entrega y le avisamos para que la retire.')).toBeVisible();
    await expect(page.getByTitle('En camino: 2 u')).toBeVisible();
    await expect(page.getByTitle('Falta: 4 u')).toBeVisible();
    await expect(page.getByText(/Falta: Cinta aisladora: 4 u\./)).toBeVisible();
    await expect(page.getByLabel('Cantidad a entregar: Cinta aisladora')).toHaveValue('4');

    // En Entregas sigue el pedido con lo que falta y lo que está en camino.
    await page.goto('/admin/entregas');
    const fila2 = page.getByRole('region', { name: 'Pedidos para entregar' }).first().getByRole('row', { name: /SOL-000008/ });
    await expect(fila2).toContainText('4 u Cinta aisladora');
    await expect(fila2).toContainText('2 u Cinta aisladora');
  });

  test('en Entregas también aparecen las solicitudes nuevas, con todo lo pedido y Aprobar (ADR 141)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/entregas');
    const fila = page.getByRole('region', { name: 'Pedidos para entregar' }).first().getByRole('row', { name: /SOL-000001/ });
    await expect(fila).toContainText('Nueva');
    await expect(fila).toContainText('Camisa de trabajo');
    await fila.getByRole('link', { name: 'Aprobar', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/solicitudes\/.+#acciones$/);
    await expect(page.getByRole('button', { name: 'Aprobar' })).toBeVisible();
  });

  test('Nueva entrega muestra las solicitudes activas para entregar (ADR 142)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/entregas/nueva');
    const region = page.getByRole('region', { name: 'Pedidos para entregar' });
    await expect(region.getByRole('row', { name: /SOL-000001/ })).toBeVisible();
    await expect(page.getByText('Si es para una de estas solicitudes, tocá Entregar en su fila. Si no, cargala abajo.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Entregar algo sin solicitud' })).toBeVisible();
  });
});
