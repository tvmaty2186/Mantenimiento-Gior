import { expect, test } from '@playwright/test';
import { esperarSinProblemas, ingresar } from './ayudas';

test.describe('Etiquetas QR compradas (ya impresas)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('asignar una etiqueta escaneada y abrir el equipo con ella', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/equipos/eq-emp-demo-1-9?ver=etiqueta');
    // Un lector de QR escribe el contenido y termina con Enter.
    await page.getByLabel('Código de la etiqueta').fill('https://otra-imprenta.com/e/000777');
    await page.getByLabel('Código de la etiqueta').press('Enter');
    await expect(page.getByText('La etiqueta quedó asignada al equipo.')).toBeVisible();
    await expect(page.getByText('000777', { exact: true })).toBeVisible();

    await page.goto('/e/000777');
    await expect(page).toHaveURL(/\/admin\/equipos\/eq-emp-demo-1-9$/);
  });

  test('una etiqueta en uso o inválida no se asigna', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/equipos/eq-emp-demo-1-10?ver=etiqueta');
    await page.getByLabel('Código de la etiqueta').fill('000777');
    await page.getByRole('button', { name: 'Asignar etiqueta' }).click();
    await expect(page.getByText('Esa etiqueta ya está en uso en otro equipo. Usá otra.')).toBeVisible();

    await page.getByLabel('Código de la etiqueta').fill('no sirve');
    await page.getByRole('button', { name: 'Asignar etiqueta' }).click();
    await expect(page.getByText(/Ese código no sirve como etiqueta/)).toBeVisible();
    await expect(page.getByLabel('Código de la etiqueta')).toHaveValue('no sirve');
  });

  test('crear un equipo con una etiqueta del rollo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/equipos/nuevo?local=loc-caballito');
    await page.getByLabel('Nombre', { exact: true }).fill('Extractor de campana');
    const etiqueta = page.getByLabel(/Etiqueta QR ya impresa/);
    await etiqueta.fill('ROLLO-0001');
    await etiqueta.press('Enter'); // no tiene que enviar el formulario
    await expect(page).toHaveURL(/\/admin\/equipos\/nuevo/);
    await page.getByRole('button', { name: 'Guardar equipo' }).click();
    await expect(page.getByText('El equipo se guardó.')).toBeVisible();
    const url = page.url();
    await page.getByRole('link', { name: /^Etiqueta QR/ }).click(); // pestaña (ADR 184)
    await expect(page.getByText('Etiqueta asignada: ROLLO-0001')).toBeVisible();
    await page.goto('/e/ROLLO-0001');
    await expect(page).toHaveURL(url.replace(/\?.*$/, ''));
  });

  test('sección de etiqueta: diseño en celular', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await ingresar(page);
    await page.goto('/admin/equipos/eq-emp-demo-1-5?ver=etiqueta');
    await page.getByRole('button', { name: 'Escanear QR' }).click();
    await expect(page.getByText(/no lee QR con la cámara|No se pudo abrir la cámara|Apuntá la cámara/)).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await esperarSinProblemas(page, 'Etiqueta en celular');
  });

  test('la hoja de etiquetas del local trae un QR por equipo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/locales/loc-palermo');
    await page.getByRole('link', { name: 'Imprimir etiquetas' }).click();
    await expect(page).toHaveURL(/\/admin\/equipos\/etiquetas\?local=loc-palermo/);
    await expect(page.getByRole('heading', { name: 'Etiquetas QR', level: 1 })).toBeVisible();
    const hoja = page.getByRole('list', { name: 'Etiquetas QR' });
    await expect(hoja.getByRole('listitem').first()).toContainText('Palermo');
    // Una imagen con nombre por etiqueta (el dibujo del QR que va adentro no cuenta).
    expect(await hoja.getByRole('img', { name: /Código QR del equipo/ }).count()).toBe(await hoja.getByRole('listitem').count());
    await expect(page.getByRole('button', { name: 'Imprimir' })).toBeVisible();
  });

  test('las herramientas tienen su hoja de etiquetas, y cada ficha la suya', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/herramientas');
    await page.getByRole('link', { name: 'Imprimir etiquetas' }).click();
    await expect(page.getByRole('heading', { name: 'Etiquetas de herramientas', level: 1 })).toBeVisible();
    const hoja = page.getByRole('list', { name: 'Etiquetas de herramientas' });
    await expect(hoja.getByText('TAL-01')).toBeVisible();
    expect(await hoja.getByRole('img', { name: /Código QR de la herramienta/ }).count()).toBe(await hoja.getByRole('listitem').count());

    await page.goto('/admin/herramientas/her-taladro');
    await page.getByRole('link', { name: 'Imprimir etiqueta QR' }).click();
    await expect(page).toHaveURL(/\/admin\/herramientas\/etiquetas\?id=her-taladro/);
    await expect(page.getByRole('list', { name: 'Etiquetas de herramientas' }).getByRole('listitem')).toHaveCount(1);
  });
});
