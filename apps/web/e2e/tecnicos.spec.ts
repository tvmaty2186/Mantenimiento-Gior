import { expect, test } from '@playwright/test';
import { elegidasEn, elegirEnDesplegable, ingresar, irAlMenu, elegirOpcion } from './ayudas';

/** "AAAA-MM-DD" del lunes de la semana de hoy + n semanas (hora de Argentina). */
function lunesMas(semanas: number): string {
  const hoy = new Date(Date.now() - 3 * 3600_000);
  const dow = (hoy.getUTCDay() + 6) % 7;
  return new Date(hoy.getTime() + (semanas * 7 - dow) * 86400_000).toISOString().slice(0, 10);
}
/** "dd/mm/aaaa hh:mm" como se escribe en el panel (ADR 082). */
const latino = (dia: string, hora: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)} ${hora}`;
const sumar = (dia: string, n: number) => new Date(Date.parse(`${dia}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);

test.describe('Técnicos: especialidades y locales', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('ver la lista y cambiar especialidades y locales de un técnico', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tecnicos');
    const tabla = page.getByRole('table');
    await expect(tabla.getByRole('row', { name: /^Elegir a Tomás Técnico/ })).toContainText('Electricidad, Refrigeración');
    await tabla.getByRole('link', { name: 'Tamara Técnica', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Tamara Técnica' })).toBeVisible();
    await elegirEnDesplegable(page, 'Especialidades', 'Refrigeración');
    await elegirEnDesplegable(page, 'Locales donde trabaja', 'Palermo Soho');
    await page.getByRole('button', { name: 'Guardar técnico' }).click();
    await expect(page.getByText('Las especialidades y los locales se guardaron.')).toBeVisible();
    await page.reload();
    await expect(elegidasEn(page).first()).toContainText('Refrigeración');
    await expect(elegidasEn(page).last()).toContainText('Palermo Soho');
  });

  test('Seguir las 24 horas y cómo se sigue a cada técnico (ADR 152)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tecnicos/usr-tec');
    const seccion = page.getByRole('region', { name: 'Seguimiento GPS' });
    await expect(seccion.locator('[data-prueba="como-se-lo-sigue"]')).toContainText('Según sus turnos publicados');
    const casilla = seccion.getByLabel('Seguir las 24 horas');
    await expect(casilla).not.toBeChecked();
    await casilla.check();
    await seccion.getByRole('button', { name: 'Guardar seguimiento' }).click();
    await expect(seccion.getByText('Listo. Se guardó el seguimiento del técnico.')).toBeVisible();
    await page.reload();
    await expect(seccion.getByLabel('Seguir las 24 horas')).toBeChecked();
    await expect(seccion.locator('[data-prueba="como-se-lo-sigue"]')).toContainText('Se lo sigue siempre');
    // El horario de la empresa avisa que es para quien no tiene turnos.
    await page.goto('/admin/seguimiento/configuracion');
    await expect(page.getByText(/Es para quien no tiene turnos/)).toBeVisible();
  });

  test('editar una especialidad de la lista', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/areas');
    await expect(page.getByRole('heading', { name: 'Especialidades', level: 1 })).toBeVisible();
    const fila = page.getByRole('listitem').filter({ hasText: 'Agua y sanitarios' });
    await fila.getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Nombre', { exact: true }).last().fill('Plomería');
    await page.getByRole('button', { name: 'Guardar especialidad' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: 'Plomería' })).toBeVisible();
    await expect(page.getByText('Agua y sanitarios')).toHaveCount(0);
  });

  test('al asignar una OT se sugieren técnicos por especialidad y local', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/ordenes/ot-1');
    // OT de Gas en Palermo: Tamara tiene Gas; Tomás trabaja en Palermo (ADR 058: Sugeridos / Otros con motivo).
    await page.getByRole('button', { name: 'Técnicos', exact: true }).click();
    const lista = page.getByRole('listbox');
    // (Lo demás depende de los turnos y OT del demo, que otras pruebas cambian.)
    await expect(lista.getByRole('group', { name: 'Otros' }).getByRole('option', { name: /Tomás Técnico/ })).toContainText('No tiene Gas');
  });

  test('el técnico no ve la pantalla de técnicos', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    const menu = page.getByRole('navigation', { name: 'Menú principal' });
    await menu.getByRole('button', { name: 'Personal' }).click();
    await expect(menu.getByRole('link', { name: 'Turnos y guardias' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Técnicos' })).toHaveCount(0);
    const r = await page.goto('/admin/tecnicos');
    expect(r?.status()).toBe(404);
  });
});

test.describe('Turnos y guardias', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('ver la semana (sin el cuadro De guardia ahora)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/turnos');
    await page.getByRole('link', { name: 'Semanal' }).click();
    await expect(page).toHaveURL(/\/admin\/turnos\/semana$/);
    await expect(page.getByRole('region', { name: 'De guardia ahora' })).toHaveCount(0);
    const grilla = page.getByRole('table', { name: 'Turnos y guardias' });
    await expect(grilla.getByRole('row', { name: /Tomás Técnico/ })).toContainText('Trabajo');
    await expect(grilla.getByRole('row', { name: /Tamara Técnica/ })).toContainText('Guardia pasiva');
    await page.getByRole('link', { name: 'Semana siguiente' }).click();
    await expect(grilla.getByRole('row', { name: /Tomás Técnico/ })).toContainText('Vacaciones');
  });

  test('cargar un turno repetido, editarlo y borrarlo', async ({ page }) => {
    await ingresar(page);
    const lunes = lunesMas(3);
    await page.goto('/admin/turnos/semana');
    await page.getByRole('link', { name: 'Cargar turno' }).click();
    await elegirEnDesplegable(page, 'Persona', 'Tamara Técnica');
    await elegirOpcion(page.getByLabel('Tipo de turno'), { label: 'Guardia pasiva' });
    await expect(page.getByText(/Puede caer en un franco/)).toBeVisible();
    await page.getByLabel('Desde', { exact: true }).fill(latino(lunes, '20:00'));
    await page.getByLabel('Hasta', { exact: true }).fill(latino(sumar(lunes, 1), '08:00'));
    await page.getByLabel(/Repetir todos los días hasta/).fill(sumar(lunes, 2).split('-').reverse().join('/'));
    await page.getByRole('button', { name: 'Cargar turno' }).click();
    await expect(page.getByText('Se cargaron los turnos.')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`semana=${lunes}`));
    const fila = page.getByRole('table', { name: 'Turnos y guardias' }).getByRole('row', { name: /Tamara Técnica/ });
    // 3 guardias que cruzan la medianoche: aparecen en 4 días.
    await expect(fila.getByRole('link')).toHaveCount(6);

    await fila.getByRole('link').first().click();
    await expect(page.getByRole('heading', { name: 'Editar turno' })).toBeVisible();
    await page.getByLabel('Nota').fill('Cubre Belgrano y Caballito');
    await page.getByRole('button', { name: 'Guardar turno' }).click();
    await expect(page.getByText('Se cargaron los turnos.')).toBeVisible();

    await fila.getByRole('link').first().click();
    await expect(page.getByLabel('Nota')).toHaveValue('Cubre Belgrano y Caballito');
    await page.getByRole('button', { name: 'Borrar turno' }).click();
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByText('El turno se borró.')).toBeVisible();
    await expect(fila.getByRole('link')).toHaveCount(4);
  });

  test('no deja cargar turnos que se pisan', async ({ page }) => {
    await ingresar(page);
    const lunes = lunesMas(0);
    await page.goto('/admin/turnos/nuevo');
    await elegirEnDesplegable(page, 'Persona', 'Tomás Técnico');
    await elegirOpcion(page.getByLabel('Tipo de turno'), { label: 'Guardia activa' });
    await page.getByLabel('Desde', { exact: true }).fill(latino(lunes, '10:00'));
    await page.getByLabel('Hasta', { exact: true }).fill(latino(lunes, '12:00'));
    await page.getByRole('button', { name: 'Cargar turno' }).click();
    await expect(page.getByText(/^Ese horario se pisa con [a-z ]+ \(.+\)\.$/)).toBeVisible();
    await expect(page.getByLabel('Desde', { exact: true })).toHaveValue(latino(lunes, '10:00'));

    await page.getByLabel('Hasta', { exact: true }).fill(latino(lunes, '09:00'));
    await page.getByRole('button', { name: 'Cargar turno' }).click();
    await expect(page.getByText('Tiene que terminar después de empezar.')).toBeVisible();
  });

  test('el técnico ve solo sus turnos y no puede cargar', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await irAlMenu(page, 'Personal', 'Turnos y guardias');
    await expect(page.getByRole('heading', { name: 'Mis turnos' })).toBeVisible();
    // Planilla del mes: solo su fila, sin paleta ni celdas para tocar.
    await expect(page.getByRole('rowheader', { name: 'Tomás Técnico' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Fichas de turno' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Fichas' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Semanal' }).click();
    await expect(page.getByText('Trabajo').first()).toBeVisible();
    await expect(page.getByText('Tamara Técnica')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Cargar turno' })).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'De guardia ahora' })).toHaveCount(0);
    const r = await page.goto('/admin/turnos/nuevo');
    expect(r?.status()).toBe(404);
  });
});

test.describe('Técnicos: informe diario (ADR 144)', () => {
  test('ver el informe de hoy y de ayer desde la ficha del técnico', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/tecnicos/usr-tec');
    await page.getByRole('link', { name: 'Informe diario' }).click();
    await expect(page.getByRole('heading', { name: 'Informe diario: Tomás Técnico' })).toBeVisible();
    const tareas = page.getByRole('region', { name: /Otras tareas/ });
    await expect(tareas).toContainText('Ajusté la puerta de la cámara de frío');
    await expect(page.getByRole('link', { name: 'Día siguiente' })).toHaveCount(0);
    // Recorrido (ADR 145): llegó hoy a Palermo y sigue ahí; lo marca el sistema con el GPS.
    const recorrido = page.getByRole('region', { name: 'Recorrido' });
    await expect(recorrido).toContainText('Palermo');
    await expect(recorrido.getByRole('table').getByText('Sigue ahí')).toBeVisible();

    await page.getByRole('link', { name: 'Día anterior' }).click();
    await expect(tareas).toContainText('Taller central');
    await expect(tareas).toContainText('Cambié dos tubos del depósito');
    await expect(page.getByRole('link', { name: 'Día siguiente' })).toBeVisible();

    // Ir a otro día con la fecha escrita: hoy (dd/mm/aaaa).
    const hoy = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
    await page.getByLabel('Ir a otro día').fill(`${hoy.slice(8, 10)}/${hoy.slice(5, 7)}/${hoy.slice(0, 4)}`);
    await page.getByRole('button', { name: 'Ver día' }).click();
    await expect(tareas).toContainText('Ajusté la puerta de la cámara de frío');
    // Sin el cuadro Días con actividad (ADR 190).
    await expect(page.getByRole('region', { name: 'Días con actividad' })).toHaveCount(0);
  });

  test('abajo de todo, los materiales usados y los pedidos del día, unidas a su tarea (ADR 150 y 151)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/tecnicos/usr-tec/informe');
    // La tarea propia muestra lo que usó.
    await expect(page.getByRole('region', { name: /Otras tareas/ })).toContainText('Materiales: 2,5 m Burlete de goma, 8 u Tornillos autoperforantes');
    const materiales = page.getByRole('region', { name: /Materiales usados/ });
    const fila = materiales.getByRole('row').filter({ hasText: 'Burlete de goma' });
    await expect(fila).toContainText('2,5 m');
    await expect(fila).toContainText('Ajusté la puerta de la cámara de frío');
    await expect(fila).toContainText('Palermo');
    const solicitudes = page.getByRole('region', { name: /Pedidos del día/ });
    await expect(solicitudes).toContainText('5 m Burlete de goma');
    await expect(solicitudes).toContainText('Por resolver');
    // ADR 151: el pedido hecho desde la tarea queda unido a ella, en los dos sentidos.
    await expect(solicitudes).toContainText('De la tarea: Ajusté la puerta de la cámara de frío');
    await expect(page.getByRole('region', { name: /Otras tareas/ })).toContainText('Pedidos: SOL-000009');
    await solicitudes.getByRole('link', { name: 'SOL-000009' }).click();
    await expect(page).toHaveURL(/\/admin\/solicitudes\/sol-9$/);
    await page.getByRole('link', { name: /Ajusté la puerta de la cámara de frío/ }).click();
    await expect(page.getByRole('heading', { name: 'Informe diario: Tomás Técnico' })).toBeVisible();
  });
});

test.describe('Informes diarios de todos los técnicos (pedido del 21/12)', () => {
  test('desde Inicio se ven todos los técnicos del día y se entra a cada informe', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin');
    await page.getByRole('navigation', { name: 'Aplicaciones' }).getByRole('link', { name: 'Informes diarios' }).click();
    await expect(page.getByRole('heading', { name: 'Informes diarios', level: 1 })).toBeVisible();
    const fila = page.getByRole('row').filter({ hasText: 'Tomás Técnico' });
    await expect(fila).toContainText('Palermo');
    await fila.getByRole('link', { name: 'Ver informe' }).click();
    await expect(page.getByRole('heading', { name: 'Informe diario: Tomás Técnico' })).toBeVisible();
  });
});
