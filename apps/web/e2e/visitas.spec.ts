import { expect, test } from '@playwright/test';
import { diaRelativo, ingresar } from './ayudas';

const latino = (dia: string) => dia.split('-').reverse().join('/');

test.describe('Control de visitas (ADR 071)', () => {
  test('ve por técnico lo hecho en la app y lo que hizo lejos del local', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/seguimiento');
    await page.getByRole('link', { name: 'Control de visitas' }).click();
    await expect(page.getByRole('heading', { name: 'Control de visitas', level: 1 })).toBeVisible();
    await page.getByLabel('Desde').fill(latino(diaRelativo(-60)));
    await page.getByLabel('Hasta').fill(latino(diaRelativo(0)));
    await page.getByRole('button', { name: 'Ver reporte' }).click();
    const porTecnico = page.getByRole('region', { name: 'Por técnico' });
    await expect(porTecnico.getByRole('rowheader', { name: 'Tomás Técnico' })).toBeVisible();
    const lejos = page.getByRole('region', { name: 'Hechas lejos del local' });
    await expect(lejos.getByText('640 m').first()).toBeVisible();
    await lejos.getByRole('link', { name: /^OT-/ }).first().click();
    await expect(page).toHaveURL(/\/admin\/ordenes\//);
  });

  test('sin acciones en las fechas avisa', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/seguimiento/visitas?desde=2020-01-01&hasta=2020-01-31');
    await expect(page.getByText('No hay acciones de la app con ubicación en estas fechas.')).toBeVisible();
  });

  test('ve las llegadas y salidas marcadas en la app (ADR 094)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/seguimiento/visitas');
    const llegadas = page.getByRole('region', { name: 'Llegadas y salidas' });
    await expect(llegadas.getByRole('rowheader', { name: 'Tomás Técnico' }).first()).toBeVisible();
    // Tamara sigue en Recoleta y Tomás llegó hoy a Palermo (ADR 128): los dos están en el local.
    await expect(llegadas.getByText('En el local', { exact: true })).toHaveCount(2);
    await expect(llegadas.getByText('520 m')).toBeVisible();
    await expect(llegadas.getByText('Lejos', { exact: true })).toBeVisible();
  });
});
