import { expect, test } from '@playwright/test';
import { elegidasEn, elegirEnDesplegable, ingresar, irAlMenu } from './ayudas';

/** Todo el personal por rol y el personal de cada local (ADR 088). */
test.describe('Personal', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('Personal muestra a todos y filtra por rol', async ({ page }) => {
    await ingresar(page);
    await irAlMenu(page, 'Personal', 'Todo el personal');
    await expect(page.getByRole('heading', { name: 'Personal', level: 1 })).toBeVisible();
    const roles = page.getByRole('navigation', { name: 'Rol' });
    await expect(roles.getByRole('link', { name: /^Todos/ })).toHaveAttribute('aria-current', 'page');
    await roles.getByRole('link', { name: /^Coordinador regional/ }).click();
    await expect(page.getByRole('row', { name: /Sergio Supervisor/ })).toBeVisible();
    // Sergio tiene a Tamara a cargo (ADR 132): su nombre aparece en la fila de él, pero ella no tiene fila.
    await expect(page.getByRole('link', { name: 'Tamara Técnica', exact: true })).toHaveCount(0);
  });

  test('en la ficha del local se ve y se cambia quién lo tiene a cargo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/locales/loc-palermo?ver=personal');
    const seccion = page.getByRole('region', { name: 'Personal del local' });
    await expect(seccion.getByText('Elena Encargada')).toBeVisible();
    await expect(seccion.getByText('Sergio Supervisor')).toBeVisible();
    await expect(seccion.getByRole('listitem').filter({ hasText: 'Sergio Supervisor' })).toContainText('Coordinador regional');

    await elegirEnDesplegable(seccion, 'Persona', 'Carlos Coordinador · Jefe de área');
    await seccion.getByRole('button', { name: 'Asignar al local' }).click();
    await expect(seccion.getByText('Listo. Ya tiene este local a cargo.')).toBeVisible();
    await expect(seccion.getByRole('link', { name: 'Carlos Coordinador' })).toBeVisible();

    await seccion.getByRole('button', { name: 'Quitar: Carlos Coordinador' }).click();
    await expect(seccion.getByRole('link', { name: 'Carlos Coordinador' })).toHaveCount(0);
  });

  test('el supervisor regional entra al panel (hace recorridas, ADR 114) y reporta en sus dos locales', async ({ page }) => {
    await ingresar(page, 'supervisor@demo.gior');
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('navigation', { name: 'Aplicaciones' }).getByRole('link', { name: 'Nueva recorrida' })).toBeVisible();
    // Reporta en el local elegido en el portal (ADR 135) y puede cambiarlo: solo a sus dos locales.
    await page.goto('/local/nuevo');
    await expect(page.locator('[data-prueba="local-del-pedido"]')).toContainText('Belgrano');
    await page.locator('[data-prueba="local-del-pedido"]').getByRole('link', { name: 'Cambiar local' }).click();
    await expect(page).toHaveURL(/\/local\/elegir$/);
    await expect(page.getByRole('link', { name: /Palermo/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Belgrano/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Caballito/ })).toHaveCount(0);
  });
  test('al supervisor se le eligen técnicos a cargo y ve lo de ellos (ADR 132)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/personal');
    // Alguien ya tiene técnicos a cargo: aparece la columna.
    await expect(page.getByRole('columnheader', { name: /Técnicos a cargo/ })).toBeVisible();
    await page.getByRole('link', { name: 'Sergio Supervisor', exact: true }).click();
    const campo = page.getByRole('button', { name: /^Técnicos a cargo/ });
    await expect(campo).toBeVisible();
    await expect(elegidasEn(page).last().getByRole('button', { name: 'Quitar Tamara Técnica' })).toBeVisible();
    await elegirEnDesplegable(page, /^Técnicos a cargo/, 'Tomás Técnico');
    await page.getByRole('button', { name: 'Guardar' }).first().click();
    await expect(page).toHaveURL(/guardado=1/);
    await expect(page.getByRole('row', { name: /Sergio Supervisor/ })).toContainText('Tomás Técnico');
    // Tomás arranca con los locales de Sergio.
    await page.goto('/admin/tecnicos/usr-tec');
    await expect(page.getByText('Palermo').first()).toBeVisible();

    // El supervisor ve la OT de su técnica en un local que no es suyo, y su Agenda.
    await page.context().clearCookies();
    await ingresar(page, 'supervisor@demo.gior');
    // Está validada: se ve en la pestaña Todas (ADR 183).
    await page.goto('/admin/ordenes?todas=1');
    await expect(page.getByText('Plancha con encendido intermitente')).toBeVisible();
    await page.goto('/admin/agenda');
    await expect(page.getByRole('heading', { name: 'Agenda', level: 1 })).toBeVisible();

    // Queda como estaba: otras pruebas cuentan con que Tomás no es de Sergio.
    await page.context().clearCookies();
    await ingresar(page);
    await page.goto('/admin/personal');
    await page.getByRole('link', { name: 'Sergio Supervisor', exact: true }).click();
    await elegidasEn(page).last().getByRole('button', { name: 'Quitar Tomás Técnico' }).click();
    await page.getByRole('button', { name: 'Guardar' }).first().click();
    await expect(page).toHaveURL(/guardado=1/);
    await expect(page.getByRole('row', { name: /Sergio Supervisor/ })).not.toContainText('Tomás Técnico');
  });
});
