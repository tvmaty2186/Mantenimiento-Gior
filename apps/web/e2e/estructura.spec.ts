import { expect, test } from '@playwright/test';
import { abrirHistorial, elegirEnDesplegable, ingresar } from './ayudas';

test.describe('Locales y equipos', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('crear un local con ubicación: queda validada', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/locales');
    await page.getByRole('link', { name: 'Nuevo local' }).click();
    await page.getByLabel('Nombre', { exact: true }).fill('Local de prueba Núñez');
    await page.getByLabel(/Código/).fill('NUN');
    await page.getByLabel(/Latitud/).fill('-34,5450');
    await page.getByLabel(/Longitud/).fill('-58.4600');
    await page.getByRole('button', { name: 'Guardar local' }).click();

    await expect(page).toHaveURL(/\/admin\/locales\/loc-.+\?creado=1/);
    await expect(page.getByRole('heading', { level: 1, name: 'Local de prueba Núñez' })).toBeVisible();
    // La ficha abre en Equipos (ADR 184); la ubicación está en "Datos y ubicación".
    await page.getByRole('link', { name: 'Datos y ubicación' }).click();
    await expect(page.getByText('Validada').first()).toBeVisible();
    await page.goto('/admin/locales');
    await expect(page.getByRole('link', { name: 'Local de prueba Núñez', exact: true })).toBeVisible();
  });

  test('latitud sin longitud muestra el error en el campo y no borra lo escrito', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/locales/nuevo');
    await page.getByLabel('Nombre', { exact: true }).fill('Local incompleto');
    await page.getByLabel(/Latitud/).fill('-34.6');
    await page.getByRole('button', { name: 'Guardar local' }).click();
    await expect(page.getByText('Completá latitud y longitud, o dejá las dos vacías.')).toBeVisible();
    await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue('Local incompleto');
  });

  test('marca, localidad, razón social y CUIT del local (ADR 085)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/locales/nuevo');
    await page.getByLabel('Nombre', { exact: true }).fill('Parrilla Sur Olivos');
    await page.getByLabel(/^Marca/).fill('Parrilla Sur');
    await page.getByLabel(/^Localidad/).fill('Vicente López');
    // Una razón social ya cargada en otro local completa sola el CUIT.
    await page.getByLabel(/^Razón social/).fill('Sur Gastronómica SA');
    await expect(page.getByLabel(/^CUIT/)).toHaveValue('30-71234567-1');
    await page.getByLabel(/^CUIT/).fill('30-71234567-2');
    await page.getByRole('button', { name: 'Guardar local' }).click();
    await expect(page.getByText('El CUIT no es válido: son 11 números y el último es el verificador.')).toBeVisible();
    await page.getByLabel(/^CUIT/).fill('30712345671');
    await page.getByRole('button', { name: 'Guardar local' }).click();
    await expect(page).toHaveURL(/\/admin\/locales\/loc-.+\?creado=1/);
    await expect(page.getByText('Vicente López · Sur Gastronómica SA')).toBeVisible();
  });

  test('validar una ubicación provisoria', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/locales/loc-belgrano?ver=datos');
    await page.getByRole('button', { name: 'Validar ubicación' }).click();
    await expect(page.getByText('La ubicación quedó validada.')).toBeVisible();
  });

  test('crear un equipo desde el local: recibe código automático', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/locales/loc-caballito');
    await page.getByRole('link', { name: 'Agregar equipo' }).click();
    await expect(page.locator('input[name="localId"]')).toHaveValue('loc-caballito');
    await page.getByLabel('Nombre', { exact: true }).fill('Campana extractora');
    await elegirEnDesplegable(page, /Especialidad/, 'Cocción');
    await page.getByRole('button', { name: 'Guardar equipo' }).click();

    await expect(page).toHaveURL(/\/admin\/equipos\/eq-.+\?creado=1/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^EQ-\d{6} · Campana extractora$/);
  });

  test('trasladar un equipo deja el historial', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/equipos/eq-emp-demo-1-4?ver=trasladar');
    await elegirEnDesplegable(page, 'Local de destino', 'Recoleta Shopping Gastronómico Patio Norte');
    await page.getByLabel('Motivo').fill('Se necesita en el patio de comidas');
    await page.getByRole('button', { name: 'Trasladar' }).click();
    await expect(page.getByText('El equipo se trasladó.')).toBeVisible();
    await abrirHistorial(page, 'Historial de traslados');
    await expect(page.getByText(/Palermo Soho → Recoleta/)).toBeVisible();
    await expect(page.getByText('Se necesita en el patio de comidas')).toBeVisible();
  });

  test('el QR del equipo abre su ficha', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/equipos/eq-emp-demo-1-2/etiqueta');
    await expect(page.getByRole('img', { name: /Código QR del equipo EQ-000002/ })).toBeVisible();
    const respuesta = await page.goto('/e/eqempdemo12000000000000000000000');
    expect(respuesta?.ok()).toBeTruthy();
    await expect(page).toHaveURL(/\/admin\/equipos\/eq-emp-demo-1-2$/);
  });

  test('la encargada ve solo su local y sus equipos', async ({ page }) => {
    // Lo ve en su portal (ADR 128): Mis equipos solo trae los de Palermo.
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/equipos');
    await expect(page.getByRole('main').getByText('Cámara frigorífica')).toBeVisible();
    await expect(page.getByRole('main').getByText('Cámara de congelados')).toHaveCount(0);
    // El panel de locales y equipos no lo abre: vuelve a su portal (ADR 134).
    for (const ruta of ['/admin/locales', '/admin/equipos', '/admin/locales/loc-belgrano', '/admin/areas']) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/local$/);
    }
  });

  test('crear un área nueva', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/areas');
    await page.getByLabel('Nombre', { exact: true }).fill('Climatización');
    await page.getByRole('button', { name: 'Crear' }).click();
    await expect(page.getByText('La especialidad se creó.')).toBeVisible();
    await expect(page.getByText('Climatización', { exact: true })).toBeVisible();
  });
});
