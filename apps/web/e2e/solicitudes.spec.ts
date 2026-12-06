import { expect, test } from '@playwright/test';
import { elegirEnDesplegable, ingresar, irAlMenu } from './ayudas';

/** Solicitudes de ropa, EPP, herramientas, repuestos y compras (ADR 035). */
test.describe('Solicitudes', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el técnico pide guantes, coordinación aprueba, el pañol prepara y el técnico firma', async ({ page }) => {
    const motivo = `Se rompieron ${Math.random().toString(36).slice(2, 7)}`;
    await ingresar(page, 'tecnico@demo.gior');
    await irAlMenu(page, 'Materiales', 'Solicitudes');
    await expect(page.getByRole('heading', { name: 'Solicitudes', level: 1 })).toBeVisible();
    // Solo ve las suyas.
    await expect(page.getByRole('row', { name: /SOL-000003/ })).toHaveCount(0);
    await page.getByRole('link', { name: 'Nueva solicitud' }).click();
    await expect(page.getByLabel('Para quién')).toHaveCount(0);
    await page.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(page.getByText('Elegí qué tipo de pedido es.')).toBeVisible();
    await page.getByLabel('Qué tipo de pedido').selectOption({ label: 'EPP' });
    await elegirEnDesplegable(page, /^Artículo 1/, 'GUA-NIT · Guantes de nitrilo');
    // La unidad del artículo queda a la vista.
    await page.getByLabel('Cantidad (caja)').fill('2');
    await page.getByLabel('Motivo').fill(motivo);
    await page.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(page.getByText('Listo. Enviamos la solicitud.')).toBeVisible();
    await expect(page.getByText('2 caja')).toBeVisible();
    const url = page.url();

    // Coordinación aprueba: hay stock, va al pañol.
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto(url);
    await page.getByRole('button', { name: 'Aprobar' }).click();
    await expect(page.getByText('Listo. Se actualizó la solicitud.')).toBeVisible();
    await expect(page.getByRole('main').getByText('En el pañol', { exact: true }).first()).toBeVisible();

    // El pañol (administración en la demo) arma la entrega.
    await ingresar(page);
    await page.goto(url);
    await page.getByLabel('Dónde retira').selectOption({ label: 'Taller y pañol Barracas' });
    await page.getByRole('button', { name: 'Preparar entrega' }).click();
    await expect(page.getByText('Listo. Armamos la entrega y le avisamos para que la retire.')).toBeVisible();
    await page.getByRole('link', { name: 'Ver entrega' }).click();
    await page.getByLabel('Firmo escribiendo mi nombre').check();
    await page.getByRole('button', { name: 'Registrar entrega' }).click();
    await expect(page.getByText('Entregada').first()).toBeVisible();
    await page.goto(url);
    await expect(page.getByRole('main').getByText('Entregada', { exact: true }).first()).toBeVisible();

    // El técnico recibió los avisos.
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/avisos');
    await expect(page.getByText(/lista para retirar/).first()).toBeVisible();
  });

  test('sin stock va a compras; compras avisa que llegó y el pañol puede rechazar con motivo', async ({ page }) => {
    await ingresar(page, 'tecnico2@demo.gior');
    await page.goto('/admin/solicitudes/nueva');
    await page.getByLabel('Qué tipo de pedido').selectOption({ label: 'Ropa de trabajo' });
    await page.getByLabel('Descripción').fill('Botines de seguridad');
    await page.getByLabel('Talle').fill('42');
    await page.getByLabel('Es urgente').check();
    await page.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(page.getByText('Listo. Enviamos la solicitud.')).toBeVisible();
    await expect(page.getByText('Botines de seguridad · Talle 42')).toBeVisible();
    const url = page.url();

    await ingresar(page);
    await page.goto(url);
    await expect(page.getByText('No alcanza el stock de algún renglón: al aprobarla va a compras.')).toBeVisible();
    await page.getByRole('button', { name: 'Aprobar' }).click();
    await expect(page.getByRole('main').getByText('En compras', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Agregar comentario' }).click();
    await expect(page.getByText('Escribí un comentario.')).toBeVisible();
    await page.getByLabel('Comentario').fill('Pedidos al proveedor');
    await page.getByRole('button', { name: 'Agregar comentario' }).click();
    await expect(page.getByText('Pedidos al proveedor')).toBeVisible();
    await page.getByRole('button', { name: 'Llegó: al pañol' }).click();
    await expect(page.getByRole('main').getByText('En el pañol', { exact: true }).first()).toBeVisible();
    await page.getByLabel('Comentario').fill('Vinieron del talle equivocado');
    await page.getByRole('button', { name: 'Rechazar' }).click();
    await expect(page.getByRole('main').getByText('Rechazada', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Aprobar' })).toHaveCount(0);
  });

  test('el técnico cancela su pedido y no puede aprobarlo', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/solicitudes');
    await page.getByRole('link', { name: 'SOL-000001' }).click();
    await expect(page.getByRole('button', { name: 'Aprobar' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Cancelar solicitud' }).click();
    await expect(page.getByRole('main').getByText('Cancelada', { exact: true }).first()).toBeVisible();
  });

  test('quien ve el stock lo ve al elegir el artículo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/solicitudes/nueva');
    await page.getByRole('button', { name: /^Artículo 1/ }).click();
    await expect(page.getByRole('option', { name: /GUA-NIT · Guantes de nitrilo/ })).toContainText(/En stock: \d+/);
  });
});
