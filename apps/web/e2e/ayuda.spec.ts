import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

test.describe('Ayuda (ADR 173)', () => {
  test('desde la barra: lo de esa pantalla, buscar una pregunta y ver el tema', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/solicitudes');
    await page.getByRole('banner').getByRole('link', { name: 'Ayuda' }).click();
    await expect(page.getByRole('heading', { name: 'Ayuda', level: 1 })).toBeVisible();
    await expect(page.getByRole('region', { name: 'De la pantalla donde estabas' }).getByRole('link', { name: 'Pedidos y entregas' })).toBeVisible();

    const buscador = page.getByRole('searchbox', { name: '¿Qué necesitás hacer?' });
    await buscador.fill('como asigno un tecnico');
    const respuestas = page.getByRole('region', { name: 'Respuestas' });
    await expect(respuestas.getByText('Asignar técnicos o un proveedor a una OT').first()).toBeVisible();
    await buscador.fill('pedir por correo');
    await expect(respuestas.getByText('Pedir por mail lo de un pedido (todo o una parte)')).toBeVisible();
    await expect(respuestas.getByText('Armar mail con PDF').first()).toBeVisible();
    await respuestas.getByRole('link', { name: 'Ver todo sobre Pedidos y entregas' }).first().click();
    await expect(page.getByRole('heading', { name: 'Pedidos y entregas', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Cómo se hace' })).toBeVisible();

    // Al volver, la búsqueda sigue ahí.
    await page.goBack();
    await expect(buscador).toHaveValue('pedir por correo');
    await buscador.fill('xilofón cuántico');
    await expect(page.getByText('No encontramos una respuesta.')).toBeVisible();
    await buscador.fill('');
    await page.getByText('¿Cómo invito a una persona?').click();
    await expect(page.getByText('Todo el manual')).toBeVisible();
  });

  test('cada uno ve lo suyo: el encargado, solo la ayuda del portal', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/ayuda/solicitudes');
    await expect(page).toHaveURL(/\/local\/ayuda$/);
    await page.getByRole('searchbox').fill('reportar un problema');
    await expect(page.getByRole('region', { name: 'Respuestas' }).getByText('Reportar un problema').first()).toBeVisible();
    await page.getByRole('searchbox').fill('roles');
    await expect(page.getByRole('link', { name: /Ver todo sobre/ })).toHaveCount(0);
  });

  test('sin permiso, el tema no existe', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    expect((await page.goto('/admin/ayuda/empresas'))?.status()).toBe(404);
  });
});
