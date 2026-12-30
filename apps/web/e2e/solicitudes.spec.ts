import { expect, test, type Page } from '@playwright/test';
import { confirmarYFirmar, elegirEnDesplegable, ingresar, irAlMenu, elegirOpcion } from './ayudas';

/** Pedidos de ropa, EPP, herramientas, repuestos y compras (ADR 035). */
/** Con stock para todo, Pedir por mail viene plegado (ADR 183): se abre si hace falta. */
async function abrirPedirPorMail(page: Page) {
  const plegado = page.getByText('Pedir por mail lo que falta (hay stock)');
  if (await plegado.isVisible()) await plegado.click();
}

test.describe('Pedidos', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el técnico pide guantes, el pañol toca Entregar y el técnico firma', async ({ page }) => {
    const motivo = `Se rompieron ${Math.random().toString(36).slice(2, 7)}`;
    await ingresar(page, 'tecnico@demo.gior');
    await irAlMenu(page, 'Materiales', 'Pedidos y entregas');
    await expect(page.getByRole('heading', { name: 'Pedidos y entregas', level: 1 })).toBeVisible();
    // Solo ve los suyos, sin botones para entregar.
    await expect(page.getByText('Tamara Técnica')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Entregar( |$)/ })).toHaveCount(0);
    await page.getByRole('link', { name: 'Nuevo pedido' }).click();
    await expect(page.getByLabel('Para quién')).toHaveCount(0);
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Elegí qué tipo de pedido es.')).toBeVisible();
    await elegirOpcion(page.getByLabel('Qué tipo de pedido'), { label: 'EPP' });
    await elegirEnDesplegable(page, /^Artículo 1/, 'GUA-NIT · Guantes de nitrilo');
    // Con un artículo elegido también se puede aclarar algo (ADR 167).
    await page.getByLabel(/^Descripción u observaciones/).fill('Los de puño largo');
    // La unidad del artículo queda a la vista.
    await page.getByLabel('Cantidad (caja)').fill('2');
    await page.getByLabel('Motivo').fill(motivo);
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Listo. Enviamos el pedido.')).toBeVisible();
    const guantes = page.getByRole('region', { name: 'Lo pedido' }).getByRole('row', { name: /Guantes de nitrilo/ });
    await expect(guantes.getByRole('cell', { name: '2', exact: true }).first()).toBeVisible();
    await expect(guantes).toContainText('caja');
    await expect(guantes).toContainText('Los de puño largo');
    // Nadie lo autoriza: ya está por resolver (ADR 169).
    await expect(page.getByRole('main').getByText('Por resolver', { exact: true }).first()).toBeVisible();
    const url = page.url();

    // El pañol lo ve en la lista, con lo que hay, y lo entrega en un toque.
    await ingresar(page);
    await page.goto('/admin/solicitudes');
    const tarjeta = page.getByRole('main').getByRole('listitem').filter({ hasText: motivo });
    await expect(tarjeta).toContainText('2 caja Guantes de nitrilo');
    await expect(tarjeta).toContainText(/Hay \d+/);
    await tarjeta.getByRole('button', { name: /^Entregar( |$)/ }).click();
    await expect(page.getByText('Listo. Tomás Técnico ya lo tiene en su app para firmar.')).toBeVisible();
    await expect(tarjeta).toHaveCount(0);
    // Se equivocó: lo deshace y vuelve a entregarlo.
    await page.getByRole('button', { name: 'Deshacer' }).first().click();
    await expect(tarjeta).toBeVisible();
    await tarjeta.getByRole('button', { name: /^Entregar( |$)/ }).click();
    await expect(page.getByText('Listo. Tomás Técnico ya lo tiene en su app para firmar.')).toBeVisible();

    // El técnico lo firma y recién ahí queda entregado (ADR 159).
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/solicitudes?ver=firmar');
    await tarjeta.getByRole('link', { name: 'Confirmar y firmar' }).click();
    await confirmarYFirmar(page);
    await page.goto(url);
    await expect(page.getByRole('main').getByText('Entregada', { exact: true }).first()).toBeVisible();
    await page.goto('/admin/avisos');
    await expect(page.getByText(/Ana Administradora te entregó: 2 caja Guantes de nitrilo/).first()).toBeVisible();
  });

  test('para retirar: el técnico firma al tenerlo y el pañol no registra nada más', async ({ page }) => {
    const que = `Mecha ${Math.random().toString(36).slice(2, 7)}`;
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/solicitudes/nueva');
    await elegirOpcion(page.getByLabel('Qué tipo de pedido'), { label: 'Insumo' });
    await page.getByLabel('Descripción u observaciones').fill(que);
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Listo. Enviamos el pedido.')).toBeVisible();
    const url = page.url();
    await ingresar(page);
    await page.goto(url);
    // "Avisar para retirar" está en Más (ADR 187) y abre la ventana con esa opción ya elegida.
    await page.getByRole('button', { name: 'Más acciones', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Avisar para retirar' }).click();
    await expect(page.getByLabel('Le aviso para que pase a retirarlo')).toBeChecked();
    await page.getByRole('button', { name: 'Avisar que está listo' }).click();
    await expect(page.getByText('Listo. Le avisamos a Tomás Técnico que pase a retirarlo.')).toBeVisible();
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/avisos');
    await expect(page.getByText('Tu pedido está listo para retirar').first()).toBeVisible();
    await page.goto(url);
    await page.getByRole('link', { name: 'Confirmar y firmar' }).click();
    await expect(page.getByText(/^Retiralo en .+ Cuando lo tengas, firmá\.$/)).toBeVisible();
    await confirmarYFirmar(page);
    await page.goto(url);
    await expect(page.getByRole('main').getByText('Entregada', { exact: true }).first()).toBeVisible();
  });

  test('no hay: a compras, llega, y se puede rechazar con motivo', async ({ page }) => {
    await ingresar(page, 'tecnico2@demo.gior');
    await page.goto('/admin/solicitudes/nueva');
    await elegirOpcion(page.getByLabel('Qué tipo de pedido'), { label: 'Ropa de trabajo' });
    await page.getByLabel('Descripción u observaciones').fill('Botines de seguridad');
    await page.getByLabel('Talle').fill('42');
    await page.getByLabel('Es urgente').check();
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Listo. Enviamos el pedido.')).toBeVisible();
    // Lo pedido en una tabla (ADR 140): descripción y talle en su columna.
    const renglon = page.getByRole('region', { name: 'Lo pedido' }).getByRole('row', { name: /Botines de seguridad/ });
    await expect(renglon.getByRole('cell', { name: '42', exact: true })).toBeVisible();
    const url = page.url();

    await ingresar(page);
    await page.goto('/admin/solicitudes?ver=resolver');
    const tarjeta = page.getByRole('region', { name: 'Urgentes' }).getByRole('listitem').filter({ hasText: 'Botines de seguridad' }).first();
    await tarjeta.getByRole('button', { name: 'Más acciones', exact: true }).click();
    await tarjeta.getByRole('menuitem', { name: 'Mandar a compras' }).click();
    await expect(page.getByText('Listo. El pedido de Tamara Técnica pasó a compras.')).toBeVisible();
    await page.goto(url);
    await page.getByRole('button', { name: 'Agregar comentario' }).click();
    await expect(page.getByText('Escribí un comentario.', { exact: true })).toBeVisible();
    await page.getByRole('region', { name: 'Agregar comentario' }).getByLabel('Comentario').fill('Pedidos al proveedor');
    await page.getByRole('button', { name: 'Agregar comentario' }).click();
    await expect(page.getByText('Pedidos al proveedor')).toBeVisible();
    await page.getByRole('button', { name: 'Más acciones', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Llegó' }).click();
    await expect(page.getByRole('main').getByText('Por resolver', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Más acciones', exact: true }).click();
    // El menú se maneja con el teclado: flecha abajo recorre y Escape cierra (ADR 187).
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await page.getByRole('button', { name: 'Más acciones', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Rechazar' }).click();
    const ventana = page.getByRole('dialog', { name: 'Rechazar o cancelar' });
    await ventana.getByRole('button', { name: 'Rechazar pedido' }).click();
    await expect(ventana.getByText('Contá por qué lo rechazás.')).toBeVisible();
    await ventana.getByLabel('Motivo').fill('Vinieron del talle equivocado');
    await ventana.getByRole('button', { name: 'Rechazar pedido' }).click();
    await expect(page.getByRole('main').getByText('Rechazada', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^Entregar( |$)/ })).toHaveCount(0);
  });

  test('el técnico cancela su pedido', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/solicitudes/sol-1');
    await expect(page.getByRole('button', { name: 'Rechazar' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Cancelar pedido' }).click();
    await page.getByRole('dialog', { name: 'Cancelar pedido' }).getByRole('button', { name: 'Cancelar pedido' }).click();
    await expect(page.getByRole('main').getByText('Cancelada', { exact: true }).first()).toBeVisible();
  });

  test('quien ve el stock lo ve al elegir el artículo', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/solicitudes/nueva');
    await page.getByRole('button', { name: /^Artículo 1/ }).click();
    await expect(page.getByRole('option', { name: /GUA-NIT · Guantes de nitrilo/ })).toContainText(/En stock: \d+/);
  });

  test('tipos y áreas: un pedido va directo a su área y se puede pasar a otra (ADR 096)', async ({ page }) => {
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

    // Tipo nuevo: lleva el local, lo atiende el área nueva.
    await page.getByRole('button', { name: 'Nuevo tipo de pedido' }).click();
    await page.getByLabel('Nombre').fill(`Lámparas ${sufijo}`);
    await elegirOpcion(page.getByLabel('Categoría'), { label: 'Repuesto' });
    await elegirOpcion(page.getByLabel('Lo atiende'), { label: `Suministro ${sufijo}` });
    await page.getByLabel('Lleva el local').check();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Tipo de pedido guardado.')).toBeVisible();

    // El técnico lo pide: sin local no sale; con local va directo al área.
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/solicitudes/nueva');
    await elegirOpcion(page.getByLabel('Qué tipo de pedido'), { label: `Lámparas ${sufijo}` });
    await elegirEnDesplegable(page, /^Artículo 1/, 'GUA-NIT · Guantes de nitrilo');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Este tipo de pedido lleva el local.')).toBeVisible();
    await elegirEnDesplegable(page, /^Local/, 'Belgrano');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Listo. Enviamos el pedido.')).toBeVisible();
    await expect(page.getByRole('main').getByText('Por resolver', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(`Suministro ${sufijo}`).first()).toBeVisible();
    const url = page.url();

    // El integrante recibe el aviso.
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/avisos');
    await expect(page.getByText(/Tomás Técnico necesita: 1 caja Guantes de nitrilo/).first()).toBeVisible();

    // El pañol la pasa a compras.
    await ingresar(page);
    await page.goto(url);
    // ADR 172: sin "Pasar a otro sector"; para comprar está A compras y para afuera, Pedir por mail.
    await expect(page.getByText('Pasar a otro sector')).toHaveCount(0);
    await expect(page.getByText(/^Pedir por mail/).first()).toBeVisible();
    await page.getByRole('button', { name: 'Más acciones', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Mandar a compras' }).click();
    await expect(page.getByRole('main').getByText('En compras', { exact: true }).first()).toBeVisible();
    // Fotos y archivos en el pedido.
    await expect(page.getByRole('heading', { name: 'Fotos y archivos' })).toBeVisible();
  });

  test('el pañol entrega una herramienta desde la solicitud y queda entregada (ADR 097)', async ({ page }) => {
    await ingresar(page, 'tecnico2@demo.gior');
    await page.goto('/admin/solicitudes/nueva');
    await elegirOpcion(page.getByLabel('Qué tipo de pedido'), { label: 'Herramienta' });
    await page.getByLabel('Descripción u observaciones').fill('Detector de fugas');
    await page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(page.getByText('Listo. Enviamos el pedido.')).toBeVisible();
    const url = page.url();

    await ingresar(page);
    await page.goto(url);
    await page.getByRole('link', { name: 'Elegir herramienta' }).click();
    await expect(page.getByRole('main').getByText('Por resolver', { exact: true }).first()).toBeVisible();
    const entregar = page.getByRole('region', { name: 'Prestar o asignar' });
    await entregar.getByRole('button', { name: 'Entregar herramienta' }).click();
    await expect(page.getByText('Elegí la herramienta.')).toBeVisible();
    // ADR 171: toda lista desplegable tiene Buscar.
    const herramienta = entregar.getByLabel('Herramienta', { exact: true });
    await herramienta.click();
    const nombre = (await page.getByRole('listbox').getByRole('option').nth(1).innerText()).split('\n')[0]!.trim();
    await page.getByRole('combobox', { name: 'Buscar en Herramienta' }).fill('zzzz');
    await expect(page.getByText('No hay opciones con ese nombre.')).toBeVisible();
    await page.getByRole('combobox', { name: 'Buscar en Herramienta' }).fill(nombre);
    await page.getByRole('listbox').getByRole('option').first().click();
    await expect(herramienta).toContainText(nombre);
    await entregar.getByRole('button', { name: 'Entregar herramienta' }).click();
    await expect(page.getByText('Listo. Le avisamos al técnico para que la confirme y firme en su app.')).toBeVisible();
    await expect(page.getByRole('main').getByText('Entregada', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Herramientas entregadas' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Prestar o asignar' })).toHaveCount(0);
  });

  test('pedir por mail: se eligen los artículos y sale el borrador con el PDF (ADR 143)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/solicitudes/sol-8');
    await abrirPedirPorMail(page);
    const region = page.getByRole('region', { name: 'Pedir por mail' });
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
    await abrirPedirPorMail(page);
    const region = page.getByRole('region', { name: 'Pedir por mail' });
    await region.getByLabel('Para (mail)').fill('compras@demo.gior, proveedor@otra.com');
    const bajada = page.waitForEvent('download');
    await region.getByRole('button', { name: 'Armar mail con PDF' }).click();
    await bajada;
    await page.reload();
    const para = region.getByLabel('Para (mail)');
    const lista = region.getByRole('list', { name: 'Mails usados antes' });
    await expect(para).toHaveValue('compras@demo.gior, proveedor@otra.com');
    await para.fill('');
    await para.pressSequentially('prov');
    await expect(lista.getByRole('button')).toHaveText(['proveedor@otra.com']);
    await lista.getByRole('button', { name: 'proveedor@otra.com' }).click();
    await expect(para).toHaveValue('proveedor@otra.com, ');
    await para.pressSequentially('comp');
    await lista.getByRole('button', { name: 'compras@demo.gior' }).click();
    await expect(para).toHaveValue('proveedor@otra.com, compras@demo.gior, ');
  });
});
