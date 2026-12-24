import { expect, test } from '@playwright/test';
import { elegirEnDesplegable, ingresar } from './ayudas';

/** Recorridas de local (ADR 114): tareas y equipos que no andan se vuelven tickets al enviar. */
test.describe('Recorridas', () => {
  test('el supervisor hace una recorrida, carga un equipo y al enviar salen los tickets', async ({ page }) => {
    await ingresar(page, 'supervisor@demo.gior');
    await page.goto('/admin/recorridas/nueva');
    await expect(page.getByRole('heading', { name: 'Nueva recorrida', level: 1 })).toBeVisible();
    // Sin elegir: avisa qué falta.
    await page.getByRole('button', { name: 'Empezar recorrida' }).click();
    await expect(page.getByText('Elegí el local.')).toBeVisible();
    // Solo sus locales.
    await page.getByRole('button', { name: 'Local', exact: true }).click();
    await expect(page.getByRole('listbox').getByRole('option', { name: 'Caballito' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await elegirEnDesplegable(page, 'Local', 'Palermo Soho');
    await elegirEnDesplegable(page, 'Formulario', 'Recorrida general del local');
    await page.getByRole('button', { name: 'Empezar recorrida' }).click();
    await expect(page).toHaveURL(/\/admin\/ordenes\/.+\/formularios\//);

    for (const item of ['Pintura', 'Mesas y sillas']) {
      await page.getByRole('radiogroup', { name: item }).getByLabel('Bien').check();
    }
    await page.getByRole('group', { name: /equipo fuera de servicio/ }).getByRole('radio', { name: 'Sí' }).check();
    // Cargar un equipo que no estaba y queda elegido.
    await page.getByRole('button', { name: 'Cargar equipo' }).click();
    await page.getByLabel('Nombre del equipo').fill('Horno pizzero');
    await page.getByRole('button', { name: 'Guardar equipo' }).click();
    await expect(page.getByRole('checkbox', { name: /Horno pizzero/ })).toBeChecked();
    await page.getByLabel(/Qué le pasa: Horno pizzero/).fill('No levanta temperatura');
    // Una tarea a programar.
    await page.getByRole('button', { name: 'Agregar tarea' }).click();
    await page.getByLabel('Qué hay que hacer').fill('Pintar la pared del fondo del salón');
    await page.getByRole('button', { name: 'Enviar formulario' }).click();

    // Con todo enviado se termina sola (ADR 158): no queda abierta en la lista de OT.
    await expect(page.getByText('Recorrida terminada. Queda para validar.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tickets generados' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Fuera de servicio: Horno pizzero/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Pintar la pared del fondo del salón/ })).toBeVisible();
  });

  test('quien la empezó elimina una recorrida sin terminar (ADR 115)', async ({ page }) => {
    await ingresar(page, 'supervisor@demo.gior');
    await page.goto('/admin/recorridas/nueva');
    await elegirEnDesplegable(page, 'Local', 'Palermo Soho');
    await elegirEnDesplegable(page, 'Formulario', 'Recorrida general del local');
    await page.getByRole('button', { name: 'Empezar recorrida' }).click();
    await expect(page).toHaveURL(/\/formularios\//);
    await page.getByRole('button', { name: 'Eliminar recorrida' }).click();
    await expect(page.getByText('La recorrida queda cancelada y se borra lo que cargaste. ¿Seguro?')).toBeVisible();
    await page.getByRole('button', { name: 'Sí, eliminar' }).click();
    await expect(page.getByText('Eliminaste la recorrida: quedó cancelada.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Eliminar recorrida' })).toHaveCount(0);
  });

  test('el técnico no ve Nueva recorrida', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    const r = await page.goto('/admin/recorridas/nueva');
    expect(r?.status()).toBe(404);
  });
});
