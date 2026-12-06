import { expect, test } from '@playwright/test';
import { ANCHOS, controlarAccesibilidad, elegidasEn, elegirEnDesplegable, esperarSinProblemas, ingresar } from './ayudas';

/** Listas desplegables (ADR 058): buscar, elegir varias, crear desde la lista, Sugeridos / Otros con motivo. */
test.describe('Desplegables', () => {
  test('ficha del técnico: crear una especialidad desde la lista y queda elegida', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/tecnicos/usr-tec2');
    await page.getByRole('button', { name: 'Especialidades', exact: true }).click();
    await page.getByRole('combobox', { name: 'Buscar' }).fill('plomeria');
    await expect(page.getByText('No hay opciones con ese nombre.')).toBeVisible();
    await page.getByRole('button', { name: 'Nueva especialidad' }).click();

    const ventana = page.getByRole('dialog', { name: 'Nueva especialidad' });
    await ventana.getByLabel('Nombre', { exact: true }).fill('Plomería');
    await ventana.getByRole('button', { name: 'Crear' }).click();
    await expect(ventana).toBeHidden();
    await expect(page.getByText('Se creó la especialidad y quedó elegida.')).toBeVisible();
    await expect(elegidasEn(page).first()).toContainText('Plomería');

    await page.getByRole('button', { name: 'Guardar técnico' }).click();
    await expect(page.getByText('Las especialidades y los locales se guardaron.')).toBeVisible();
    await page.reload();
    await expect(elegidasEn(page).first()).toContainText('Plomería');

    // Quitar con la ✕ de la etiqueta.
    await page.getByRole('button', { name: 'Quitar Plomería' }).click();
    await expect(elegidasEn(page).first()).not.toContainText('Plomería');
  });

  test('Nueva OT: crear un equipo desde la lista y volver con todo lo cargado', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/ordenes/nueva');
    await elegirEnDesplegable(page, 'Local', 'Belgrano');
    await page.getByLabel('Título', { exact: true }).fill('Revisar la heladera nueva');
    await page.getByLabel('Prioridad').selectOption('alta');
    await elegirEnDesplegable(page, 'Área (opcional)', 'Refrigeración');

    // Los equipos son solo los del local elegido (filtro estricto) y abajo está "+ Nuevo equipo".
    await page.getByRole('button', { name: 'Equipos', exact: true }).click();
    await expect(page.getByRole('option', { name: /Horno convector/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Nuevo equipo' }).click();

    // La planilla del equipo viene con el local de la OT.
    await expect(page).toHaveURL(/\/admin\/equipos\/nuevo\?/);
    await expect(page.getByLabel('Local', { exact: true })).toHaveValue('loc-belgrano');
    await page.getByLabel('Nombre', { exact: true }).fill('Heladera exhibidora');
    await page.getByRole('button', { name: 'Guardar y volver' }).click();

    // De vuelta en la OT: lo cargado sigue y el equipo nuevo quedó elegido.
    await expect(page).toHaveURL(/\/admin\/ordenes\/nueva/);
    await expect(page.getByRole('button', { name: 'Local', exact: true })).toHaveText('Belgrano');
    await expect(page.getByLabel('Título', { exact: true })).toHaveValue('Revisar la heladera nueva');
    await expect(page.getByLabel('Prioridad')).toHaveValue('alta');
    await expect(page.getByRole('button', { name: 'Área (opcional)', exact: true })).toHaveText('Refrigeración');
    await expect(elegidasEn(page).first()).toContainText('Heladera exhibidora');
    await page.getByRole('button', { name: 'Crear OT' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /Revisar la heladera nueva/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Heladera exhibidora/ })).toBeVisible();
  });

  test('sin permiso para crear especialidades no aparece "Nueva especialidad"', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/tecnicos/usr-tec2');
    await page.getByRole('button', { name: 'Especialidades', exact: true }).click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nueva especialidad' })).toHaveCount(0);
  });

  test('Técnicos tiene el acceso directo a Especialidades', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/tecnicos');
    await page.getByRole('link', { name: 'Especialidades' }).click();
    await expect(page).toHaveURL(/\/admin\/areas$/);
  });

  // Con la lista abierta (sugeridos, otros y motivos) nada se sale, se corta ni se encima.
  for (const ancho of ANCHOS) {
    test(`lista de técnicos de la OT abierta: diseño correcto a ${ancho} px`, async ({ page }) => {
      // Pantalla alta para no desplazar: la barra de arriba queda fija y taparía el contenido desplazado.
      await page.setViewportSize({ width: ancho, height: 3000 });
      await ingresar(page, 'coordinador@demo.gior');
      await page.goto('/admin/ordenes/ot-1');
      await page.getByRole('button', { name: 'Técnicos', exact: true }).click();
      const lista = page.getByRole('listbox');
      await expect(lista).toBeVisible();
      await expect(lista.getByRole('group', { name: 'Otros' })).toBeVisible();
      await esperarSinProblemas(page, `lista de técnicos abierta a ${ancho} px`);
      // La lista flotante queda dentro de la pantalla a lo ancho.
      const caja = (await lista.boundingBox())!;
      expect(caja.x).toBeGreaterThanOrEqual(0);
      expect(caja.x + caja.width).toBeLessThanOrEqual(ancho);
    });
  }

  test('lista abierta: accesibilidad AA', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/tecnicos/usr-tec2');
    await page.getByRole('button', { name: 'Especialidades', exact: true }).click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await controlarAccesibilidad(page);
  });
});
