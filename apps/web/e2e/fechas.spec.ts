import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

// Navegador en inglés: igual se ve y se escribe dd/mm/aaaa y hora de 24 h (ADR 082).
test.use({ locale: 'en-US', timezoneId: 'America/New_York' });

test.describe('Fechas siempre dd/mm/aaaa y 24 h (ADR 082)', () => {
  test('fecha y hora se escriben con máscara y se mandan bien', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes/nueva');
    // Nueva OT: la fecha va sola y la hora se elige de una lista (ADR 133).
    const programada = page.getByLabel('Fecha', { exact: true });
    await expect(programada).toHaveAttribute('placeholder', 'dd/mm/aaaa');
    await programada.pressSequentially('07122026');
    await expect(programada).toHaveValue('07/12/2026');
    await expect(page.locator('input[type="hidden"][name="programadaFecha"]')).toHaveValue('2026-12-07');
    const vence = page.getByLabel(/^Vence/);
    await expect(vence).toHaveAttribute('placeholder', 'dd/mm/aaaa hh:mm');
    await vence.pressSequentially('071220262030');
    await expect(vence).toHaveValue('07/12/2026 20:30');
    await expect(page.locator('input[type="hidden"][name="venceEn"]')).toHaveValue('2026-12-07T20:30');
    await expect(page.getByRole('button', { name: 'Elegir fecha' }).first()).toBeVisible();
  });

  test('una fecha corta se completa con ceros y una que no existe no se acepta', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/reportes');
    const desde = page.getByLabel('Desde');
    await desde.fill('1/3/2026');
    await desde.blur();
    await expect(desde).toHaveValue('01/03/2026');
    await expect(page.locator('input[type="hidden"][name="desde"]')).toHaveValue('2026-03-01');
    await desde.fill('31/02/2026');
    await expect(page.locator('input[type="hidden"][name="desde"]')).toHaveValue('31/02/2026');
  });

  test('la hora sola es de 24 h', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/seguimiento/configuracion');
    const hasta = page.getByLabel('Hasta');
    await expect(hasta).toHaveValue(/^\d{2}:\d{2}$/);
    await hasta.fill('2100');
    await expect(hasta).toHaveValue('21:00');
  });
});
