import { expect, test } from '@playwright/test';
import { abrirHistorial, completarNuevaOt, elegidasEn, elegirEnDesplegable, ingresar, elegirOpcion } from './ayudas';

test.describe('Órdenes de trabajo', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('crear una OT desde la ficha del equipo y asignar dos técnicos', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/equipos/eq-emp-demo-1-2');
    await page.getByRole('link', { name: 'Nueva OT' }).click();
    // El local y el equipo vienen elegidos.
    await expect(page.getByRole('button', { name: 'Local', exact: true })).toHaveText('Palermo Soho');
    await expect(elegidasEn(page).first()).toContainText('Horno convector');
    await page.getByLabel('Título', { exact: true }).fill('Horno no enciende');
    await elegirOpcion(page.getByLabel('Prioridad'), 'urgente');
    // Formulario y fecha son obligatorios (ADR 133); el técnico es opcional (ADR 165).
    await completarNuevaOt(page);
    await page.getByRole('button', { name: 'Crear OT' }).click();

    await expect(page).toHaveURL(/\/admin\/ordenes\/ot-.+\?creada=1/);
    await expect(page.getByRole('heading', { level: 1, name: /OT-\d{6} · Horno no enciende/ })).toBeVisible();
    await expect(page.getByText('La OT se creó.')).toBeVisible();
    await expect(page.getByRole('link', { name: /Horno convector/ })).toBeVisible();

    // Tomás quedó asignado al crearla; se suma Tamara como principal.
    await expect(elegidasEn(page.getByRole('region', { name: 'Técnicos asignados' }))).toContainText('Tomás Técnico');
    await elegirEnDesplegable(page, 'Técnicos', 'Tamara Técnica');
    await elegirOpcion(page.getByLabel('Técnico principal'), { label: 'Tamara Técnica' });
    // Se guarda solo al elegir: no hay botón.
    await expect(page.getByRole('button', { name: 'Guardar asignación' })).toHaveCount(0);
    await expect(page.getByText('La asignación se guardó.')).toBeVisible();
    await expect(page.getByText('Guardando la asignación…')).toHaveCount(0);
    await expect(page.getByText('Asignada', { exact: true }).locator('visible=true').first()).toBeVisible();

    await page.goto('/admin/ordenes');
    await expect(page.getByRole('row', { name: /Horno no enciende/ })).toContainText('Tamara Técnica, Tomás Técnico');
  });

  test('un título vacío marca el error sin borrar lo escrito', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes/nueva');
    await elegirEnDesplegable(page, 'Local', 'Belgrano');
    await page.getByLabel('Descripción').fill('Pierde agua por abajo');
    await page.getByRole('button', { name: 'Crear OT' }).click();
    await expect(page.getByText('Contá en pocas palabras qué hay que hacer.')).toBeVisible();
    await expect(page.getByLabel('Descripción')).toHaveValue('Pierde agua por abajo');
    await page.getByRole('button', { name: 'Equipos', exact: true }).click();
    await expect(page.getByRole('option', { name: /Cámara de congelados/ })).toBeVisible();
  });

  test('validar una OT finalizada', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/ordenes/ot-6');
    await page.getByRole('button', { name: 'Validar' }).click();
    await expect(page.getByText('La OT quedó: Validada.')).toBeVisible();
    await expect(page.getByText('Esta OT está cerrada: ya no se puede modificar.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Guardar OT' })).toHaveCount(0);
  });

  // Va antes de "devolver": necesita ot-3 finalizada con el formulario enviado (los datos de demo se comparten).
  test('desde las fallas del formulario se abre la OT correctiva con todo cargado', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/ordenes/ot-3');
    await page.getByRole('region', { name: 'Formularios a completar' }).getByRole('link', { name: 'Ver respuestas' }).click();
    await page.getByRole('link', { name: 'Crear OT correctiva' }).click();
    await expect(page).toHaveURL(/\/admin\/ordenes\/nueva\?desde=ot-3/);
    await expect(page.getByText('Cargamos las fallas del formulario. Revisá y tocá Crear OT.')).toBeVisible();
    await expect(page.getByLabel('Título')).toHaveValue('Corregir: Temperatura interior y 1 más');
    await expect(page.getByLabel('Descripción')).toHaveValue(/Burletes de la puerta: Mal/);
    await expect(page.getByLabel('Descripción')).not.toHaveValue(/Condensador limpio/);
    await expect(page.getByLabel('Prioridad')).toHaveAttribute('data-valor', 'alta');
  });

  test('devolver exige motivo y queda en el historial', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/ordenes/ot-3');
    await page.getByRole('button', { name: 'Devolver al técnico' }).click();
    await page.getByRole('button', { name: 'Devolver OT' }).click();
    await expect(page.getByText('Contá el motivo (al menos 3 letras).')).toBeVisible();
    await page.getByLabel('Motivo').fill('Falta la foto del burlete nuevo');
    await page.getByRole('button', { name: 'Devolver OT' }).click();
    await expect(page.getByText('La OT quedó: Devuelta.')).toBeVisible();
    // Cerrado, muestra por qué se devolvió; abierto, todos los pasos (ADR 162).
    const cerrado = page.getByRole('region', { name: 'Historial', exact: true });
    await expect(cerrado.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
    await expect(cerrado.getByText('Falta la foto del burlete nuevo')).toBeVisible();
    await expect(cerrado.getByRole('listitem')).toHaveCount(0);
    const historial = await abrirHistorial(page);
    await expect(historial.getByRole('listitem').getByText('Falta la foto del burlete nuevo')).toBeVisible();
  });

  test('la OT no tiene comentarios: va todo en la descripción (ADR 191)', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/ordenes/ot-2');
    await expect(page.getByRole('heading', { level: 1, name: /Termotanque/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Agregar comentario' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Comentarios', exact: true })).toHaveCount(0);
  });

  test('el técnico ve solo sus OTs y no puede asignar ni validar', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/ordenes');
    await expect(page.getByRole('link', { name: 'Nueva OT' })).toHaveCount(0);
    await expect(page.getByText('Freidora no calienta')).toBeVisible();
    await expect(page.getByText('Cambiar térmica del tablero')).toHaveCount(0);
    const r = await page.goto('/admin/ordenes/ot-6');
    expect(r?.status()).toBe(404);
    await page.goto('/admin/ordenes/ot-1');
    await expect(page.getByLabel('Técnicos', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Guardar OT' })).toHaveCount(0);
  });

  test('la OT muestra lo que contó el local, igual que la app del técnico (ADR 138)', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/ordenes/ot-1');
    const ficha = page.getByRole('region', { name: 'Lo que contó el local' });
    await expect(ficha.getByText(/Chispas o humo/)).toBeVisible();
    await expect(ficha.getByText('No calienta')).toBeVisible();
    await expect(ficha.getByText('Paramos un sector')).toBeVisible();
    await expect(ficha.getByRole('link', { name: '11 4567-8901' })).toBeVisible();
  });

  test('cancelar una OT nueva con motivo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes/ot-4');
    await page.getByRole('button', { name: 'Cancelar OT' }).click();
    await page.getByLabel('Motivo').fill('Lo resolvió el proveedor del equipo');
    await page.getByRole('button', { name: 'Cancelar OT' }).click();
    await expect(page.getByText('La OT quedó: Cancelada.')).toBeVisible();
    await expect(page.getByText('Cancelada', { exact: true }).first()).toBeVisible();
  });

  test('el historial muestra dónde estaba el técnico (sello de ubicación de la app)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes/ot-3');
    const historial = await abrirHistorial(page);
    await expect(historial.getByText(/^a \d+ m del local$/).first()).toBeVisible();
    await expect(historial.getByText('Lejos del local (640 m)')).toBeVisible();
    await expect(historial.getByRole('link', { name: 'Ver en el mapa' }).first()).toHaveAttribute('href', /openstreetmap\.org/);
    // Finalizada sin señal (ADR 062): se ve la hora del celular.
    await expect(historial.getByText('Sin señal', { exact: true })).toBeVisible();
    await expect(historial.getByText(/hecho en el celular el \d{2}\/\d{2}\/\d{2}/)).toBeVisible();
  });

  test('el cierre que mandó el técnico desde la app se ve en la OT (ADR 149)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes/ot-6');
    const cierre = page.getByRole('region', { name: 'Cierre del técnico' });
    await expect(cierre).toContainText('Tamara Técnica');
    await expect(cierre).toContainText('Cambié la térmica de la línea 3');
    await expect(cierre).toContainText('Térmica bipolar 32 A');
    await expect(cierre).toContainText('El local estaba cerrado');
    await expect(cierre.getByRole('img', { name: 'Firma: Tamara Técnica' })).toBeVisible();
    // Una OT sin cierre no muestra la sección.
    await page.goto('/admin/ordenes/ot-1');
    await expect(page.getByRole('region', { name: 'Cierre del técnico' })).toHaveCount(0);
  });

  test('la ficha muestra lo que se pidió para la OT, y se busca sin tildes (ADR 199)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/ordenes/ot-1');
    const pedidos = page.getByRole('region', { name: 'Materiales pedidos' });
    await expect(pedidos.getByRole('listitem')).toHaveCount(2);
    await expect(pedidos).toContainText('10 u · Cinta aisladora');
    await expect(pedidos.getByRole('link', { name: 'SOL-000008' }).first()).toHaveAttribute('href', '/admin/solicitudes/sol-8');
    await page.goto('/admin/ordenes/ot-6');
    await expect(page.getByRole('region', { name: 'Materiales pedidos' })).toHaveCount(0);
    await page.goto('/admin/ordenes?todas=1');
    await page.getByRole('searchbox').first().fill('perdida lavavajillas');
    await expect(page.getByText('Revisar pérdida del lavavajillas').first()).toBeVisible();
  });
});
