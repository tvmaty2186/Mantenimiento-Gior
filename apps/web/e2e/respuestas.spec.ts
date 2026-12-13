import { expect, test } from '@playwright/test';
import { esperarSinProblemas, ingresar } from './ayudas';

// Los datos de demostración se comparten en toda la corrida: el envío de ot-2 va al final.
test.describe('Formularios de la OT', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('completar en celular sin problemas de diseño', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/ordenes/ot-2/formularios/ot-2%7Cfrm-termo');
    await expect(page.getByRole('button', { name: 'Enviar formulario' })).toBeVisible();
    await esperarSinProblemas(page, 'Completar formulario en celular');
  });

  test('el coordinador no completa formularios de una OT en curso', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/ordenes/ot-2');
    await page.getByRole('region', { name: 'Formularios a completar' }).getByRole('link', { name: 'Ver respuestas' }).click();
    await expect(page.getByText('Todavía no se completó este formulario.')).toBeVisible();
  });

  test('el coordinador ve las respuestas enviadas, sin poder cambiarlas', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/ordenes/ot-3');
    await page.getByRole('region', { name: 'Formularios a completar' }).getByRole('link', { name: 'Ver respuestas' }).click();
    await expect(page.getByRole('heading', { name: 'Control de cámara frigorífica' })).toBeVisible();
    await expect(page.getByText('6,5 °C')).toBeVisible();
    await expect(page.getByText('Burletes de la puerta: Mal')).toBeVisible();
    await expect(page.getByText('Con fallas').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Guardar borrador' })).toHaveCount(0);
  });

  test('desde las fallas del formulario se abre la OT correctiva con todo cargado', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/ordenes/ot-3');
    await page.getByRole('region', { name: 'Formularios a completar' }).getByRole('link', { name: 'Ver respuestas' }).click();
    await page.getByRole('link', { name: 'Crear OT correctiva' }).click();
    await expect(page).toHaveURL(/\/admin\/ordenes\/nueva\?desde=ot-3/);
    await expect(page.getByText('Cargamos las fallas del formulario. Revisá y tocá Crear OT.')).toBeVisible();
    await expect(page.getByLabel('Título')).toHaveValue('Corregir: Temperatura interior y 1 más');
    await expect(page.getByLabel('Descripción')).toHaveValue(/Burletes de la puerta: Mal/);
    await expect(page.getByLabel('Descripción')).not.toHaveValue(/Condensador limpio/);
    await expect(page.getByLabel('Prioridad')).toHaveValue('alta');
  });

  test('el técnico guarda un borrador, corrige lo marcado y envía', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/ordenes/ot-2');
    const lista = page.getByRole('region', { name: 'Formularios a completar' });
    await expect(lista.getByText('Sin empezar')).toBeVisible();
    await lista.getByRole('link', { name: 'Completar' }).click();
    await expect(page.getByRole('heading', { name: 'Revisión de termotanque' })).toBeVisible();

    // Borrador incompleto: se guarda igual.
    await page.getByRole('radio', { name: 'Sí', exact: true }).check();
    await page.getByLabel(/Temperatura del agua/).fill('45');
    await expect(page.getByText('Hay mediciones fuera de rango o ítems con falla.')).toBeVisible();
    await page.getByRole('button', { name: 'Guardar borrador' }).click();
    await expect(page.getByText('Guardamos el borrador del formulario.')).toBeVisible();
    await expect(page.getByLabel(/Temperatura del agua/)).toHaveValue('45');

    // Enviar exige el checklist completo.
    await page.getByRole('button', { name: 'Enviar formulario' }).click();
    await expect(page.getByText('Corregí lo marcado antes de enviar.')).toBeVisible();
    for (const item of ['Válvula de seguridad', 'Sin pérdidas de gas', 'Ventilación libre']) {
      await page.getByRole('radiogroup', { name: item }).getByRole('radio', { name: 'Bien' }).check();
    }
    await page.getByRole('button', { name: 'Enviar formulario' }).click();

    await expect(page.getByText('Formulario enviado.')).toBeVisible();
    await expect(lista.getByText('Enviado')).toBeVisible();
    await expect(lista.getByText('Con fallas')).toBeVisible();
    await lista.getByRole('link', { name: 'Ver respuestas' }).click();
    await expect(page.getByText('45 °C')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enviar formulario' })).toHaveCount(0);
  });
});
