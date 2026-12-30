import { expect, test } from '@playwright/test';
import { ingresar, irAlMenu } from './ayudas';

/** Historial de cambios (ADR 042): quién cambió qué y cuándo. */
test.describe('Historial de cambios', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('administración ve el cambio de un local con lo de antes y lo de después', async ({ page }) => {
    const horario = `Lunes a viernes de 7 a ${Math.floor(Math.random() * 10) + 14}`;
    await ingresar(page);
    await page.goto('/admin/locales/loc-belgrano?ver=datos');
    await page.getByLabel('Horario de atención').fill(horario);
    await page.getByRole('button', { name: 'Guardar local' }).click();
    await expect(page.getByText('El local se guardó.')).toBeVisible();

    await irAlMenu(page, 'Configuración', 'Historial');
    await expect(page.getByRole('heading', { name: 'Historial de cambios', level: 1 })).toBeVisible();
    const fila = page.getByRole('row', { name: /Belgrano/ }).first();
    await expect(fila.getByText('Cambiado')).toBeVisible();
    await expect(fila.getByText('Ana Administradora')).toBeVisible();
    await fila.getByRole('link').first().click();
    await expect(page.getByRole('heading', { name: /^Local · / })).toBeVisible();
    await expect(page.getByRole('row', { name: /horario/i }).getByText(horario)).toBeVisible();
  });

  test('se filtra por tipo y no se ven cambios de otra empresa', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/historial');
    await expect(page.getByText('Revisar cámara de frío')).toBeVisible();
    await expect(page.getByText('Cafetería Centro Norte')).toHaveCount(0);
    // "Tipo de registro" tiene buscador (informe 16/12).
    await page.getByRole('button', { name: 'Tipo de registro', exact: true }).click();
    await page.getByRole('combobox', { name: 'Buscar en Tipo de registro' }).fill('herram');
    await page.getByRole('listbox').getByRole('option', { name: 'Herramienta', exact: true }).click();
    await page.getByRole('button', { name: 'Filtrar' }).click();
    await expect(page.getByText('SOL-01 · Soldadora inverter')).toBeVisible();
    await expect(page.getByText('Revisar cámara de frío')).toHaveCount(0);
    // Lo que hizo el sistema solo (una OT preventiva) dice "Sistema".
    await page.goto('/admin/historial?tabla=ordenes_trabajo');
    await expect(page.getByRole('row', { name: /Limpieza de campana/ }).getByText('Sistema')).toBeVisible();
    // La OT con su número, "Qué cambió" con antes → después y la persona que ya no está (informe 16/12).
    const estado = page.getByRole('row').filter({ hasText: 'Estado: Asignada → En curso' });
    await expect(estado).toContainText('OT-000001 · Cámara de frío no enfría');
    await expect(page.getByRole('row').filter({ hasText: 'Prioridad: Media → Alta' })).toContainText('Persona borrada');
    await page.goto('/admin/historial?persona=sistema');
    await expect(page.getByText('Limpieza de campana')).toBeVisible();
    await expect(page.getByText('Revisar cámara de frío')).toHaveCount(0);
    await page.goto('/admin/historial?persona=borradas');
    await expect(page.getByText('Prioridad: Media → Alta')).toBeVisible();
    await expect(page.getByText('Limpieza de campana')).toHaveCount(0);
    // Una fila sin nombre propio dice de quién es; sin nombres internos.
    await page.goto('/admin/historial?tabla=fichas_turno');
    await expect(page.getByRole('row', { name: /Fichada de turno/ }).getByText(/Tomás Técnico · \d{2}\/\d{2}\/\d{4}/)).toBeVisible();
    await expect(page.getByText(/hash/i)).toHaveCount(0);
    // Fechas al revés.
    await page.goto('/admin/historial?desde=2026-12-10&hasta=2026-12-01');
    await expect(page.getByText('La fecha Desde tiene que ser antes que Hasta.')).toBeVisible();
  });

  test('sin permiso no se entra', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    const r = await page.goto('/admin/historial');
    expect(r?.status()).toBe(404);
  });
});
