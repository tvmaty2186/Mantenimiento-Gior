import { expect, test } from '@playwright/test';
import { ingresar, elegirEnDesplegable, elegirOpcion } from './ayudas';

test.describe('Tickets de los locales', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el encargado crea un ticket desde su portal, con la especialidad del equipo, y escribe en el hilo', async ({ page }) => {
    await ingresar(page, 'encargado@demo.gior');
    // Solo ve los pedidos de su local.
    await page.goto('/local/pedidos');
    await expect(page.getByText('Pierde agua la bacha de la cocina')).toBeVisible();
    await expect(page.getByText('Salta la térmica del tablero')).toHaveCount(0);

    // Los tickets se crean desde el portal (ADR 134 y 135); el panel lo devuelve ahí.
    await page.goto('/admin/tickets/nuevo');
    await expect(page).toHaveURL(/\/local\/nuevo$/);
    await elegirOpcion(page.getByLabel(/¿Qué equipo\?/), { label: 'Cámara frigorífica' });
    await page.getByLabel('Contá el problema').fill('No enfría');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Listo, recibimos tu pedido.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Cámara frigorífica – no enfría');
    const pedido = new URL(page.url()).pathname.split('/').pop()!;

    await page.getByLabel('Escribí un mensaje').fill('Está a 12 grados.');
    await page.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Mensajes' })).toContainText('Está a 12 grados.');
    // El local no gestiona: no ve "Crear OT".
    await expect(page.getByRole('button', { name: 'Crear OT' })).toHaveCount(0);

    // Administración lo ve con la especialidad del equipo.
    await ingresar(page);
    await page.goto(`/admin/tickets/${pedido}`);
    const datos = page.getByRole('region', { name: 'Datos del ticket' });
    await expect(datos).toContainText('Refrigeración');
    await expect(datos).toContainText('Cámara frigorífica');
    await expect(datos).toContainText('Abierto');
  });

  test('desde la ficha del equipo se reporta una falla', async ({ page }) => {
    // El coordinador regional arma la OT desde la ficha (ADR 202), con el local y el equipo elegidos.
    await ingresar(page, 'supervisor@demo.gior');
    await page.goto('/admin/equipos/eq-emp-demo-1-2');
    await page.getByRole('link', { name: 'Nueva OT' }).click();
    await expect(page.getByRole('button', { name: /^Local/ })).toHaveText('Palermo Soho');
    // Y el ticket con el equipo en la dirección también viene elegido (así llega desde el QR).
    await page.goto('/admin/tickets/nuevo?equipo=eq-emp-demo-1-2');
    await expect(page.getByRole('button', { name: /^Equipo/ })).toHaveText('Horno convector');
  });

  test('administración revisa el ticket y crea la OT', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tickets');
    await page.getByRole('link', { name: 'TK-000001' }).click();
    await page.getByRole('button', { name: 'Pasar a revisión' }).click();
    await expect(page.getByText('El ticket quedó: En revisión.')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Datos del ticket' })).toContainText('En revisión');
    // Clasifica: cambia la especialidad.
    await elegirEnDesplegable(page, /^Especialidad/, 'Gas');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('El ticket se actualizó.')).toBeVisible();

    // Formulario corto: técnico y fecha antes de crear (pedido de la prueba).
    await page.getByRole('button', { name: 'Crear OT' }).click();
    // Sin formulario no se crea (ADR 158).
    await page.locator('form').filter({ has: page.getByLabel('Programada para (opcional)') }).getByRole('button', { name: 'Crear OT' }).click();
    await expect(page.getByText('Elegí al menos un formulario.')).toBeVisible();
    await elegirEnDesplegable(page, 'Formularios a completar', 'Control de cámara frigorífica');
    await page.getByRole('button', { name: 'Técnicos (opcional)', exact: true }).click();
    await page.getByRole('listbox').getByRole('option', { name: /Tamara Técnica/ }).click();
    await page.keyboard.press('Escape');
    const formulario = page.locator('form').filter({ has: page.getByLabel('Programada para (opcional)') });
    // La fecha se escribe con máscara dd/mm/aaaa hh:mm (ADR 082).
    await page.getByLabel('Programada para (opcional)').pressSequentially('150120271000');
    await formulario.getByRole('button', { name: 'Crear OT' }).click();
    // Crea la OT, le suma el formulario, le pone fecha y la asigna: tarda un poco más que antes.
    await expect(page.getByRole('heading', { level: 1, name: /^OT-\d{6}/ })).toBeVisible({ timeout: 20_000 });
    await expect(page).toHaveURL(/\/admin\/ordenes\/.*creada=1/);
    await expect(page.getByText('Pierde agua la bacha de la cocina').first()).toBeVisible();
    await expect(page.getByRole('region', { name: 'Técnicos asignados' })).toContainText('Tamara Técnica');
    // En la ficha, fecha y hora van por separado (ADR 133).
    await expect(page.getByLabel('Fecha (opcional)', { exact: true })).toHaveValue('15/01/2027');
    await expect(page.getByLabel('Hora (opcional)', { exact: true })).toHaveValue('10:00');
    await page.getByRole('link', { name: 'Ver ticket' }).click();
    const datos = page.getByRole('region', { name: 'Datos del ticket' });
    await expect(datos).toContainText('Con OT');
    await expect(datos.getByRole('link', { name: /^OT-/ })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Conversación' })).toContainText('Se creó la OT-');
  });

  test('varios tickets del mismo local van en una sola OT (ADR 118)', async ({ page }) => {
    await ingresar(page);
    const crearTicket = async (titulo: string) => {
      await page.goto('/admin/tickets/nuevo');
      await elegirEnDesplegable(page, 'Local', 'Palermo Soho');
      await page.getByLabel('Qué pasa').fill(titulo);
      await page.getByRole('button', { name: 'Enviar ticket' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toContainText(titulo);
      return page.url().split('?')[0]!;
    };
    await crearTicket('Junta 1: azulejo flojo');
    const t3 = await crearTicket('Junta 3: zócalo roto');
    await crearTicket('Junta 4: luz del pasillo');
    await crearTicket('Junta 2: canilla gotea');

    // Desde el ticket 2: Crear OT sumando el 1, con título propio.
    await page.getByRole('button', { name: 'Crear OT' }).click();
    await page.getByRole('button', { name: 'Sumar otros tickets del local (opcional)', exact: true }).click();
    await page.getByRole('listbox').getByRole('option', { name: /Junta 1: azulejo flojo/ }).click();
    await page.keyboard.press('Escape');
    await page.getByLabel('Título de la OT (opcional)').fill('Arreglos del martes');
    await elegirEnDesplegable(page, 'Formularios a completar', 'Control de cámara frigorífica');
    await page.locator('form').filter({ has: page.getByLabel('Título de la OT (opcional)') }).getByRole('button', { name: 'Crear OT' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^OT-\d{6} · Arreglos del martes/ })).toBeVisible({ timeout: 20_000 });
    const ot = page.url().split('?')[0]!;
    const lista = page.getByRole('region', { name: 'Tickets de esta OT' });
    await expect(lista).toContainText('Junta 1: azulejo flojo');
    await expect(lista).toContainText('Junta 2: canilla gotea');

    // Desde el ticket 3: sumarlo a esa OT, que todavía no empezó.
    await page.goto(t3);
    await page.getByRole('button', { name: 'Crear OT' }).click();
    await elegirEnDesplegable(page, '¿En qué OT? (opcional)', 'Arreglos del martes');
    await expect(page.getByLabel(/^Programada para/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Sumar a la OT' }).click();
    await expect(page.getByText('Los tickets quedaron en esta OT.')).toBeVisible({ timeout: 20_000 });
    await expect(lista).toContainText('Junta 3: zócalo roto');

    // Desde la OT: "Sumar tickets" con el 4.
    await page.getByRole('button', { name: 'Sumar tickets' }).click();
    await page.getByRole('button', { name: 'Tickets del local', exact: true }).click();
    await page.getByRole('listbox').getByRole('option', { name: /Junta 4: luz del pasillo/ }).click();
    await page.keyboard.press('Escape');
    await lista.getByRole('button', { name: 'Sumar a la OT' }).click();
    await expect(page.getByText('Los tickets quedaron en esta OT.')).toBeVisible({ timeout: 20_000 });
    await expect(lista).toContainText('Junta 4: luz del pasillo');
    expect(page.url().split('?')[0]).toBe(ot);
    // El ticket cuenta en su hilo a qué OT se sumó.
    await lista.getByRole('link', { name: /Junta 4/ }).click();
    await expect(page.getByRole('region', { name: 'Conversación' })).toContainText('Se sumó a la OT-');
  });

  test('la IA sugiere cómo clasificar y una persona la aplica', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tickets/tk-3');
    const seccion = page.getByRole('region', { name: 'Sugerencia de la IA' });
    await expect(seccion).toBeVisible();
    await seccion.getByRole('button', { name: 'Pedir sugerencia' }).click();
    await expect(page.getByText('La IA dejó una sugerencia.', { exact: false })).toBeVisible();
    const tarjeta = page.getByTestId('sugerencia-ia');
    await expect(tarjeta).toContainText('Electricidad');
    await expect(tarjeta).toContainText('Técnico sugerido');
    // El borrador va al cuadro de la conversación: lo manda una persona.
    await tarjeta.getByRole('button', { name: 'Usar como respuesta' }).click();
    await expect(page.getByLabel('Mensaje')).toHaveValue(/recibimos el pedido/);
    await tarjeta.getByRole('button', { name: 'Aplicar sugerencia' }).click();
    await expect(page.getByText('El ticket se actualizó.')).toBeVisible();
    await expect(page.getByTestId('sugerencia-ia')).toHaveCount(0);
  });

  test('unir un ticket a otro y rechazar pide motivo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tickets/tk-3');
    await page.getByRole('button', { name: 'Rechazar' }).click();
    await page.getByRole('button', { name: 'Rechazar ticket' }).click();
    await expect(page.getByText('Contá el motivo del rechazo.')).toBeVisible();
    await page.getByRole('button', { name: 'No, dejar como está' }).click();

    await page.getByRole('button', { name: 'Unir a otro' }).click();
    await elegirOpcion(page.getByLabel('Ticket al que se une'), { label: 'TK-000001 · Pierde agua la bacha de la cocina' });
    await page.getByRole('button', { name: 'Unir tickets' }).click();
    const datos = page.getByRole('region', { name: 'Datos del ticket' });
    await expect(datos).toContainText('Unido a otro');
    await expect(datos.getByRole('link', { name: 'TK-000001' })).toBeVisible();
    await expect(page.getByLabel('Mensaje')).toHaveCount(0);
  });

  test('el encargado reabre un ticket resuelto contando por qué', async ({ page }) => {
    // Desde su portal (ADR 134): el panel lo manda al mismo pedido del portal.
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/tickets/tk-2');
    await expect(page).toHaveURL(/\/local\/tickets\/tk-2$/);
    await expect(page.getByText('Si quedó bien, cerralo.', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Reabrir' }).click();
    await page.getByRole('button', { name: 'Reabrir' }).click();
    await expect(page.getByText('Contá por qué sigue el problema.')).toBeVisible();
    await page.getByLabel('Motivo').fill('Volvió a hacer ruido a la noche');
    await page.getByRole('button', { name: 'Reabrir' }).click();
    await expect(page).toHaveURL(/\/local\/tickets\/tk-2\?estado=en_revision$/);
    await expect(page.getByText('Tu pedido quedó: Recibido.')).toBeVisible();
    // El cambio va en la línea de tiempo, en palabras del encargado (ADR 181).
    await expect(page.getByRole('region', { name: 'Qué pasó con el pedido' })).toContainText('Se volvió a abrir: Volvió a hacer ruido a la noche');
  });
});

test.describe('Tickets técnicos (ADR 202)', () => {
  test('el coordinador regional los filtra, ve qué hace falta y crea la OT', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page, 'supervisor@demo.gior');
    await page.goto('/admin/tickets');
    await page.getByRole('link', { name: 'Técnicos', exact: true }).click();
    await expect(page).toHaveURL(/tipo=tecnico/);
    await expect(page.getByRole('link', { name: 'TK-000012' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'TK-000011' })).toHaveCount(0);

    await page.getByRole('link', { name: 'TK-000012' }).click();
    const datos = page.getByRole('region', { name: 'Datos del ticket' });
    await expect(datos).toContainText('Técnico');
    await expect(datos).toContainText('Un proveedor');
    await expect(datos).toContainText('Lo encontró');
    await page.getByRole('button', { name: 'Crear OT' }).click();
    await elegirEnDesplegable(page, 'Formularios a completar', 'Control de cámara frigorífica');
    await page.locator('form').filter({ has: page.getByLabel('Programada para (opcional)') }).getByRole('button', { name: 'Crear OT' }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^OT-\d{6} · La llave de gas/ })).toBeVisible({ timeout: 20_000 });
  });

  test('el encargado lo ve en su portal, pero no lo firma, no escribe ni lo cierra', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/local/tickets/tk-12');
    await expect(page.getByText('Lo reportó un técnico')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Lo que encontró el técnico' })).toBeVisible();
    await expect(page.getByLabel('Escribí un mensaje')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Cerrar pedido' })).toHaveCount(0);
  });
});
