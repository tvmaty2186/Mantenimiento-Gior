import { expect, test } from '@playwright/test';
import { ingresar, elegirEnDesplegable } from './ayudas';

/** Tipos de equipo en una lista gestionable (ADR 111). */
test.describe('Tipos de equipo', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
  });

  test('se crea un tipo, se elige en el equipo y al renombrarlo cambia en el equipo', async ({ page }) => {
    await page.goto('/admin/tipos-equipo');
    await expect(page.getByRole('heading', { name: 'Tipos de equipo', level: 1 })).toBeVisible();
    const lista = page.getByRole('list', { name: 'Tipos de equipo' });
    await expect(lista.getByText('Heladera', { exact: true })).toBeVisible();
    await page.getByLabel('Nombre').fill('Cortadora de fiambre');
    await page.getByRole('button', { name: 'Crear', exact: true }).click();
    await expect(page.getByText('El tipo de equipo se creó.')).toBeVisible();
    await expect(lista.getByText('Cortadora de fiambre', { exact: true })).toBeVisible();

    // El campo Tipo del equipo es una lista desplegable con los tipos.
    await page.goto('/admin/equipos/eq-emp-demo-1-1');
    await elegirEnDesplegable(page, 'Tipo (opcional)', 'Cortadora de fiambre');
    await page.getByRole('button', { name: 'Guardar equipo' }).click();
    await expect(page.getByText('El equipo se guardó.')).toBeVisible();

    // Renombrar el tipo lo cambia en sus equipos.
    await page.goto('/admin/tipos-equipo');
    await page.getByRole('button', { name: 'Editar Cortadora de fiambre' }).click();
    await page.getByLabel('Nombre').last().fill('Fiambrera');
    await page.getByRole('button', { name: 'Guardar tipo' }).click();
    await expect(lista.getByText('Fiambrera', { exact: true })).toBeVisible();
    await expect(lista.getByRole('listitem').filter({ hasText: 'Fiambrera' })).toContainText('1 equipo');
    await page.goto('/admin/equipos/eq-emp-demo-1-1');
    await expect(page.getByRole('button', { name: 'Tipo (opcional)', exact: true })).toContainText('Fiambrera');
  });

  test('desde el equipo se suma un tipo nuevo sin salir', async ({ page }) => {
    await page.goto('/admin/equipos/nuevo');
    await page.getByRole('button', { name: 'Tipo (opcional)', exact: true }).click();
    await page.getByRole('button', { name: 'Nuevo tipo de equipo' }).click();
    const ventana = page.getByRole('dialog', { name: 'Nuevo tipo de equipo' });
    await ventana.getByLabel('Nombre').fill('Horno pizzero');
    await ventana.getByRole('button', { name: 'Crear', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Tipo (opcional)', exact: true })).toContainText('Horno pizzero');
  });
});
