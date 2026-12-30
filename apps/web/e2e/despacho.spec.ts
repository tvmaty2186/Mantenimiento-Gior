import { expect, test, type Page } from '@playwright/test';
import { completarNuevaOt, hoyEnArgentina, ingresar, irAlMenu, elegidasEn, elegirEnDesplegable, elegirOpcion } from './ayudas';

/** Despacho de OTs y tickets (ADR 029). */
async function modo(page: Page, texto: 'Manual' | 'Automático') {
  await ingresar(page);
  await irAlMenu(page, 'Configuración', 'Despacho');
  await expect(page.getByRole('heading', { name: 'Despacho de tareas', level: 1 })).toBeVisible();
  await elegirOpcion(page.getByLabel('Cómo se asignan'), { label: texto });
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page).toHaveURL(/guardado=1/);
  await expect(page.getByText('Guardamos cómo se asignan las tareas.')).toBeVisible();
  // Esperar "red quieta" fallaba según lo que hubiera corrido antes: se confirma leyendo lo guardado.
  await page.reload();
  await expect(page.getByLabel('Cómo se asignan')).toHaveAttribute('data-valor', texto === 'Manual' ? 'manual' : 'automatico');
}

test.describe('Despacho de tareas', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  // La demo es una sola para todas las pruebas: se vuelve a manual aunque la prueba falle.
  test.afterEach(async ({ browser }, info) => {
    if (!info.title.includes('automático')) return;
    const otra = await browser.newPage();
    await modo(otra, 'Manual');
    await otra.close();
  });

  test('en automático la OT y el ticket se asignan solos y recién ahí avisan al técnico', async ({ page }) => {
    await modo(page, 'Automático');
    await page.goto('/admin/ordenes/nueva');
    await elegirEnDesplegable(page, 'Local', 'Palermo Soho');
    await page.getByLabel('Título', { exact: true }).fill('Cámara no enfría (despacho)');
    await elegirEnDesplegable(page, 'Especialidad (opcional)', 'Refrigeración');
    await expect(page.getByLabel('Mandar a la guardia', { exact: true })).toHaveAttribute('data-valor', 'programada');
    // En automático el técnico no es obligatorio: lo elige el sistema (ADR 133).
    await expect(page.getByRole('button', { name: 'Técnicos (opcional)', exact: true })).toBeVisible();
    // Hoy, sin hora: el técnico está disponible (otro día de los datos demo puede caer en sus vacaciones).
    await completarNuevaOt(page, { tecnico: null, fecha: hoyEnArgentina() });
    await page.getByRole('button', { name: 'Crear OT' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /Cámara no enfría \(despacho\)/ })).toBeVisible();
    const asignacion = page.getByRole('region', { name: 'Técnicos asignados' });
    await expect(asignacion.getByText('La asignó el sistema:')).toBeVisible();
    await expect(asignacion).toContainText('cubre el local');
    await expect(elegidasEn(asignacion)).toContainText('Tomás Técnico');
    const codigo = (await page.getByRole('heading', { level: 1 }).textContent())!.match(/OT-\d{6}/)![0];

    // Al técnico le llega el aviso.
    await ingresar(page, 'tecnico@demo.gior');
    await page.getByRole('link', { name: /^Avisos: \d+ sin leer/ }).click();
    await expect(page.getByRole('link', { name: 'Trabajo nuevo: Cámara no enfría (despacho)' }).first()).toBeVisible();
    await expect(page.getByText(codigo, { exact: true }).first()).toBeVisible();

    // El local pide asistencia inmediata desde su portal (con prioridad Urgente queda inmediata): el ticket pasa solo a OT.
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/nuevo');
    await elegirOpcion(page.getByLabel(/^Especialidad/), { label: 'Electricidad' });
    // Con peligro, la prioridad sale Urgente (ADR 181).
    await page.getByRole('group', { name: /¿Hay peligro\?/ }).getByRole('button', { name: 'Sí', exact: true }).click();
    await page.getByLabel('Contá el problema').fill('Se cortó la luz de la cocina');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page).toHaveURL(/\/local\/tickets\/[\w-]+\?creado=1$/);
    const pedido = new URL(page.url()).pathname.split('/').pop()!;
    await ingresar(page);
    await page.goto(`/admin/tickets/${pedido}`);
    const datos = page.getByRole('region', { name: 'Datos del ticket' });
    await expect(datos).toContainText('Con OT');
    await expect(datos).toContainText('Sí, ahora');
  });

  test('en manual una OT inmediata queda para asignar y avisa a quien gestiona', async ({ page }) => {
    // En manual, Nueva OT pide técnico (ADR 133): la OT sin asignar llega desde un ticket inmediato.
    await ingresar(page);
    await page.goto('/admin/tickets/nuevo');
    await elegirEnDesplegable(page, 'Local', 'Belgrano');
    await page.getByLabel('Qué pasa').fill('Pierde gas la hornalla');
    await elegirOpcion(page.getByLabel('Mandar a la guardia', { exact: true }), { label: 'Sí, ahora' });
    await page.getByRole('button', { name: 'Enviar ticket' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Pierde gas la hornalla');
    await page.getByRole('button', { name: 'Crear OT' }).click();
    // La OT lleva al menos un formulario, venga de donde venga (ADR 158).
    await elegirEnDesplegable(page, 'Formularios a completar', 'Control de cámara frigorífica');
    await page.locator('form').filter({ has: page.getByLabel('Programada para (opcional)') }).getByRole('button', { name: 'Crear OT' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^OT-\d{6} · Pierde gas la hornalla/ })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('A la guardia').first()).toBeVisible();
    await expect(page.getByText('La asignó el sistema:')).toHaveCount(0);
    const codigo = (await page.getByRole('heading', { level: 1, name: /Pierde gas la hornalla/ }).textContent())!.match(/OT-\d{6}/)![0];
    await page.getByRole('link', { name: /^Avisos/ }).click();
    await expect(page.getByRole('link', { name: 'Urgente para asignar: Pierde gas la hornalla', exact: true }).first()).toBeVisible();
    await expect(page.getByText(codigo, { exact: true }).first()).toBeVisible();
  });
});
