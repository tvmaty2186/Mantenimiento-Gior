import { expect, test, type Page } from '@playwright/test';
import { completarNuevaOt, elegirEnDesplegable, ingresar } from './ayudas';

/** Crea una OT en Palermo sin técnico y devuelve su dirección. */
async function crearSinTecnico(page: Page, titulo: string) {
  await page.goto('/admin/ordenes/nueva?local=loc-palermo');
  await page.getByLabel('Título', { exact: true }).fill(titulo);
  await completarNuevaOt(page, { tecnico: null });
  await page.getByRole('button', { name: 'Crear OT' }).click();
  await expect(page).toHaveURL(/creada=para-asignar/);
  await expect(page.getByText('Asignala abajo o dejala para el coordinador regional.')).toBeVisible();
  return new URL(page.url()).pathname;
}

/** Proveedores (ADR 164) y asignación del supervisor regional (ADR 165). */
test.describe('Proveedores', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('coordinación carga un proveedor, lo habilita y lo edita', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/proveedores');
    await page.getByRole('button', { name: 'Agregar proveedor' }).click();
    const ventana = page.getByRole('dialog', { name: 'Agregar proveedor' });
    await ventana.getByRole('button', { name: 'Guardar proveedor' }).click();
    await expect(ventana.getByText('Escribí el nombre.')).toBeVisible();
    await expect(ventana.getByText('Elegí al menos una especialidad.')).toBeVisible();
    await ventana.getByLabel('Nombre').fill('Vidrios Rápidos');
    await ventana.getByRole('button', { name: 'Especialidades', exact: true }).click();
    await page.getByRole('listbox').getByRole('option').first().click();
    await page.keyboard.press('Escape');
    await ventana.getByLabel('Teléfono').fill('11 5555-0707');
    await ventana.getByLabel('Lo puede asignar el coordinador regional').check();
    await ventana.getByRole('button', { name: 'Guardar proveedor' }).click();
    const tarjeta = page.getByRole('listitem', { name: 'Vidrios Rápidos' });
    await expect(tarjeta.getByText('Lo asigna también el coordinador regional')).toBeVisible();
    await expect(tarjeta.getByRole('link', { name: 'WhatsApp: Vidrios Rápidos' })).toHaveAttribute('href', /wa\.me/);

    await tarjeta.getByRole('button', { name: 'Editar Vidrios Rápidos' }).click();
    const edicion = page.getByRole('dialog', { name: 'Vidrios Rápidos' });
    await edicion.getByLabel('Lo puede asignar el coordinador regional').uncheck();
    await edicion.getByRole('button', { name: 'Guardar proveedor' }).click();
    await expect(tarjeta.getByText('Lo asignan solo el gerente y el jefe de área')).toBeVisible();
  });

  test('la OT sin técnico le llega al supervisor regional y él asigna un proveedor habilitado', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    const ruta = await crearSinTecnico(page, 'Pileta tapada');

    await ingresar(page, 'supervisor@demo.gior');
    await page.goto('/admin/avisos');
    await expect(page.getByText('Para asignar: Pileta tapada')).toBeVisible();
    await page.goto('/admin/ordenes');
    await page.getByRole('link', { name: 'Ver para asignar' }).click();
    await expect(page.getByRole('row', { name: /Pileta tapada/ })).toContainText('Sin asignar');

    await page.goto(ruta);
    const seccion = page.getByRole('region', { name: 'Proveedor' });
    await seccion.getByRole('button', { name: 'Proveedor', exact: true }).click();
    // Solo ve los que coordinación habilitó.
    await expect(page.getByRole('option', { name: /Destapes del Sur/ })).toBeVisible();
    await expect(page.getByRole('option', { name: /Frío Norte/ })).toHaveCount(0);
    await page.getByRole('option', { name: /Destapes del Sur/ }).click();
    await page.keyboard.press('Escape');
    await seccion.getByRole('button', { name: 'Asignar proveedor' }).click();
    await expect(seccion.getByText('11 5555-0303')).toBeVisible();
    await expect(page.getByText('Asignada', { exact: true }).locator('visible=true').first()).toBeVisible();

    await seccion.getByRole('button', { name: 'Trabajo terminado' }).click();
    const ventana = page.getByRole('dialog', { name: 'Trabajo terminado' });
    await ventana.getByRole('button', { name: 'Trabajo terminado' }).click();
    await expect(ventana.getByText('Contá qué se hizo (al menos 3 letras).')).toBeVisible();
    await ventana.getByLabel('Qué hizo').fill('Destapó la cañería principal');
    await ventana.getByRole('button', { name: 'Trabajo terminado' }).click();
    await expect(page).toHaveURL(/estado=finalizada/);
    await expect(page.getByText('Finalizada', { exact: true }).locator('visible=true').first()).toBeVisible();
  });

  test('el supervisor regional asigna solo a sus técnicos a cargo', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    const ruta = await crearSinTecnico(page, 'Cambiar burlete');
    await ingresar(page, 'supervisor@demo.gior');
    await page.goto(ruta);
    const seccion = page.getByRole('region', { name: 'Técnicos asignados' });
    await seccion.getByRole('button', { name: 'Técnicos', exact: true }).click();
    await expect(page.getByRole('option', { name: /Tamara Técnica/ })).toBeVisible();
    await expect(page.getByRole('option', { name: /Tomás Técnico/ })).toHaveCount(0);
    await page.getByRole('option', { name: /Tamara Técnica/ }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByText('La asignación se guardó.')).toBeVisible();
    await expect(page.getByText('Asignada', { exact: true }).locator('visible=true').first()).toBeVisible();
  });

  test('coordinación cambia y quita el proveedor', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    const ruta = await crearSinTecnico(page, 'Freezer no enfría');
    const seccion = page.getByRole('region', { name: 'Proveedor' });
    await elegirEnDesplegable(seccion, 'Proveedor', 'Frío Norte Service');
    await seccion.getByRole('button', { name: 'Asignar proveedor' }).click();
    await expect(seccion.getByText('11 5555-0404')).toBeVisible();

    // El supervisor regional lo ve, pero no lo cambia: lo eligió coordinación.
    await ingresar(page, 'supervisor@demo.gior');
    await page.goto(ruta);
    await expect(seccion.getByText('Frío Norte Service')).toBeVisible();
    await expect(seccion.getByRole('button', { name: 'Quitar proveedor' })).toHaveCount(0);

    await ingresar(page, 'coordinador@demo.gior');
    await page.goto(ruta);
    await seccion.getByRole('button', { name: 'Quitar proveedor' }).click();
    await expect(seccion.getByText(/^Antes: Frío Norte Service/)).toBeVisible();
    await expect(page.getByText('Nueva', { exact: true }).locator('visible=true').first()).toBeVisible();
  });
});
