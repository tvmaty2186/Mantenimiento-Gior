import { expect, test, type Page } from '@playwright/test';
import { elegirEnDesplegable, firmar, ingresar, elegirOpcion } from './ayudas';

/** El pañol registra una entrega en mano a Tomás y devuelve su dirección. */
async function entregarEnMano(page: Page, que: string) {
  await ingresar(page);
  await page.goto('/admin/entregas/nueva');
  await expect(page.getByLabel('En mano: firma en su app')).toBeChecked();
  await expect(page.getByRole('button', { name: 'Dónde retira', exact: true })).toHaveCount(0);
  await elegirEnDesplegable(page, 'Técnico', 'Tomás Técnico');
  await page.getByLabel(/^Descripción/).fill(que);
  await elegirOpcion(page.getByLabel('Categoría'), { label: 'EPP' });
  await page.getByRole('button', { name: 'Entregar ahora' }).click();
  await expect(page.getByText('Listo. Le avisamos al técnico para que confirme y firme en su app.')).toBeVisible();
  await expect(page.getByText('Por confirmar')).toBeVisible();
  await expect(page.getByText('En mano', { exact: true })).toBeVisible();
  return page.url().replace(/\?.*$/, '');
}

test.describe('Entregas en mano con confirmación del técnico (ADR 083)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el pañol entrega, al técnico le llega el aviso y confirma con su firma', async ({ page }) => {
    const url = await entregarEnMano(page, 'Zapatos de seguridad');

    await ingresar(page, 'tecnico@demo.gior');
    await page.getByRole('link', { name: /^Avisos: \d+ sin leer/ }).click();
    await page.getByRole('link', { name: /Ana Administradora te entregó: 1 u Zapatos de seguridad/ }).first().click();
    await expect(page).toHaveURL(url);
    const confirmar = page.getByRole('region', { name: 'Confirmá que lo recibiste' });
    await confirmar.getByRole('button', { name: 'Confirmar y firmar' }).click();
    await expect(page.getByText('Falta tu firma.')).toBeVisible();
    await firmar(page, confirmar.getByRole('img', { name: 'Firma' }));
    await confirmar.getByRole('button', { name: 'Confirmar y firmar' }).click();
    await expect(page.getByText('Listo. Quedó firmado que lo recibiste.')).toBeVisible();
    await expect(page.getByText('Entregada', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Recepción firmada' }).getByText('Ana Administradora')).toBeVisible();

    // A quien entregó le llega que el técnico confirmó.
    await ingresar(page);
    await page.getByRole('link', { name: /^Avisos: \d+ sin leer/ }).click();
    // Que la recibió es para saber, no pide nada (ADR 158).
    await page.getByRole('link', { name: /^Para enterarte/ }).click();
    await expect(page.getByRole('link', { name: /Tomás Técnico recibió la entrega/ }).first()).toBeVisible();
  });

  test('si no lo recibió, lo dice y la entrega se cancela', async ({ page }) => {
    const url = await entregarEnMano(page, 'Guantes de cuero');
    // Quien entrega no puede firmar por el técnico: espera su confirmación.
    await expect(page.getByText('Esperando que el técnico confirme y firme en su app.')).toHaveCount(0);
    await page.goto(url);
    await expect(page.getByText('Esperando que el técnico confirme y firme en su app.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmar y firmar' })).toHaveCount(0);

    await ingresar(page, 'tecnico@demo.gior');
    await page.goto(url);
    await page.getByText('No lo recibí').click();
    await page.getByRole('button', { name: 'Avisar que no llegó' }).click();
    await expect(page.getByText('Contá qué pasó.')).toBeVisible();
    await page.getByLabel('Qué pasó').fill('No me dieron nada');
    await page.getByRole('button', { name: 'Avisar que no llegó' }).click();
    await expect(page.getByText('Listo. Le avisamos al pañol que no lo recibiste.')).toBeVisible();
    await expect(page.getByText('El técnico no la recibió: No me dieron nada')).toBeVisible();
  });

  test('con control de stock, sin elegir depósito sale del que tenga, aunque no figure (ADR 169)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/entregas/nueva');
    await elegirEnDesplegable(page, 'Técnico', 'Tamara Técnica');
    await expect(page.getByLabel('Sale del depósito')).toHaveCount(0);
    await elegirEnDesplegable(page, /^Artículo 1/, 'BUR-01 · Burlete de cámara');
    await expect(page.getByText('Si no elegís, sale del que tenga.')).toBeVisible();
    await page.getByLabel(/^Cantidad/).fill('9999');
    await page.getByRole('button', { name: 'Entregar ahora' }).click();
    await expect(page.getByText('Listo. Le avisamos al técnico para que confirme y firme en su app.')).toBeVisible();
    // Se deshace para no dejar el depósito en negativo en las demás pruebas.
    await page.goto('/admin/solicitudes?ver=firmar');
    await page.getByRole('listitem').filter({ hasText: 'Tamara Técnica' }).filter({ hasText: /9\.999/ }).getByRole('button', { name: 'Deshacer' }).click();
    await expect(page.getByText(/9\.999/)).toHaveCount(0);
  });

  test('al elegir el artículo se borra el cartel "Elegí un artículo o escribí qué es" (informe 19/12)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/entregas/nueva');
    await elegirEnDesplegable(page, 'Técnico', 'Tamara Técnica');
    await page.getByRole('button', { name: 'Entregar ahora' }).click();
    await expect(page.getByText('Elegí un artículo o escribí qué es.')).toBeVisible();
    await elegirEnDesplegable(page, /^Artículo 1/, 'BUR-01 · Burlete de cámara');
    await expect(page.getByText('Elegí un artículo o escribí qué es.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Entregar ahora' }).click();
    await expect(page.getByText('Por confirmar')).toBeVisible();
    await expect(page.getByText('Elegí un artículo o escribí qué es.')).toHaveCount(0);
  });

  test('sin control de stock la pantalla es la lista de artículos', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/mi-empresa');
    const control = page.getByRole('region', { name: 'Control de stock' });
    await expect(control.getByLabel('Llevo el control de stock')).toBeChecked();
    await control.getByLabel('Llevo el control de stock').uncheck();
    await control.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Listo. Guardamos el control de stock.')).toBeVisible();

    await page.goto('/admin/stock');
    await expect(page.getByRole('heading', { name: 'Artículos', level: 1 })).toBeVisible();
    await expect(page.getByText(/artículos? sin stock/)).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Registrar movimiento' })).toHaveCount(0);
    await expect(page.getByRole('columnheader', { name: 'Stock total' })).toHaveCount(0);

    // Se vuelve a activar (las demás pruebas usan el stock).
    await page.goto('/admin/mi-empresa');
    await control.getByLabel('Llevo el control de stock').check();
    await control.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Listo. Guardamos el control de stock.')).toBeVisible();
    await page.goto('/admin/stock');
    await expect(page.getByRole('heading', { name: 'Stock', level: 1 })).toBeVisible();
  });
});
