import { expect, test } from '@playwright/test';
import { ANCHOS, completarNuevaOt, controlarAccesibilidad, elegidasEn, elegirEnDesplegable, esperarSinProblemas, ingresar, elegirOpcion } from './ayudas';

/** Listas desplegables (ADR 058): buscar, elegir varias, crear desde la lista, Sugeridos / Otros con motivo. */
test.describe('Desplegables', () => {
  test('ficha del técnico: crear una especialidad desde la lista y queda elegida', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/tecnicos/usr-tec2');
    await page.getByRole('button', { name: 'Especialidades', exact: true }).click();
    await page.getByRole('combobox', { name: 'Buscar en Especialidades' }).fill('plomeria');
    await expect(page.getByText('No hay opciones con ese nombre.')).toBeVisible();
    await page.getByRole('button', { name: 'Nueva especialidad' }).click();

    const ventana = page.getByRole('dialog', { name: 'Nueva especialidad' });
    // Lo que se buscó viene como nombre.
    await expect(ventana.getByLabel('Nombre', { exact: true })).toHaveValue('plomeria');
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
    await elegirOpcion(page.getByLabel('Prioridad'), 'alta');
    await elegirEnDesplegable(page, 'Especialidad (opcional)', 'Refrigeración');

    // Los equipos son solo los del local elegido (filtro estricto) y abajo está "+ Nuevo equipo".
    await page.getByRole('button', { name: 'Equipos', exact: true }).click();
    await expect(page.getByRole('option', { name: /Horno convector/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Nuevo equipo' }).click();

    // La planilla del equipo viene con el local de la OT.
    await expect(page).toHaveURL(/\/admin\/equipos\/nuevo\?/);
    await expect(page.locator('input[name="localId"]')).toHaveValue('loc-belgrano');
    await page.getByLabel('Nombre', { exact: true }).fill('Heladera exhibidora');
    await page.getByRole('button', { name: 'Guardar y volver' }).click();

    // De vuelta en la OT: lo cargado sigue y el equipo nuevo quedó elegido.
    await expect(page).toHaveURL(/\/admin\/ordenes\/nueva/);
    await expect(page.getByText('Guardaste el equipo y ya quedó elegido.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Local', exact: true })).toHaveText('Belgrano');
    await expect(page.getByLabel('Título', { exact: true })).toHaveValue('Revisar la heladera nueva');
    await expect(page.getByLabel('Prioridad')).toHaveAttribute('data-valor', 'alta');
    await expect(page.getByRole('button', { name: 'Especialidad (opcional)', exact: true })).toHaveText('Refrigeración');
    await expect(elegidasEn(page).first()).toContainText('Heladera exhibidora');
    await completarNuevaOt(page);
    await page.getByRole('button', { name: 'Crear OT' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /Revisar la heladera nueva/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Heladera exhibidora/ })).toBeVisible();
  });

  test('Nueva OT: técnico y local arriba; el primero que elegís filtra al otro (ADR 133)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/ordenes/nueva');
    // Técnico primero: en Local solo sus locales (Tamara: Belgrano, Caballito y Recoleta; no Palermo).
    await elegirEnDesplegable(page, 'Técnicos (opcional)', 'Tamara Técnica');
    await page.getByRole('button', { name: 'Local', exact: true }).click();
    await expect(page.getByRole('listbox').getByRole('option', { name: 'Belgrano' })).toBeVisible();
    await expect(page.getByRole('listbox').getByRole('option', { name: 'Palermo Soho' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByText('Solo los locales de los técnicos elegidos.')).toBeVisible();
    await page.getByRole('button', { name: /Quitar .*Tamara Técnica/ }).click();

    // Local primero: sus técnicos van en Sugeridos y el resto en Otros (no se ocultan).
    await elegirEnDesplegable(page, 'Local', 'Palermo Soho');
    await page.getByRole('button', { name: 'Técnicos (opcional)', exact: true }).click();
    const lista = page.getByRole('listbox');
    await expect(lista.getByRole('group', { name: 'Sugeridos' }).getByRole('option', { name: /Tomás Técnico/ })).toBeVisible();
    await expect(lista.getByRole('group', { name: 'Otros' }).getByRole('option', { name: /Tamara Técnica/ })).toBeVisible();
    await lista.getByRole('option', { name: /Tamara Técnica/ }).click();
    await page.keyboard.press('Escape');
    // El local elegido primero no se pierde al elegir un técnico que no lo atiende.
    await expect(page.getByRole('button', { name: 'Local', exact: true })).toHaveText('Palermo Soho');

    // Sin formulario ni fecha no se crea: los dos son obligatorios.
    await page.getByLabel('Título', { exact: true }).fill('Cámara no enfría');
    await page.getByRole('button', { name: 'Crear OT' }).click();
    await expect(page.getByText('Elegí al menos un formulario.')).toBeVisible();
    await expect(page.getByText('Elegí la fecha.')).toBeVisible();

    await completarNuevaOt(page, { tecnico: null });
    await page.getByRole('button', { name: 'Crear OT' }).click();
    await expect(page.getByText('La OT se creó.')).toBeVisible();
    await expect(elegidasEn(page).first()).toContainText('Tamara Técnica');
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

  // La lista abierta entra en la pantalla y no queda bajo la barra fija, también con letra al 150 % (doc 11 §4.5).
  const casos: Array<{ ancho: number; alto: number; ruta: string; campo: string | RegExp; letra: number }> = [
    { ancho: 390, alto: 844, ruta: '/admin/usuarios/m-usr-enc', campo: 'Rol', letra: 100 },
    { ancho: 390, alto: 844, ruta: '/admin/ordenes/nueva', campo: 'Local', letra: 150 },
    { ancho: 768, alto: 1024, ruta: '/admin/entregas/nueva', campo: /^Artículo 1/, letra: 150 },
    { ancho: 1440, alto: 900, ruta: '/admin/turnos/nuevo', campo: /^Especialidad/, letra: 150 },
    { ancho: 1440, alto: 900, ruta: '/admin/ordenes/ot-1', campo: 'Técnicos', letra: 150 },
  ];
  for (const c of casos) {
    test(`lista abierta entra en la pantalla: ${c.ruta} › ${c.campo} a ${c.ancho} px, letra ${c.letra} %`, async ({ page }) => {
      await page.setViewportSize({ width: c.ancho, height: c.alto });
      await ingresar(page);
      await page.goto(c.ruta);
      if (c.letra !== 100) await page.addStyleTag({ content: `html { font-size: ${c.letra}% !important; }` });
      await page.getByRole('button', { name: c.campo, exact: typeof c.campo === 'string' }).click();
      const capa = page.locator('[data-flotante]');
      await expect(capa).toBeVisible();
      const { arriba, abajo, barra, alto } = await capa.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const h = document.querySelector('[data-barra-fija]');
        const fija = h && ['sticky', 'fixed'].includes(getComputedStyle(h).position) && h.getBoundingClientRect().top <= 1;
        return { arriba: r.top, abajo: r.bottom, barra: fija ? h.getBoundingClientRect().bottom : 0, alto: window.innerHeight };
      });
      expect(arriba).toBeGreaterThanOrEqual(barra);
      expect(abajo).toBeLessThanOrEqual(alto);
      await expect(page.getByRole('listbox').getByRole('option').first()).toBeVisible();
    });
  }

  test('opción única opcional: la ✕ al lado del campo la vacía', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/turnos/nuevo');
    await elegirEnDesplegable(page, /^Especialidad/, 'Gas');
    await expect(page.getByRole('button', { name: /^Especialidad/ })).toHaveText('Gas');
    await page.getByRole('button', { name: 'Quitar Gas' }).click();
    await expect(page.getByRole('button', { name: /^Especialidad/ })).toHaveText('Elegí una opción');
  });

  test('lista abierta: accesibilidad AA', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/tecnicos/usr-tec2');
    await page.getByRole('button', { name: 'Especialidades', exact: true }).click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await controlarAccesibilidad(page);
  });

  test('entrega: crear un sitio desde "Dónde retira" y queda elegido', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/entregas/nueva');
    await page.getByLabel('Lo retira en un pañol').check();
    await page.getByRole('button', { name: 'Dónde retira', exact: true }).click();
    await page.getByRole('combobox', { name: 'Buscar en Dónde retira' }).fill('Pañol Norte');
    await page.getByRole('button', { name: 'Nuevo sitio' }).click();
    const ventana = page.getByRole('dialog', { name: 'Nuevo sitio' });
    await expect(ventana.getByLabel('Nombre', { exact: true })).toHaveValue('Pañol Norte');
    await ventana.getByLabel('Latitud').fill('-34.55');
    await ventana.getByLabel('Longitud').fill('-58.46');
    await ventana.getByLabel('Pañol').check();
    await ventana.getByRole('button', { name: 'Crear' }).click();
    await expect(ventana).toBeHidden();
    await expect(page.getByRole('button', { name: 'Dónde retira', exact: true })).toHaveText('Pañol Norte');
  });

  test('con muchas elegidas se ven las primeras y "+N más", sin llenar la pantalla (ADR 126)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/formularios');
    await page.getByRole('link', { name: 'Nuevo formulario' }).click();
    await page.getByLabel('Nombre', { exact: true }).fill('Muchos tipos');
    await page.getByRole('button', { name: 'Crear formulario' }).click();
    await page.getByRole('tab', { name: 'Configuración' }).click(); // uno nuevo abre en Preguntas (ADR 184)
    await elegirOpcion(page.getByLabel('Para qué se usa'), { label: 'Tipos de equipo' });
    const campo = page.getByRole('button', { name: 'Tipos de equipo', exact: true });
    await campo.click();
    const total = await page.getByRole('listbox').getByRole('option').count();
    expect(total).toBeGreaterThan(5);
    await page.getByRole('button', { name: 'Seleccionar todos' }).click();
    await page.keyboard.press('Escape');
    await expect(campo).toHaveText(`Todos (${total})`);
    const elegidas = elegidasEn(page);
    await expect(elegidas.getByRole('button', { name: /^Quitar / })).toHaveCount(4);
    await elegidas.getByRole('button', { name: `+${total - 4} más` }).click();
    await expect(elegidas.getByRole('button', { name: /^Quitar / })).toHaveCount(total);
    expect((await elegidas.boundingBox())!.height).toBeLessThanOrEqual(200);
    // Quitar una desde el cuadro abierto: sigue abierto y el campo ya no dice "Todos".
    await elegidas.getByRole('button', { name: /^Quitar / }).last().click();
    await expect(campo).toHaveText(`Elegiste ${total - 1}`);
    await page.getByRole('button', { name: 'Ver menos' }).click();
    await expect(elegidas.getByRole('button', { name: /^Quitar / })).toHaveCount(4);
  });
});
