import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** Mes "AAAA-MM" dentro de `n` meses (en hora de Argentina), y el día 3 en dd/mm/aaaa. */
function mesMas(n: number) {
  const hoy = new Date(Date.now() - 3 * 3600_000);
  const d = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + n, 3));
  const mes = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  return { mes, dia3: `03/${mes.slice(5)}/${mes.slice(0, 4)}` };
}

test.describe('Planilla mensual de turnos (ADR 092)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('la vista mensual es la de siempre y se cargan fichas tocando los días', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/turnos');
    await expect(page.getByRole('link', { name: 'Mensual' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('rowheader', { name: 'Tomás Técnico' })).toBeVisible();

    const { mes, dia3 } = mesMas(2);
    await page.goto(`/admin/turnos?mes=${mes}`);
    const paleta = page.getByRole('group', { name: 'Fichas de turno' });
    await paleta.getByRole('button', { name: /Noche/ }).click();
    await expect(paleta.getByRole('button', { name: /Noche/ })).toHaveAttribute('aria-pressed', 'true');

    const celda = (estado: string | RegExp) => page.getByRole('button', { name: `Tamara Técnica, ${dia3}: ${estado}` });
    await celda('vacío').click();
    await expect(celda('Noche (17:00 a 01:00)')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.reload();
    await expect(celda('Noche (17:00 a 01:00)')).toBeVisible();

    // Otra ficha pisa la anterior; la misma ficha de nuevo deja el día vacío.
    await paleta.getByRole('button', { name: /Franco/ }).click();
    await celda('Noche (17:00 a 01:00)').click();
    await expect(celda('Franco (Todo el día)')).toBeVisible();
    await celda('Franco (Todo el día)').click();
    await expect(celda('vacío')).toBeVisible();

    // "Borrar" vacía cualquier día.
    await paleta.getByRole('button', { name: /Vacaciones/ }).click();
    await celda('vacío').click();
    await expect(celda('Vacaciones (Todo el día)')).toBeVisible();
    await paleta.getByRole('button', { name: 'Borrar' }).click();
    await celda('Vacaciones (Todo el día)').click();
    await expect(celda('vacío')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.reload();
    await expect(celda('vacío')).toBeVisible();
  });

  test('los cambios quedan en borrador hasta tocar Publicar turnos (ADR 147)', async ({ page }) => {
    await ingresar(page);
    const { mes, dia3 } = mesMas(4);
    await page.goto(`/admin/turnos?mes=${mes}`);
    await page.getByRole('group', { name: 'Fichas de turno' }).getByRole('button', { name: /Noche/ }).click();
    await page.getByRole('button', { name: `Tamara Técnica, ${dia3}: vacío` }).click();
    await expect(page.getByRole('button', { name: `Tamara Técnica, ${dia3}: Noche (17:00 a 01:00)` })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.reload();
    await expect(page.getByText(/Hay \d+ cambios? sin publicar/)).toBeVisible();
    await expect(page.getByText('Los técnicos no lo ven hasta que publiques. A quien le cambió algo le llega un aviso.')).toBeVisible();
    await page.getByRole('button', { name: 'Publicar turnos' }).click();
    await expect(page.getByText(/^Listo\. Se publicaron los turnos/)).toBeVisible();
    await expect(page.getByText(/Los técnicos ven todos los turnos\. Publicado el .* por Ana/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publicar turnos' })).toHaveCount(0);
  });

  test('sin ficha elegida un clic no cambia nada, y un cambio se deshace (ADR 103)', async ({ page }) => {
    await ingresar(page);
    const { mes, dia3 } = mesMas(3);
    await page.goto(`/admin/turnos?mes=${mes}`);
    const paleta = page.getByRole('group', { name: 'Fichas de turno' });
    await expect(paleta.getByRole('button', { pressed: true })).toHaveCount(0);
    const celda = (estado: string) => page.getByRole('button', { name: `Tamara Técnica, ${dia3}: ${estado}` });
    await celda('vacío').click();
    await expect(page.getByText('Primero elegí arriba qué turno poner.')).toBeVisible();
    await expect(celda('vacío')).toBeVisible();

    await paleta.getByRole('button', { name: /Noche/ }).click();
    await celda('vacío').click();
    await expect(celda('Noche (17:00 a 01:00)')).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: `Cambiaste el turno de Tamara Técnica, ${dia3}.` })).toBeVisible();
    await page.getByRole('button', { name: 'Deshacer' }).click();
    await expect(celda('vacío')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.reload();
    await expect(celda('vacío')).toBeVisible();
  });

  test('crear una ficha nueva y usarla en la planilla', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/turnos');
    await page.getByRole('link', { name: 'Fichas' }).click();
    await expect(page.getByRole('heading', { name: 'Fichas de turno' })).toBeVisible();
    await expect(page.getByRole('row', { name: /Falta sin aviso/ })).toBeVisible();
    await page.getByRole('link', { name: 'Nueva ficha' }).click();
    const nombre = `Tarde ${Date.now() % 10000}`;
    await page.getByLabel('Nombre', { exact: true }).fill(nombre);
    await page.getByLabel(/^Sigla/).fill('t');
    await page.getByLabel('Desde').fill('13:00');
    await page.getByLabel('Hasta').fill('21:00');
    await page.getByRole('button', { name: 'Guardar ficha' }).click();
    await expect(page.getByText('La ficha se guardó.')).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(nombre) })).toContainText('13:00 a 21:00');

    await page.getByRole('link', { name: 'Turnos y guardias' }).first().click();
    await expect(page.getByRole('group', { name: 'Fichas de turno' }).getByRole('button', { name: new RegExp(nombre) })).toBeVisible();
  });
});

test.describe('Planilla de turnos: inmovilizada y con autofiltro (pedido del 21/12)', () => {
  test('arriba queda fijo y la columna Técnico se ordena y se filtra', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 560 });
    await ingresar(page);
    await page.goto('/admin/turnos');
    await page.evaluate(() => localStorage.removeItem('gior.turnos.planilla.tecnicos'));
    await page.reload();
    const arriba = page.locator('[data-prueba="planilla-arriba"]');
    await page.mouse.wheel(0, 3000);
    await expect(arriba.getByRole('heading', { level: 2 })).toBeInViewport();
    await expect(arriba.getByRole('group', { name: 'Fichas de turno' })).toBeInViewport();

    const filas = page.getByRole('table').getByRole('rowheader');
    await page.getByRole('button', { name: 'Técnico', exact: true }).click();
    await page.getByRole('button', { name: 'Técnico', exact: true }).click();
    await expect(filas.first()).toHaveText('Tomás Técnico');

    await page.getByRole('button', { name: 'Autofiltro de Técnico' }).click();
    const menu = page.getByRole('dialog', { name: 'Autofiltro de Técnico' });
    await menu.getByText('Más opciones').click();
    await menu.getByLabel('Contiene').fill('Tamara');
    await menu.getByRole('button', { name: 'Aplicar' }).click();
    await expect(filas).toHaveCount(1);
    await expect(filas.first()).toHaveText('Tamara Técnica');
    // Queda guardado al volver.
    await page.reload();
    await expect(filas).toHaveCount(1);
    await page.evaluate(() => localStorage.removeItem('gior.turnos.planilla.tecnicos'));
  });
});
