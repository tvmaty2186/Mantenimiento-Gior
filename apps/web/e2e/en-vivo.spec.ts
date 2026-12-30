import { expect, test, type Page } from '@playwright/test';
import { ingresar, elegirOpcion } from './ayudas';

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
    // Tamara sigue en otro local: la cuadrilla se marca separada (ADR 183).
    await expect(belgrano).toContainText(/Cuadrilla \d+ (\(separados\) )?· Tomás/);

    // Vehículo de la cuadrilla: se lo dan a uno, que lo recibe en la app (ADR 156).
    await belgrano.getByRole('button', { name: /^Acciones de cuadrilla: Cuadrilla/ }).click();
    await page.getByRole('menuitem', { name: /vehículo/ }).click();
    const ventana = page.getByRole('dialog', { name: /^Vehículo: Cuadrilla/ });
    await expect(ventana.getByText('Kangoo 3')).toHaveCount(0);
    await ventana.getByLabel(/^Partner 2/).check();
    await elegirOpcion(ventana.getByLabel('Quién lo lleva'), { label: 'Tomás Técnico' });
    await ventana.getByRole('button', { name: 'Darle el vehículo' }).click();
    await expect(page.getByText('Listo. Le llegó el aviso para que lo reciba.')).toBeVisible();

    // La ficha.
    await belgrano.getByRole('button', { name: 'Ficha de Tomás Técnico' }).click();
    const ficha = page.getByRole('dialog', { name: 'Tomás Técnico' });
    await expect(ficha).toContainText('Con Tamara Técnica');
    await expect(ficha).toContainText('Tomás Técnico');
    await ficha.getByRole('tab', { name: 'Historial' }).click();
    await expect(ficha.getByRole('tab', { name: 'Historial' })).toHaveAttribute('aria-selected', 'true');
    await ficha.getByRole('button', { name: 'Cerrar' }).click();

    // Soltada en la lista, sale de la cuadrilla.
    await tamara.dragTo(lista(page).getByRole('heading', { name: 'Técnicos' }));
    await expect(page.getByText('Listo. La cuadrilla quedó actualizada.')).toBeVisible();
    await expect(belgrano).toContainText('Sin cuadrilla · Tomás');
  });

  test('ordenar y filtrar la lista de técnicos', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/tecnicos/en-vivo');
    const filas = lista(page).getByRole('listitem');
    await expect(filas.filter({ hasText: 'Tomás Técnico' })).toBeVisible();
    const total = await filas.count();
    const nombre = lista(page).getByRole('button', { name: /^Ordenar y filtrar por Nombre/ });
    const menu = page.getByRole('dialog', { name: 'Autofiltro de Nombre' });

    await nombre.click();
    await menu.getByRole('button', { name: 'Ordenar Z → A' }).click();
    await expect(filas.first()).toContainText('Tomás Técnico');

    await nombre.click();
    await menu.getByText('Más opciones').click();
    await menu.getByLabel('Contiene').fill('tamara');
    await menu.getByRole('button', { name: 'Aplicar' }).click();
    await expect(filas).toHaveCount(1);
    await expect(filas).toContainText('Tamara Técnica');
    await expect(lista(page)).toContainText(`Mostrando 1 de ${total}`);
    await lista(page).getByRole('button', { name: 'Borrar filtros' }).click();
    await expect(filas).toHaveCount(total);

    // Por estado: están todos los estados, aunque ahora no haya nadie así.
    await lista(page).getByRole('button', { name: /^Ordenar y filtrar por Estado/ }).click();
    const estado = page.getByRole('dialog', { name: 'Autofiltro de Estado' });
    await expect(estado.getByLabel('Sin ubicación hoy')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(estado).toHaveCount(0);

    // El orden queda al volver a entrar.
    await page.reload();
    await expect(filas.first()).toContainText('Tomás Técnico');
  });

  test('dibujo y mapa', async ({ page }) => {
    await ingresar(page, 'coordinador@demo.gior');
    await page.goto('/admin/tecnicos/en-vivo');
    await page.getByRole('link', { name: 'Mapa', exact: true }).click();
    await expect(page).toHaveURL(/ver=mapa/);
    await expect(page.getByRole('button', { name: 'Capas' })).toBeVisible();
    await page.getByRole('link', { name: 'Dibujo', exact: true }).click();
    await expect(page.getByRole('region', { name: 'En la calle' })).toBeVisible();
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
