import { test, type Page } from '@playwright/test';
import { ingresar } from '../e2e/ayudas';

/**
 * Capturas del portal del encargado en celular y computadora (doc 13 §4: capturas por paso para el manual).
 * No controla nada: solo deja las imágenes en `capturas/salida/` (las sube el flujo `capturas.yml`).
 */
const ANCHOS = [
  { nombre: 'celular', width: 390, height: 844 },
  { nombre: 'compu', width: 1366, height: 768 },
] as const;

async function foto(page: Page, ancho: string, nombre: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  await page.screenshot({ path: `capturas/salida/${ancho}/${nombre}.png`, fullPage: true });
}

for (const a of ANCHOS) {
  test(`portal del encargado – ${a.nombre}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: a.width, height: a.height });
    await page.goto('/ingresar');
    await foto(page, a.nombre, '01-ingresar');
    await ingresar(page, 'encargado@demo.gior');
    await foto(page, a.nombre, '02-mi-local');
    await page.goto('/local/nuevo');
    await foto(page, a.nombre, '03-reportar-paso-1');
    const sinEquipo = page.getByRole('radio', { name: 'No sé cuál es' });
    await sinEquipo.locator('xpath=ancestor::label[1]').click();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByLabel('¿Qué pasa?').fill('Gotea la canilla del baño');
    await foto(page, a.nombre, '04-reportar-paso-2');
    await page.goto('/local/tickets/tk-1');
    await foto(page, a.nombre, '05-pedido');
    await page.goto('/local/tickets/tk-5');
    await foto(page, a.nombre, '06-pedido-para-firmar');
    for (const [ruta, nombre] of [
      ['/admin/avisos', '07-avisos'],
      ['/admin/avisos/configurar', '08-mis-avisos'],
      ['/admin/mi-legajo', '09-mi-legajo'],
      ['/admin/ordenes/ot-9', '10-ot-desde-aviso'],
      ['/admin/tickets/tk-1', '11-ticket-desde-aviso'],
      ['/admin', '12-panel'],
    ] as const) {
      await page.goto(ruta);
      await foto(page, a.nombre, nombre);
    }
  });
}
