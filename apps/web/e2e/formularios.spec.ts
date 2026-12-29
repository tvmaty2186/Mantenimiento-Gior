import { expect, test, type Page } from '@playwright/test';
import { abrirHistorial, controlarAccesibilidad, esperarSinProblemas, ingresar, elegirOpcion } from './ayudas';

async function crearFormulario(page: Page, nombre: string) {
  await page.goto('/admin/formularios');
  await page.getByRole('link', { name: 'Nuevo formulario' }).click();
  await page.getByLabel('Nombre', { exact: true }).fill(nombre);
  await page.getByRole('button', { name: 'Crear formulario' }).click();
  await expect(page).toHaveURL(/\/admin\/formularios\/frm-.+/);
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
}

async function agregarPregunta(page: Page, tipo: string) {
  await page.getByRole('button', { name: 'Agregar pregunta' }).last().click();
  await page.getByRole('button', { name: tipo, exact: true }).click();
}

test.describe('Formularios', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('armar un formulario con condición, guardarlo y publicarlo', async ({ page }) => {
    await ingresar(page);
    await crearFormulario(page, 'Control de freidora');

    await agregarPregunta(page, 'Sí / No');
    await page.getByLabel('Pregunta', { exact: true }).fill('¿Funciona bien?');
    await page.getByLabel('Obligatoria').check();
    await page.getByRole('button', { name: 'Listo: ¿Funciona bien?' }).click();

    await agregarPregunta(page, 'Texto largo');
    await page.getByLabel('Pregunta', { exact: true }).fill('¿Qué falla?');
    await elegirOpcion(page.getByLabel('Depende de la pregunta'), { label: '¿Funciona bien?' });
    await elegirOpcion(page.getByLabel('Valor', { exact: true }), { label: 'No' });
    await elegirOpcion(page.getByLabel('Qué pasa si se cumple'), 'mostrar');
    await page.getByRole('button', { name: 'Listo: ¿Qué falla?' }).click();
    await expect(page.getByText('Condicional')).toBeVisible();

    // Publicar está bloqueado hasta guardar.
    await expect(page.getByRole('button', { name: 'Publicar' })).toBeDisabled();
    await page.getByRole('button', { name: 'Guardar borrador' }).click();
    await expect(page.getByText('El borrador se guardó.')).toBeVisible();

    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByText('Se publicó la versión 1.')).toBeVisible();
    await expect(page.getByText('Publicado', { exact: true }).first()).toBeVisible();
    await expect((await abrirHistorial(page, 'Versiones publicadas')).getByText('Versión 1')).toBeVisible();

    // Lo guardado sigue al recargar.
    await page.reload();
    await expect(page.getByText('2. ¿Qué falla?')).toBeVisible();
    await page.goto('/admin/formularios');
    await expect(page.getByRole('link', { name: 'Control de freidora' })).toBeVisible();
  });

  test('vista previa: la condición se aplica en vivo y "Probar envío" marca lo obligatorio', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/formularios/frm-camara');
    await page.getByRole('button', { name: 'Vista previa' }).click();
    const vista = page.locator('[data-prueba="vista-previa"]');

    await expect(vista.getByText('Describí la falla')).toHaveCount(0);
    await vista.getByRole('radio', { name: 'No', exact: true }).check();
    await expect(vista.getByText('Describí la falla')).toBeVisible();

    await page.getByRole('button', { name: 'Probar envío' }).click();
    await expect(page.getByText('Faltan datos o hay errores. Revisá lo marcado.')).toBeVisible();
    await expect(vista.getByText('Este dato es obligatorio.').first()).toBeVisible();

    // Medición fuera de rango → aviso de no conformidad.
    await vista.getByLabel(/Temperatura interior/).fill('9');
    await expect(vista.getByText('Fuera de rango', { exact: true })).toBeVisible();
    await expect(page.getByText('Hay mediciones fuera de rango o ítems con falla.')).toBeVisible();

    await page.getByRole('button', { name: 'Celular' }).click();
    await page.setViewportSize({ width: 390, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await esperarSinProblemas(page, 'Vista previa en celular');
  });

  test('no deja guardar con una pregunta sin texto y marca el problema', async ({ page }) => {
    await ingresar(page);
    await crearFormulario(page, 'Formulario con error');
    await agregarPregunta(page, 'Opción única');
    await page.getByLabel('Pregunta', { exact: true }).fill('');
    await page.getByRole('button', { name: 'Guardar borrador' }).click();
    await expect(page.getByText('Corregí lo marcado antes de guardar.')).toBeVisible();
    await expect(page.getByText('Hay un campo sin pregunta.').first()).toBeVisible();
  });

  test('reordenar, duplicar y eliminar preguntas', async ({ page }) => {
    await ingresar(page);
    await crearFormulario(page, 'Orden de preguntas');
    await agregarPregunta(page, 'Número');
    await agregarPregunta(page, 'Fecha');
    await expect(page.getByText('1. Número')).toBeVisible();
    await page.getByRole('button', { name: 'Subir: Fecha' }).click();
    await expect(page.getByText('1. Fecha')).toBeVisible();
    await page.getByRole('button', { name: 'Duplicar: Fecha' }).click();
    await expect(page.getByText('2. Fecha (copia)')).toBeVisible();
    await page.getByRole('button', { name: 'Eliminar: Fecha (copia)' }).click();
    await expect(page.getByText('Fecha (copia)')).toHaveCount(0);
  });

  test('tareas para tildar: enumerarlas y, si es obligatoria, exigir todas (ADR 170)', async ({ page }) => {
    await ingresar(page);
    await crearFormulario(page, 'Limpieza semanal');
    await agregarPregunta(page, 'Tareas para tildar');
    await page.getByLabel('Pregunta', { exact: true }).fill('Limpieza');
    await page.getByLabel('Obligatoria').check();
    await page.getByLabel('Tarea 1', { exact: true }).fill('Limpiar filtros');
    await page.getByLabel('Tarea 2', { exact: true }).fill('Limpiar bandeja');
    await page.getByRole('button', { name: 'Agregar tarea' }).click();
    await page.getByLabel('Tarea 3', { exact: true }).fill('Probar el equipo');
    await controlarAccesibilidad(page);
    for (const ancho of [390, 1280]) {
      await page.setViewportSize({ width: ancho, height: 900 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await esperarSinProblemas(page, `Editor de tareas a ${ancho} px`);
    }
    await page.getByRole('button', { name: 'Guardar borrador' }).click();
    await expect(page.getByText('El borrador se guardó.')).toBeVisible();

    await page.getByRole('button', { name: 'Vista previa' }).click();
    const vista = page.locator('[data-prueba="vista-previa"]');
    await vista.getByRole('checkbox', { name: '1. Limpiar filtros' }).check();
    await expect(vista.getByText('1 de 3 hechas')).toBeVisible();
    await page.getByRole('button', { name: 'Probar envío' }).click();
    await expect(vista.getByText('Faltan tareas por tildar.')).toBeVisible();
    await controlarAccesibilidad(page);
    await vista.getByRole('checkbox', { name: '2. Limpiar bandeja' }).check();
    await vista.getByRole('checkbox', { name: '3. Probar el equipo' }).check();
    await page.getByRole('button', { name: 'Probar envío' }).click();
    await expect(vista.getByText('Faltan tareas por tildar.')).toHaveCount(0);
  });

  test('constructor con editor y selector de tipos abiertos: diseño y accesibilidad', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/formularios/frm-camara');
    await page.getByRole('button', { name: 'Editar: Revisión' }).click();
    await page.getByRole('button', { name: 'Editar: Describí la falla' }).click();
    await page.getByRole('button', { name: 'Agregar pregunta' }).first().click();
    await controlarAccesibilidad(page);
    for (const ancho of [320, 390, 1024]) {
      await page.setViewportSize({ width: ancho, height: 900 });
      await page.evaluate(() => window.scrollTo(0, 0)); // el encabezado fijo tapa lo que quedó debajo al desplazarse
      await esperarSinProblemas(page, `Constructor abierto a ${ancho} px`);
    }
  });

  test('vista previa: accesibilidad', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/formularios/frm-camara');
    await page.getByRole('button', { name: 'Vista previa' }).click();
    await controlarAccesibilidad(page);
  });

  test('el técnico ve el formulario solo en vista previa, sin botones de edición', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/formularios/frm-camara');
    await expect(page.getByText('Podés ver estos datos, pero no modificarlos.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Guardar borrador' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Publicar' })).toHaveCount(0);
    await expect(page.getByText('¿El equipo funciona?')).toBeVisible();
  });

  test('el encargado no tiene acceso a formularios', async ({ page }) => {
    // Ni siquiera entra al panel: vuelve a su portal (ADR 134).
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/formularios');
    await expect(page).toHaveURL(/\/local$/);
  });
});
