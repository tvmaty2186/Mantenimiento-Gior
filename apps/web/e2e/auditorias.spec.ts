import { expect, test, type Page } from '@playwright/test';
import { ingresar, irAlMenu, elegirOpcion } from './ayudas';

/** PNG de 1 × 1 px (una foto mínima válida). */
const FOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

/** Crea una auditoría para un técnico y devuelve la dirección de su respuesta. */
async function crearAuditoria(page: Page, tecnico: string, mensaje: string) {
  await page.goto('/admin/auditorias/nueva');
  await page.getByLabel('Mensaje para los técnicos').fill(mensaje);
  await page.getByLabel(tecnico).check();
  await page.getByRole('button', { name: 'Enviar a los técnicos' }).click();
  await expect(page.getByText('Se envió la auditoría a los técnicos.')).toBeVisible();
  await page.getByRole('region', { name: 'Respuestas de los técnicos' }).getByRole('link', { name: tecnico }).click();
  await page.waitForURL('**/admin/auditorias/respuesta/**');
  return new URL(page.url()).pathname;
}

/** Auditorías de herramientas (ADR 041). */
test.describe('Auditorías de herramientas', () => {
  test.use({ geolocation: { latitude: -34.5889, longitude: -58.4305 }, permissions: ['geolocation'] });
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el pañol la manda con plazo de 24 h como mínimo', async ({ page }) => {
    await ingresar(page);
    await irAlMenu(page, 'Materiales', 'Auditorías');
    await expect(page.getByRole('heading', { name: 'Auditorías de herramientas', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Nueva auditoría' }).click();
    await page.getByRole('button', { name: 'Enviar a los técnicos' }).click();
    await expect(page.getByText('Elegí al menos un técnico.')).toBeVisible();
    await page.getByLabel('Todos los técnicos').check();
    await expect(page.getByLabel('Tamara Técnica')).toBeChecked();
    await expect(page.getByLabel('Tomás Técnico')).toBeChecked();
    const enTresHoras = new Date(Date.now() + 3 * 3600_000 - 3 * 3600_000).toISOString().slice(0, 16).replace(/^(\d{4})-(\d{2})-(\d{2})T/, '$3/$2/$1 ');
    await page.getByLabel('Tienen tiempo hasta').fill(enTresHoras);
    await page.getByRole('button', { name: 'Enviar a los técnicos' }).click();
    await expect(page.getByText('El plazo tiene que ser de 24 horas como mínimo.')).toBeVisible();
    const enDosDias = new Date(Date.now() + 48 * 3600_000 - 3 * 3600_000).toISOString().slice(0, 16).replace(/^(\d{4})-(\d{2})-(\d{2})T/, '$3/$2/$1 ');
    await page.getByLabel('Tienen tiempo hasta').fill(enDosDias);
    await page.getByRole('button', { name: 'Enviar a los técnicos' }).click();
    await expect(page.getByText('Se envió la auditoría a los técnicos.')).toBeVisible();
    const respuestas = page.getByRole('region', { name: 'Respuestas de los técnicos' });
    await expect(respuestas.getByRole('link', { name: 'Tamara Técnica' })).toBeVisible();
    await expect(respuestas.getByRole('link', { name: 'Tomás Técnico' })).toBeVisible();
    await expect(page.getByText('0 de 2').first()).toBeVisible();
    // Los dos ya tienen lista de herramientas: es de control.
    await expect(page.getByRole('heading', { name: /Control$/, level: 1 })).toBeVisible();
  });

  test('a la técnica con lista le llega un control: completa, agrega con foto, envía y el pañol revisa', async ({ page }) => {
    const mensaje = `Control ${Math.random().toString(36).slice(2, 7)}`;
    const nombre = `Llave francesa ${Math.random().toString(36).slice(2, 6)}`;
    await ingresar(page);
    await page.goto('/admin/auditorias/nueva');
    await expect(page.getByText('El tipo es automático: inicial si el técnico no tiene lista de herramientas; control si ya la tiene.')).toBeVisible();
    const ruta = await crearAuditoria(page, 'Tamara Técnica', mensaje);

    await page.context().clearCookies();
    await ingresar(page, 'tecnico2@demo.gior');
    await page.goto('/admin/auditorias');
    await expect(page.getByRole('link', { name: `Control · ${mensaje}` })).toBeVisible();
    await page.goto(ruta);
    // Ya tiene lista: viene cargada con sus herramientas.
    await expect(page.getByRole('region', { name: 'Juego de destornilladores aislados' })).toBeVisible();
    const mult = page.getByRole('region', { name: 'Multímetro digital' });
    await expect(mult).toBeVisible();
    await page.getByRole('button', { name: 'Enviar auditoría' }).click();
    await expect(page.getByText('Te faltan herramientas por completar.')).toBeVisible();

    await elegirOpcion(mult.getByLabel('Cómo está'), { label: 'Bien' });
    await elegirOpcion(mult.getByLabel('Dónde está'), { label: 'Perdida' });
    await mult.getByRole('button', { name: 'Guardar herramienta' }).click();
    await expect(mult.getByText('Se guardó la herramienta.')).toBeVisible();
    // Lo demás de su lista (lo declarado y lo que le prestó el pañol): la tiene y está bien.
    for (const herramienta of ['Juego de destornilladores aislados', 'PIN-01 · Pinza amperométrica']) {
      const r = page.getByRole('region', { name: herramienta });
      await elegirOpcion(r.getByLabel('Cómo está'), { label: 'Bien' });
      await elegirOpcion(r.getByLabel('Dónde está'), { label: 'La tengo' });
      await r.getByLabel('Foto nueva').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: FOTO });
      await r.getByRole('button', { name: 'Guardar herramienta' }).click();
      await expect(r.getByText('Se guardó la herramienta.')).toBeVisible();
    }

    await page.getByLabel('Qué herramienta es').fill(nombre);
    await page.getByRole('button', { name: 'Agregar herramienta' }).click();
    const item = page.getByRole('region', { name: nombre });
    await expect(item).toBeVisible();
    await elegirOpcion(item.getByLabel('Cómo está'), { label: 'Bien' });
    await elegirOpcion(item.getByLabel('Dónde está'), { label: 'La tengo' });
    await item.getByRole('button', { name: 'Guardar herramienta' }).click();
    await expect(item.getByText('Sacale una foto a la herramienta.')).toBeVisible();
    await item.getByLabel('Foto nueva').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: FOTO });
    await item.getByRole('button', { name: 'Guardar herramienta' }).click();
    await expect(item.getByText('Se guardó la herramienta.')).toBeVisible();
    await expect(item.getByRole('img', { name: 'Foto nueva' }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Enviar auditoría' }).click();
    await expect(page.getByText('Enviaste la auditoría. El pañol la va a revisar.')).toBeVisible();
    await expect(page.getByRole('link', { name: /^Ver en el mapa/ }).first()).toBeVisible(); // sin coordenadas crudas (ADR 184)
    await expect(page.getByRole('button', { name: 'Guardar herramienta' })).toHaveCount(0);

    await page.context().clearCookies();
    await ingresar(page);
    await page.goto(ruta);
    const revisar = page.getByRole('region', { name: nombre });
    await revisar.getByRole('button', { name: 'Observar' }).click();
    await expect(revisar.getByText('Escribí qué hay que corregir.')).toBeVisible();
    await revisar.getByRole('button', { name: 'Aceptar' }).click();
    await expect(revisar.getByText('Aceptada')).toBeVisible();
  });

  test('el técnico confirma el préstamo que le hizo otro técnico', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await irAlMenu(page, 'Materiales', 'Auditorías');
    const prestamos = page.getByRole('region', { name: 'Préstamos por confirmar' });
    await expect(prestamos.getByText('Juego de destornilladores aislados')).toBeVisible();
    await expect(prestamos.getByText('Te la prestó: Tamara Técnica')).toBeVisible();
    await prestamos.getByRole('button', { name: 'Sí, la tengo' }).click();
    await expect(page.getByRole('region', { name: 'Préstamos por confirmar' })).toHaveCount(0);
    // Su propia auditoría en curso: puede responderla.
    await expect(page.getByRole('link', { name: 'Control · Control de diciembre' })).toBeVisible();
  });

  test('el pañol arma una auditoría programada', async ({ page }) => {
    const nombre = `Control semanal ${Math.random().toString(36).slice(2, 6)}`;
    await ingresar(page);
    await page.goto('/admin/auditorias');
    await page.getByRole('link', { name: 'Auditorías programadas' }).click();
    await expect(page.getByRole('region', { name: 'Control quincenal' })).toBeVisible();
    const nueva = page.getByRole('region', { name: 'Nueva auditoría programada' });
    await nueva.getByLabel('Nombre').fill(nombre);
    await elegirOpcion(nueva.getByLabel('Auditorías por mes'), '4');
    await elegirOpcion(nueva.getByLabel('Desde la hora'), '8');
    await elegirOpcion(nueva.getByLabel('Hasta la hora'), '10');
    await nueva.getByRole('button', { name: 'Guardar programa' }).click();
    await expect(page.getByText('Se guardó la auditoría programada.')).toBeVisible();
    const programa = page.getByRole('region', { name: nombre });
    await expect(programa.getByText('08:00 a 10:00')).toBeVisible();
    await expect(programa.locator('dd').getByText('Todos los técnicos')).toBeVisible();
  });

  test('el pañol ve las diferencias de la auditoría', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/auditorias/aud-ctl');
    const dif = page.getByRole('region', { name: 'Diferencias' });
    const fila = (texto: string) => dif.getByRole('row').filter({ hasText: texto });
    await expect(fila('Multímetro digital').getByText('Perdida')).toBeVisible();
    await expect(fila('PIN-01 · Pinza amperométrica').getByText('Dañada')).toBeVisible();
    await expect(fila('Linterna frontal').getByText('Agregada')).toBeVisible();
    await expect(fila('Tomás Técnico').getByText('Sin responder')).toBeVisible();
    await page.goto('/admin/auditorias/aud-ini');
    const ini = page.getByRole('region', { name: 'Diferencias' }).getByRole('row').filter({ hasText: 'Escalera chica de aluminio' });
    await expect(ini.getByText('Observada')).toBeVisible();
    await expect(ini.getByText('Es del local Palermo, no tuya. No la cargues.')).toBeVisible();
  });

  test('sin permiso no se entra', async ({ page }) => {
    // El encargado ni entra al panel: vuelve a su portal (ADR 134).
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/auditorias');
    await expect(page).toHaveURL(/\/local$/);
    await page.context().clearCookies();
    await ingresar(page, 'tecnico@demo.gior');
    const r2 = await page.goto('/admin/auditorias/nueva');
    expect(r2?.status()).toBe(404);
  });
});
