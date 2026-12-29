import { expect, test } from '@playwright/test';
import { confirmarYFirmar, elegirEnDesplegable, ingresar, irAlMenu } from './ayudas';

/** Solicitudes de ropa, EPP, herramientas, repuestos y compras (ADR 035). */
test.describe('Solicitudes', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el técnico pide guantes, coordinación aprueba, el pañol prepara y el técnico firma', async ({ page }) => {
    const motivo = `Se rompieron ${Math.random().toString(36).slice(2, 7)}`;
    await ingresar(page, 'tecnico@demo.gior');
    await irAlMenu(page, 'Materiales', 'Solicitudes');
    await expect(page.getByRole('heading', { name: 'Solicitudes', level: 1 })).toBeVisible();
    // Solo ve las suyas.
    await expect(page.getByRole('row', { name: /SOL-000003/ })).toHaveCount(0);
    await page.getByRole('link', { name: 'Nueva solicitud' }).click();
    await expect(page.getByLabel('Para quién')).toHaveCount(0);
    await page.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(page.getByText('Elegí qué tipo de pedido es.')).toBeVisible();
    await page.getByLabel('Qué tipo de pedido').selectOption({ label: 'EPP' });
    await elegirEnDesplegable(page, /^Artículo 1/, 'GUA-NIT · Guantes de nitrilo');
    // Con un artículo elegido también se puede aclarar algo (ADR 167).
    await page.getByLabel(/^Descripción u observaciones/).fill('Los de puño largo');
    // La unidad del artículo queda a la vista.
    await page.getByLabel('Cantidad (caja)').fill('2');
    await page.getByLabel('Motivo').fill(motivo);
    await page.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(page.getByText('Listo. Enviamos la solicitud.')).toBeVisible();
    const guantes = page.getByRole('region', { name: 'Lo pedido' }).getByRole('row', { name: /Guantes de nitrilo/ });
    await expect(guantes.getByRole('cell', { name: '2', exact: true })).toBeVisible();
    await expect(guantes).toContainText('caja');
    await expect(guantes).toContainText('Los de puño largo');
    const url = page.url();

    // Coordinación aprueba: hay stock, va al pañol.
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto(url);
    await page.getByRole('button', { name: 'Aprobar' }).click();
    await expect(page.getByText('Listo. Se actualizó la solicitud.')).toBeVisible();
    await expect(page.getByRole('main').getByText('En el pañol', { exact: true }).first()).toBeVisible();
    // Queda reservado en el depósito (ADR 096).
    await expect(page.getByTitle('Reservado: 2 caja')).toBeVisible();

    // El pañol (administración en la demo) arma la entrega y elige de qué depósito sale.
    await ingresar(page);
    await page.goto(url);
    await page.getByLabel('Dónde retira').selectOption({ label: 'Taller y pañol Barracas' });
    await page.getByLabel('Sale del depósito').selectOption({ label: 'Pañol central' });
    await page.getByRole('button', { name: 'Preparar entrega' }).click();
    await expect(page.getByText('Listo. Armamos la entrega y le avisamos para que la retire.')).toBeVisible();
    await page.getByRole('main').getByRole('link', { name: /^ENT-\d+$/ }).last().click();
    await page.getByRole('button', { name: 'Registrar entrega' }).click();
    await expect(page.getByText('Listo. Le avisamos al técnico para que confirme y firme en su app.')).toBeVisible();
    const entrega = page.url().replace(/\?.*$/, '');
    await expect(page.getByText('Por confirmar').first()).toBeVisible();

    // El técnico la firma y recién ahí queda entregada (ADR 159).
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto(entrega);
    await confirmarYFirmar(page);
    await page.goto(url);
    await expect(page.getByRole('main').getByText('Entregada', { exact: true }).first()).toBeVisible();

    // Recibió los avisos.
    await page.goto('/admin/avisos');
    await expect(page.getByText('Ya podés retirar tu pedido').first()).toBeVisible();
  });

  test('sin stock va a compras; compras avisa que llegó y el pañol puede rechazar con motivo', async ({ page }) => {
    await ingresar(page, 'tecnico2@demo.gior');
    await page.goto('/admin/solicitudes/nueva');
    await page.getByLabel('Qué tipo de pedido').selectOption({ label: 'Ropa de trabajo' });
    await page.getByLabel('Descripción u observaciones').fill('Botines de seguridad');
    await page.getByLabel('Talle').fill('42');
    await page.getByLabel('Es urgente').check();
    await page.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(page.getByText('Listo. Enviamos la solicitud.')).toBeVisible();
    // Lo pedido en una tabla (ADR 140): descripción y talle en su columna.
    const renglon = page.getByRole('region', { name: 'Lo pedido' }).getByRole('row', { name: /Botines de seguridad/ });
    await expect(renglon.getByRole('cell', { name: '42', exact: true })).toBeVisible();
    const url = page.url();

    await ingresar(page);
    await page.goto(url);
    await expect(page.getByText('No alcanza el stock de algún renglón: al aprobarla va a compras.')).toBeVisible();
    await page.getByRole('button', { name: 'Aprobar' }).click();
    await expect(page.getByRole('main').getByText('En compras', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Agregar comentario' }).click();
    await expect(page.getByText('Escribí un comentario.', { exact: true })).toBeVisible();
    await page.locator('textarea[name="comentario"]').fill('Pedidos al proveedor');
    await page.getByRole('button', { name: 'Agregar comentario' }).click();
    await expect(page.getByText('Pedidos al proveedor')).toBeVisible();
    await page.getByRole('button', { name: 'Llegó: al pañol' }).click();
    await expect(page.getByRole('main').getByText('En el pañol', { exact: true }).first()).toBeVisible();
    await page.locator('textarea[name="comentario"]').fill('Vinieron del talle equivocado');
    await page.getByRole('button', { name: 'Rechazar' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Rechazar solicitud' }).click();
    await expect(page.getByRole('main').getByText('Rechazada', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Aprobar' })).toHaveCount(0);
  });

  test('el técnico cancela su pedido y no puede aprobarlo', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/solicitudes');
    await page.getByRole('link', { name: 'SOL-000001' }).click();
    await expect(page.getByRole('button', { name: 'Aprobar' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Cancelar solicitud' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar solicitud' }).click();
    await expect(page.getByRole('main').getByText('Cancelada', { exact: true }).first()).toBeVisible();
  });

  test('quien ve el stock lo ve al elegir el artículo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/solicitudes/nueva');
    await page.getByRole('button', { name: /^Artículo 1/ }).click();
    await expect(page.getByRole('option', { name: /GUA-NIT · Guantes de nitrilo/ })).toContainText(/En stock: \d+/);
  });

  test('tipos y áreas: un tipo sin aprobación va directo a su área y se puede pasar a otra (ADR 096)', async ({ page }) => {
    const sufijo = Math.random().toString(36).slice(2, 6);
    await ingresar(page);
    await page.goto('/admin/solicitudes');
    await page.getByRole('link', { name: 'Tipos y sectores' }).click();
    await expect(page.getByRole('heading', { name: 'Tipos de pedido y sectores', level: 1 })).toBeVisible();

    // Área nueva con integrante.
    await page.getByRole('button', { name: 'Nuevo sector' }).click();
    await page.getByLabel('Nombre').fill(`Suministro ${sufijo}`);
    await page.getByLabel('Carlos Coordinador').check();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Sector guardado.')).toBeVisible();
    await expect(page.getByText(`Suministro ${sufijo}`)).toBeVisible();

    // Tipo nuevo: sin aprobación, lleva el local, lo atiende el área nueva.
    await page.getByRole('button', { name: 'Nuevo tipo de pedido' }).click();
    await page.getByLabel('Nombre').fill(`Lámparas ${sufijo}`);
    await page.getByLabel('Categoría').selectOption({ label: 'Repuesto' });
    await page.getByLabel('Lo atiende').selectOption({ label: `Suministro ${sufijo}` });
    await page.getByLabel('Necesita aprobación').uncheck();
    await page.getByLabel('Lleva el local').check();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Tipo de pedido guardado.')).toBeVisible();

    // El técnico lo pide: sin local no sale; con local va directo al área.
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/solicitudes/nueva');
    await page.getByLabel('Qué tipo de pedido').selectOption({ label: `Lámparas ${sufijo}` });
    // Un artículo con stock: así va al área del tipo y no a compras.
    await elegirEnDesplegable(page, /^Artículo 1/, 'GUA-NIT · Guantes de nitrilo');
    await page.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(page.getByText('Este tipo de pedido lleva el local.')).toBeVisible();
    await elegirEnDesplegable(page, /^Local/, 'Belgrano');
    await page.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(page.getByText('Listo. Enviamos la solicitud.')).toBeVisible();
    await expect(page.getByRole('main').getByText('En el pañol', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(`Suministro ${sufijo}`).first()).toBeVisible();
    await expect(page.getByText('Este tipo de pedido no necesita aprobación.')).toBeVisible();
    const url = page.url();

    // El integrante recibe el aviso.
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/avisos');
    await expect(page.getByText(new RegExp(`en Suministro ${sufijo}`)).first()).toBeVisible();

    // El pañol la pasa a compras.
    await ingresar(page);
    await page.goto(url);
    await page.getByLabel('Sector', { exact: true }).selectOption({ label: 'Compras' });
    await page.getByRole('button', { name: 'Pasar a otro sector' }).click();
    await expect(page.getByText('Listo. Se actualizó la solicitud.')).toBeVisible();
    await expect(page.getByRole('main').getByText('En compras', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Pasó a Compras.')).toBeVisible();
    // Fotos y archivos en la solicitud.
    await expect(page.getByRole('heading', { name: 'Fotos y archivos' })).toBeVisible();
  });

  test('el pañol entrega una herramienta desde la solicitud y queda entregada (ADR 097)', async ({ page }) => {
    await ingresar(page, 'tecnico2@demo.gior');
    await page.goto('/admin/solicitudes/nueva');
    await page.getByLabel('Qué tipo de pedido').selectOption({ label: 'Herramienta' });
    await page.getByLabel('Descripción u observaciones').fill('Detector de fugas');
    await page.getByRole('button', { name: 'Enviar solicitud' }).click();
    await expect(page.getByText('Listo. Enviamos la solicitud.')).toBeVisible();
    const url = page.url();

    await ingresar(page);
    await page.goto(url);
    await page.getByRole('button', { name: 'Aprobar' }).click();
    // Escrita a mano no tiene stock: va a compras y compras avisa que llegó.
    await expect(page.getByRole('main').getByText('En compras', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Llegó: al pañol' }).click();
    await expect(page.getByRole('main').getByText('En el pañol', { exact: true }).first()).toBeVisible();
    const entregar = page.getByRole('region', { name: 'Prestar o asignar' });
    await entregar.getByRole('button', { name: 'Entregar herramienta' }).click();
    await expect(page.getByText('Elegí la herramienta.')).toBeVisible();
    await entregar.getByLabel('Herramienta', { exact: true }).selectOption({ index: 1 });
    await entregar.getByRole('button', { name: 'Entregar herramienta' }).click();
    await expect(page.getByText('Listo. Le avisamos al técnico para que la confirme y firme en su app.')).toBeVisible();
    await expect(page.getByRole('main').getByText('Entregada', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Herramientas entregadas' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Prestar o asignar' })).toHaveCount(0);
  });

  test('pasar a otro sector por mail: se eligen los artículos y sale el borrador con el PDF (ADR 143)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/solicitudes/sol-8');
    const region = page.getByRole('region', { name: 'Pasar a otro sector' });
    await expect(region.getByRole('heading', { name: 'Pedir por mail' })).toBeVisible();
    // Viene con lo que falta entregar (otra prueba puede haber entregado una parte antes).
    await expect(region.getByLabel('Cantidad (u)')).toHaveValue(/^[1-9]\d*$/);
    await region.getByLabel('Cinta aisladora').uncheck();
    await region.getByRole('button', { name: 'Armar mail con PDF' }).click();
    await expect(region.getByText('Elegí al menos un artículo para el mail.')).toBeVisible();
    await region.getByLabel('Cinta aisladora').check();
    await region.getByLabel('Cantidad (u)').fill('1');
    await region.getByLabel('Para (mail)').fill('compras@demo.gior');
    const bajada = page.waitForEvent('download');
    await region.getByRole('button', { name: 'Armar mail con PDF' }).click();
    const archivo = await bajada;
    expect(archivo.suggestedFilename()).toBe('SOL-000008.eml');
    const eml = (await (await archivo.createReadStream()).toArray()).join('');
    expect(eml).toContain('X-Unsent: 1');
    expect(eml).toContain('To: compras@demo.gior');
    expect(eml).toContain('filename="SOL-000008.pdf"');
    const texto = Buffer.from(eml.split('Content-Transfer-Encoding: base64\r\n\r\n')[1]!.split('\r\n--')[0]!.replace(/\r\n/g, ''), 'base64').toString('utf8');
    expect(texto).toContain('1. 1 u Cinta aisladora');
  });

  test('Pedir por mail recuerda las direcciones usadas y las sugiere al escribir (ADR 143)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/solicitudes/sol-8');
    const region = page.getByRole('region', { name: 'Pasar a otro sector' });
    await region.getByLabel('Para (mail)').fill('compras@demo.gior, proveedor@otra.com');
    const bajada = page.waitForEvent('download');
    await region.getByRole('button', { name: 'Armar mail con PDF' }).click();
    await bajada;
    await page.reload();
    const para = region.getByLabel('Para (mail)');
    await para.fill('');
    await para.pressSequentially('prov');
    const lista = region.getByRole('list', { name: 'Mails usados antes' });
    await expect(lista.getByRole('button')).toHaveText(['proveedor@otra.com']);
    await lista.getByRole('button', { name: 'proveedor@otra.com' }).click();
    await expect(para).toHaveValue('proveedor@otra.com, ');
    await para.pressSequentially('comp');
    await lista.getByRole('button', { name: 'compras@demo.gior' }).click();
    await expect(para).toHaveValue('proveedor@otra.com, compras@demo.gior, ');
  });
});
