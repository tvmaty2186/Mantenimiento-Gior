import { expect, test, type Page } from '@playwright/test';
import { completarNuevaOt, ingresar, elegirEnDesplegable } from './ayudas';

/** Cada persona elige sus avisos (ADR 030). */
async function crearOt(page: Page, titulo: string) {
  await ingresar(page);
  await page.goto('/admin/ordenes/nueva');
  await elegirEnDesplegable(page, 'Local', 'Palermo Soho');
  await page.getByLabel('Título', { exact: true }).fill(titulo);
  await completarNuevaOt(page);
  await page.getByRole('button', { name: 'Crear OT' }).click();
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(titulo) })).toBeVisible();
}

/** Mis avisos se guarda solo al tocar (ADR 182): no hay botón Guardar. */
async function elegir(page: Page, aviso: string, activo: boolean) {
  await page.goto('/admin/avisos/configurar');
  const casilla = page.getByLabel(aviso, { exact: true });
  if (activo) await casilla.check();
  else await casilla.uncheck();
  await expect(page.getByRole('status').getByText('Guardado')).toBeVisible();
}

test.describe('Mis avisos', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('a cada uno le muestra sus avisos y respeta lo que elige', async ({ page }) => {
    // Encargado: sus pedidos y su local, en sus palabras (ADR 182); no los de técnico.
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/avisos');
    await page.getByRole('link', { name: 'Mis avisos' }).click();
    await expect(page.getByRole('heading', { name: 'Mis avisos', level: 1 })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Mi local' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Mis pedidos' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Mis tareas' })).toHaveCount(0);
    await expect(page.getByLabel('Arman un trabajo para mi local')).toBeChecked();
    await expect(page.getByText('Si ves toda la empresa')).toHaveCount(0);

    // Le llega el trabajo nuevo de su local: un solo aviso aunque también le asignen técnico.
    await crearOt(page, 'Aviso al encargado');
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/avisos');
    const tarjetas = page.getByRole('listitem').filter({ hasText: 'Aviso al encargado' });
    await expect(tarjetas).toHaveCount(1);
    await expect(tarjetas.getByRole('link', { name: /^(Trabajo nuevo|Asignamos a .+): Aviso al encargado$/ })).toBeVisible();
    await expect(tarjetas.getByText(/^OT-\d{6}$/)).toBeVisible();
    await expect(tarjetas.getByRole('link', { name: /^Ver pedido: / })).toBeVisible();

    // La apaga: ya no le llega.
    await elegir(page, 'Arman un trabajo para mi local', false);
    await crearOt(page, 'Sin aviso al encargado');
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/avisos');
    await expect(page.getByRole('listitem').filter({ hasText: 'Trabajo nuevo: Sin aviso al encargado' })).toHaveCount(0);
    await elegir(page, 'Arman un trabajo para mi local', true);

    // Gerencia: ve toda la empresa, "mi local" viene apagado y lo puede prender. No ve los del técnico (ADR 182).
    await ingresar(page);
    await page.goto('/admin/avisos/configurar');
    await expect(page.getByRole('group', { name: 'Mis tareas' })).toHaveCount(0);
    await expect(page.getByLabel('Me suman a una cuadrilla')).toHaveCount(0);
    await expect(page.getByLabel('Urgencia en mi local')).not.toBeChecked();
    await expect(page.getByLabel('Hay una urgencia para asignar')).toBeChecked();

    // Técnico: sus tareas y sus entregas.
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/avisos/configurar');
    await expect(page.getByRole('group', { name: 'Mis tareas' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Herramientas y entregas' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Pañol y stock' })).toHaveCount(0);
    // La OT asignada no se puede apagar (ADR 130).
    await expect(page.getByLabel('Me asignan una OT')).toBeChecked();
    await expect(page.getByLabel('Me asignan una OT')).toBeDisabled();
    await expect(page.getByLabel('Me asignan una urgencia')).toBeDisabled();
    await expect(page.getByText('Siempre activo: no se puede apagar.').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Guardar' })).toHaveCount(0);
    await page.getByLabel('Cancelan una OT mía').uncheck();
    await expect(page.getByRole('status').getByText('Guardado')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Cancelan una OT mía')).not.toBeChecked();
    await expect(page.getByLabel('Me asignan una OT')).toBeChecked();
  });
});
