import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** Para qué se usa cada formulario y sugerencias al armar OTs y planes (ADR 051). */
test.describe('Formularios: para qué se usan', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('un formulario nuevo se marca para freidoras y se sugiere en la OT', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/formularios');
    await page.getByRole('link', { name: 'Nuevo formulario' }).click();
    await page.getByLabel('Nombre', { exact: true }).fill('Limpieza de freidora');
    await page.getByRole('button', { name: 'Crear formulario' }).click();
    await expect(page).toHaveURL(/\/admin\/formularios\/frm-.+/);

    await page.getByLabel('Para qué se usa').selectOption({ label: 'Tipos de equipo' });
    // Sin tipo elegido no deja guardar.
    await page.getByRole('button', { name: 'Guardar borrador' }).click();
    await expect(page.getByText('Elegí al menos un tipo de equipo.')).toBeVisible();
    await page.getByRole('checkbox', { name: 'Freidora', exact: true }).check();
    await page.getByRole('button', { name: 'Agregar pregunta' }).last().click();
    await page.getByRole('button', { name: 'Sí / No', exact: true }).click();
    await page.getByLabel('Pregunta', { exact: true }).fill('¿Se cambió el aceite?');
    await page.getByRole('button', { name: 'Listo: ¿Se cambió el aceite?' }).click();
    await page.getByRole('button', { name: 'Guardar borrador' }).click();
    await expect(page.getByRole('button', { name: 'Publicar' })).toBeEnabled();
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByText('Se publicó la versión 1.')).toBeVisible();

    await page.goto('/admin/formularios');
    await expect(page.getByRole('row', { name: /Limpieza de freidora/ }).getByText('Tipos de equipo: Freidora')).toBeVisible();

    // Nueva OT en Palermo: al elegir la freidora, el formulario aparece primero como sugerido.
    await page.goto('/admin/ordenes/nueva');
    await page.getByLabel('Local', { exact: true }).selectOption({ label: 'Palermo Soho' });
    await page.getByRole('checkbox', { name: /Freidora doble/ }).check();
    const sugeridos = page.getByRole('group', { name: 'Sugeridos' });
    await expect(sugeridos.getByRole('checkbox', { name: 'Limpieza de freidora' })).toBeVisible();
    await expect(sugeridos.getByRole('checkbox', { name: 'Revisión de termotanque' })).toHaveCount(0);
    await sugeridos.getByRole('checkbox', { name: 'Limpieza de freidora' }).check();
    // Al sacar el equipo deja de sugerirlo pero queda tildado.
    await page.getByRole('checkbox', { name: /Freidora doble/ }).uncheck();
    await expect(page.getByRole('group', { name: 'Sugeridos' })).toHaveCount(0);
    await expect(page.getByRole('checkbox', { name: 'Limpieza de freidora' })).toBeChecked();
  });

  test('en el plan, el formulario del equipo elegido aparece en Sugeridos', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/planes/nuevo');
    await page.getByLabel('Local', { exact: true }).selectOption({ label: 'Belgrano' });
    await page.getByLabel(/^Equipo/).selectOption({ label: 'Termotanque' });
    const sugeridos = page.locator('optgroup[label="Sugeridos"] option');
    await expect(sugeridos).toHaveText(['Revisión de termotanque']);
    await page.getByLabel(/^Formulario/).selectOption({ label: 'Revisión de termotanque' });
    await expect(page.getByLabel(/^Formulario/)).toHaveValue('frm-termo');
  });

  test('la ficha del formulario muestra dónde se usa', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/formularios/frm-termo');
    const donde = page.getByRole('region', { name: 'Dónde se usa' });
    await expect(donde.getByRole('heading', { name: /^Planes preventivos \(\d+\)$/ })).toBeVisible();
    await donde.locator('a[href^="/admin/planes/"]').first().click();
    await expect(page).toHaveURL(/\/admin\/planes\/plan-/);

    await page.goto('/admin/formularios/frm-visita');
    await expect(
      page.getByRole('region', { name: 'Dónde se usa' }).getByText('Todavía no está en ningún plan ni en OTs sin terminar.'),
    ).toBeVisible();
  });
});
