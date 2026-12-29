import { expect, test, type Page } from '@playwright/test';
import { abrirHistorial, agregarPregunta, controlarAccesibilidad, elegirOpcion, esperarSinProblemas, ingresar, seGuardoSolo } from './ayudas';

async function crearFormulario(page: Page, nombre: string) {
  await page.goto('/admin/formularios');
  await page.getByRole('link', { name: 'Nuevo formulario' }).click();
  await page.getByLabel('Nombre', { exact: true }).fill(nombre);
  await page.getByRole('button', { name: 'Crear formulario' }).click();
  await expect(page).toHaveURL(/\/admin\/formularios\/frm-.+/);
  await expect(page.getByRole('heading', { level: 1, name: nombre })).toBeVisible();
  // Uno nuevo empieza por Configuración (ADR 175).
  await expect(page.getByRole('tab', { name: 'Configuración' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Ir a Preguntas' }).click();
}

test.describe('Formularios', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('armar un formulario con condición: se guarda solo y se publica', async ({ page }) => {
    await ingresar(page);
    await crearFormulario(page, 'Control de freidora');

    await agregarPregunta(page, 'Sí / No', '¿Funciona bien?');
    await page.getByRole('switch', { name: 'Obligatoria' }).check();

    await agregarPregunta(page, 'Texto largo', '¿Qué falla?');
    await page.getByRole('button', { name: 'Más opciones de la pregunta: ¿Qué falla?' }).click();
    await page.getByRole('menuitem', { name: 'Mostrar según otra respuesta' }).click();
    await elegirOpcion(page.getByLabel('Depende de la pregunta'), { label: '¿Funciona bien?' });
    await elegirOpcion(page.getByLabel('Valor', { exact: true }), { label: 'No' });
    await elegirOpcion(page.getByLabel('Qué pasa si se cumple'), 'mostrar');
    await page.getByLabel('Nombre del formulario').click(); // Al elegir otra tarjeta, la pregunta se cierra.
    await expect(page.getByText('Condicional')).toBeVisible();

    await seGuardoSolo(page);
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByText('Se publicó la versión 1.')).toBeVisible();
    await expect(page.getByText('Publicado', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publicar' })).toBeDisabled();
    await page.getByRole('tab', { name: 'Configuración' }).click();
    await expect((await abrirHistorial(page, 'Versiones publicadas')).getByText('Versión 1')).toBeVisible();

    // Lo guardado sigue al recargar, y vuelve a la misma pestaña.
    await page.reload();
    await expect(page.getByRole('tab', { name: 'Configuración' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: 'Preguntas' }).click();
    await expect(page.getByRole('button', { name: 'Editar: ¿Qué falla?' })).toBeVisible();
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

  test('no deja publicar con una pregunta sin texto y marca el problema', async ({ page }) => {
    await ingresar(page);
    await crearFormulario(page, 'Formulario con error');
    await agregarPregunta(page, 'Opción única', '');
    // A medio armar se guarda igual; al recargar sigue sin texto.
    await seGuardoSolo(page);
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByText('Corregí lo marcado y volvé a tocar Publicar.')).toBeVisible();
    await expect(page.getByText('Hay un campo sin pregunta.').first()).toBeVisible();
    await page.reload();
    await page.getByRole('tab', { name: 'Preguntas' }).click();
    await page.getByRole('button', { name: 'Editar: Pregunta sin título' }).click();
    await expect(page.getByLabel('Pregunta', { exact: true })).toHaveValue('');
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.getByText('Se publicó la versión 1.')).toHaveCount(0);
  });

  test('cambiar el tipo conserva lo escrito, y Deshacer vuelve atrás', async ({ page }) => {
    await ingresar(page);
    await crearFormulario(page, 'Cambio de tipo');
    await agregarPregunta(page, 'Opción única', '¿Cómo está?');
    await page.getByLabel('Opción 1', { exact: true }).fill('Bien');
    await page.keyboard.press('Enter'); // Enter agrega la siguiente.
    await page.keyboard.type('Regular');
    await expect(page.getByLabel('Opción 2', { exact: true })).toHaveValue('Regular');

    const tipo = page.getByRole('button', { name: /^Tipo de pregunta/ });
    await tipo.click();
    await page.keyboard.type('largo'); // La lista se busca.
    await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(1);
    await page.getByRole('listbox').getByRole('option', { name: 'Texto largo' }).click();
    await expect(page.getByLabel('Pregunta', { exact: true })).toHaveValue('¿Cómo está?');
    await elegirOpcion(tipo, { label: 'Checklist' });
    await expect(page.getByLabel('Ítem 1', { exact: true })).toHaveValue('Bien');
    await expect(page.getByLabel('Ítem 2', { exact: true })).toHaveValue('Regular');

    await page.getByRole('button', { name: 'Deshacer' }).click();
    await expect(tipo).toHaveText('Texto largo');
    await page.getByRole('button', { name: 'Eliminar: ¿Cómo está?' }).click();
    await expect(page.getByText('¿Cómo está?')).toHaveCount(0);
    await page.getByRole('button', { name: 'Deshacer' }).click();
    await expect(page.getByText('¿Cómo está?')).toBeVisible();
  });

  test('lo último que se escribe se guarda aunque se cambie de pantalla enseguida', async ({ page }) => {
    await ingresar(page);
    await crearFormulario(page, 'Salida rápida');
    const url = page.url();
    await agregarPregunta(page, 'Texto corto', 'Antes de salir');
    await page.getByRole('link', { name: 'Volver', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/formularios(\/nuevo)?$/);
    await expect(async () => {
      await page.goto(url);
      await page.getByRole('tab', { name: 'Preguntas' }).click();
      await expect(page.getByText('Antes de salir')).toBeVisible({ timeout: 1000 });
    }).toPass();
  });

  test('reordenar (arrastrando y con el teclado), duplicar y eliminar preguntas', async ({ page }) => {
    await ingresar(page);
    await crearFormulario(page, 'Orden de preguntas');
    await agregarPregunta(page, 'Número', 'Uno');
    await agregarPregunta(page, 'Fecha', 'Dos');
    const orden = () => page.locator('[data-soltar^="c_"]').evaluateAll((els) => els.map((e) => e.querySelector('textarea')?.value ?? e.querySelector('p')?.textContent));
    expect(await orden()).toEqual(['Uno', 'Dos']);
    await page.getByRole('button', { name: 'Mover: Dos' }).press('ArrowUp');
    await expect.poll(orden).toEqual(['Dos', 'Uno']);

    const mango = (await page.getByRole('button', { name: 'Mover: Dos' }).boundingBox())!;
    const otra = (await page.getByRole('button', { name: 'Editar: Uno' }).boundingBox())!;
    await page.mouse.move(mango.x + 20, mango.y + 10);
    await page.mouse.down();
    await page.mouse.move(mango.x + 20, otra.y + otra.height - 8, { steps: 8 });
    await page.mouse.up();
    await expect.poll(orden).toEqual(['Uno', 'Dos']);

    await page.getByRole('button', { name: 'Duplicar: Dos' }).click();
    await expect.poll(orden).toEqual(['Uno', 'Dos', 'Dos (copia)']);
    await page.getByRole('button', { name: 'Eliminar: Dos (copia)' }).click();
    await expect.poll(orden).toEqual(['Uno', 'Dos']);
  });

  test('al abrir una pregunta debajo de otra larga, el texto queda a la vista', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/formularios/frm-camara');
    await page.getByRole('button', { name: 'Editar: Describí la falla' }).click();
    await page.getByRole('button', { name: 'Editar: Temperatura interior' }).click();
    const texto = page.getByLabel('Pregunta', { exact: true });
    await expect(texto).toHaveValue('Temperatura interior');
    const barra = page.getByRole('tablist', { name: 'Partes del formulario' });
    await expect.poll(async () => (await texto.boundingBox())!.y - (await barra.boundingBox())!.y - (await barra.boundingBox())!.height).toBeGreaterThan(0);
  });

  test('secciones: agregar, mover y eliminar', async ({ page }) => {
    await ingresar(page);
    await crearFormulario(page, 'Con secciones');
    await agregarPregunta(page, 'Texto corto', 'Primera');
    await page.getByRole('button', { name: 'Agregar sección' }).click();
    await page.getByLabel('Título de la sección 2').fill('Cierre');
    await expect(page.getByText('Sección 2 de 2')).toBeVisible();
    await agregarPregunta(page, 'Firma', 'Firma del encargado');
    const cierre = page.getByRole('region', { name: 'Cierre' });
    await expect(cierre.locator('[data-soltar^="c_"]')).toHaveCount(1);
    await cierre.getByRole('button', { name: 'Más opciones de la sección: Cierre' }).click();
    await page.getByRole('menuitem', { name: 'Subir' }).click();
    await expect(page.getByLabel('Título de la sección 1')).toHaveValue('Cierre');
    await cierre.getByRole('button', { name: 'Más opciones de la sección: Cierre' }).click();
    await page.getByRole('menuitem', { name: 'Eliminar' }).click();
    await expect(page.getByText('Sección 1 de 1')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar: Primera' })).toBeVisible();
  });

  test('tareas para tildar: enumerarlas y, si es obligatoria, exigir todas (ADR 170)', async ({ page }) => {
    await ingresar(page);
    await crearFormulario(page, 'Limpieza semanal');
    await agregarPregunta(page, 'Tareas para tildar', 'Limpieza');
    await page.getByRole('switch', { name: 'Obligatoria' }).check();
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
    await seGuardoSolo(page);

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

  test('editor con una pregunta, sus opciones y la lista de tipos abiertos: diseño y accesibilidad', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/formularios/frm-camara');
    for (const pregunta of ['Revisión', 'Describí la falla']) {
      await page.getByRole('button', { name: `Editar: ${pregunta}` }).click();
      await controlarAccesibilidad(page);
      for (const ancho of [320, 390, 1024]) {
        await page.setViewportSize({ width: ancho, height: 2600 }); // Entera, sin nada pasando por debajo de la barra fija.
        await page.evaluate(() => window.scrollTo(0, 0));
        await esperarSinProblemas(page, `${pregunta} abierta a ${ancho} px`);
      }
      await page.setViewportSize({ width: 1280, height: 900 });
    }
    await page.getByRole('button', { name: /^Tipo de pregunta/ }).click();
    await controlarAccesibilidad(page);
    await page.setViewportSize({ width: 390, height: 2600 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await esperarSinProblemas(page, 'Lista de tipos abierta a 390 px');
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
    await expect(page.getByRole('button', { name: 'Agregar pregunta' })).toHaveCount(0);
    await expect(page.getByText('Guardado', { exact: true })).toHaveCount(0);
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
