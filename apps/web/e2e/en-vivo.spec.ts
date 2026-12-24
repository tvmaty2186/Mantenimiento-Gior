import { expect, test, type Page } from '@playwright/test';
import { ingresar } from './ayudas';

/** Cuadrillas en vivo y vehículos (ADR 155). En la demo hoy Tomás está en Belgrano y Tamara en Recoleta. */
test.describe('Cuadrillas en vivo y vehículos', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
  });

  /** Otras pruebas arman y terminan cuadrillas de hoy: se arranca con los dos sueltos. */
  async function todosSueltos(page: Page) {
    await page.goto('/admin/tecnicos/cuadrillas');
    const sueltos = page.getByRole('region', { name: /Sin cuadrilla/ });
    if (!(await sueltos.getByText('Tomás Técnico').isVisible())) {
      await page.getByRole('button', { name: 'Terminar', exact: true }).first().click();
      await expect(sueltos).toContainText('Tomás Técnico');
    }
    await page.goto('/admin/tecnicos/en-vivo');
    await expect(page.getByRole('heading', { name: 'Cuadrillas en vivo' })).toBeVisible();
  }
  const lista = (page: Page) => page.getByRole('region', { name: 'Técnicos', exact: true });

  test('arrastrar para armar y sacar, darle un vehículo y abrir la ficha', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await todosSueltos(page);
    const belgrano = page.getByRole('listitem', { name: 'Belgrano', exact: true });
    await expect(belgrano).toContainText('Parrilla Sur');
    await expect(belgrano).toContainText('Sin cuadrilla · Tomás');

    // Tamara, arrastrada sobre Tomás: quedan en cuadrilla.
    const tamara = lista(page).getByRole('listitem').filter({ hasText: 'Tamara Técnica' });
    await tamara.dragTo(belgrano);
    await expect(page.getByText('Cuadrilla armada. Les llegó el aviso para confirmar.')).toBeVisible();
    await expect(belgrano).toContainText(/Cuadrilla \d+ · Tomás/);

    // Vehículo de la cuadrilla y quién maneja.
    await belgrano.getByRole('button', { name: /^Acciones de cuadrilla: Cuadrilla/ }).click();
    await page.getByRole('menuitem', { name: /vehículo/ }).click();
    const ventana = page.getByRole('dialog', { name: /^Vehículo: Cuadrilla/ });
    await expect(ventana.getByText('Kangoo 3')).toHaveCount(0);
    await ventana.getByLabel(/^Partner 2/).check();
    await ventana.getByLabel('Quién maneja').selectOption({ label: 'Tomás Técnico' });
    await ventana.getByRole('button', { name: 'Guardar vehículo' }).click();
    await expect(page.getByText('Listo. Les llegó el aviso con el vehículo.')).toBeVisible();
    await expect(belgrano).toContainText('Partner 2');

    // La ficha.
    await belgrano.getByRole('button', { name: 'Ficha de Tomás Técnico' }).click();
    const ficha = page.getByRole('dialog', { name: 'Tomás Técnico' });
    await expect(ficha).toContainText('Con Tamara Técnica');
    await expect(ficha).toContainText('Maneja Tomás Técnico');
    await ficha.getByRole('tab', { name: 'Historial' }).click();
    await expect(ficha.getByRole('tab', { name: 'Historial' })).toHaveAttribute('aria-selected', 'true');
    await ficha.getByRole('button', { name: 'Cerrar' }).click();

    // Soltada en la lista, sale de la cuadrilla.
    await tamara.dragTo(lista(page).getByRole('heading', { name: 'Técnicos' }));
    await expect(page.getByText('Listo. La cuadrilla quedó actualizada.')).toBeVisible();
    await expect(belgrano).toContainText('Sin cuadrilla · Tomás');
  });

  test('dibujo y mapa', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/tecnicos/en-vivo');
    await page.getByRole('link', { name: 'Mapa', exact: true }).click();
    await expect(page).toHaveURL(/ver=mapa/);
    await expect(page.getByText('Mostrar en el mapa')).toBeVisible();
    await page.getByRole('link', { name: 'Dibujo', exact: true }).click();
    await expect(page.getByRole('region', { name: 'En la calle' })).toBeVisible();
  });

  test('cargar un vehículo, corregir la patente y darlo de baja', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/tecnicos/en-vivo');
    await page.locator('#contenido').getByRole('link', { name: 'Vehículos', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/vehiculos$/);
    await page.getByLabel('Nombre').fill('Trafic 9');
    await page.getByLabel('Patente').fill('ab');
    await page.getByRole('button', { name: 'Agregar vehículo' }).click();
    await expect(page.getByText('Revisá la patente: AB123CD o ABC123.')).toBeVisible();
    await page.getByLabel('Patente').fill('ag 777-hh');
    await page.getByRole('button', { name: 'Agregar vehículo' }).click();
    const fila = page.getByRole('listitem', { name: 'Trafic 9' });
    await expect(fila).toContainText('AG777HH');
    await expect(fila).toContainText('Libre');
    await fila.getByRole('button', { name: 'Editar Trafic 9' }).click();
    await page.getByRole('list', { name: 'Vehículos' }).getByLabel('Activo').uncheck();
    await page.getByRole('button', { name: 'Guardar vehículo' }).click();
    await expect(fila).toContainText('Inactivo');
  });

  test('el supervisor regional la ve; el técnico y el encargado no', async ({ page }) => {
    await ingresar(page, 'supervisor@demo.gior');
    await page.goto('/admin/tecnicos/en-vivo');
    await expect(page.getByRole('heading', { name: 'Cuadrillas en vivo' })).toBeVisible();
    expect((await page.goto('/admin/vehiculos'))?.status()).toBe(404);
    await ingresar(page, 'tecnico@demo.gior');
    expect((await page.goto('/admin/tecnicos/en-vivo'))?.status()).toBe(404);
    await ingresar(page, 'encargado@demo.gior');
    await page.goto('/admin/tecnicos/en-vivo');
    await expect(page.getByRole('heading', { name: 'Cuadrillas en vivo' })).toHaveCount(0);
  });
});
