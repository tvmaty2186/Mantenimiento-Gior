import { expect, test } from '@playwright/test';
import { abrirHistorial, ingresar, elegirOpcion } from './ayudas';

/** Vehículos (ADR 156). En la demo: Kangoo 1 la usa Tomás, Partner 2 está libre y Kangoo 3 dada de baja. */
test.describe('Vehículos', () => {
  test.beforeEach(async ({ page }) => {
    await ingresar(page);
  });

  test('ver cómo está cada uno y quién lo tenía un día', async ({ page }) => {
    await page.goto('/admin/tecnicos/en-vivo');
    await page.locator('#contenido').getByRole('link', { name: 'Vehículos', exact: true }).click();
    const kangoo = page.getByRole('listitem', { name: 'Kangoo 1', exact: true });
    await expect(kangoo).toContainText('Lo tiene Tomás Técnico');
    await expect(kangoo).toContainText('Combustible mal');
    await kangoo.getByRole('link', { name: 'Ver Kangoo 1' }).click();
    await expect(page.getByRole('heading', { name: 'Kangoo 1', level: 1 })).toBeVisible();
    const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000 - 3 * 3_600_000).toISOString().slice(0, 10).split('-').reverse().join('/');
    await page.getByLabel('Día').fill(hace(8));
    await page.getByLabel(/^Hora/).fill('10:32');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Tamara Técnica' })).toBeVisible();
  });

  test('agregar un vehículo, corregir la patente y darlo de baja', async ({ page }) => {
    await page.goto('/admin/vehiculos');
    await page.getByRole('button', { name: 'Agregar vehículo' }).click();
    const nuevo = page.getByRole('dialog', { name: 'Agregar vehículo' });
    await nuevo.getByLabel('Nombre').fill('Trafic 9');
    await nuevo.getByLabel(/^Patente/).fill('ab');
    await nuevo.getByLabel(/^Kilómetros/).fill('12.500');
    await nuevo.getByRole('button', { name: 'Guardar vehículo' }).click();
    await expect(nuevo.getByText('Revisá la patente: AB123CD o ABC123.')).toBeVisible();
    await nuevo.getByLabel(/^Patente/).fill('ag 777-hh');
    await nuevo.getByRole('button', { name: 'Guardar vehículo' }).click();
    const tarjeta = page.getByRole('listitem', { name: 'Trafic 9' });
    await expect(tarjeta).toContainText('AG777HH');
    await expect(tarjeta).toContainText('12.500 km');
    await expect(tarjeta).toContainText('Libre');
    await tarjeta.getByRole('link', { name: 'Ver Trafic 9' }).click();
    await page.getByRole('button', { name: 'Editar vehículo' }).click();
    const editar = page.getByRole('dialog', { name: 'Trafic 9' });
    await editar.getByLabel('Activo').uncheck();
    await editar.getByRole('button', { name: 'Guardar vehículo' }).click();
    await expect(page.getByRole('region', { name: 'Trafic 9' })).toContainText('Inactivo');
  });

  test('crear un evento a mano y marcarlo hecho; evento automático', async ({ page }) => {
    await page.goto('/admin/vehiculos/veh-1?ver=pendientes');
    await expect(page.getByText('Le llega ahora a Tomás Técnico. Si cambia de mano, pasa a quien lo reciba.')).toBeVisible();
    await page.getByLabel('Qué hay que hacer').fill('Cambiar escobillas');
    await page.getByRole('button', { name: 'Crear y avisar' }).click();
    const evento = page.getByRole('listitem', { name: 'Cambiar escobillas' });
    await expect(evento).toContainText('Lo pidió');
    await evento.getByRole('button', { name: 'Hecho: Cambiar escobillas' }).click();
    await expect(await abrirHistorial(page, 'Ya hechos')).toContainText('Cambiar escobillas');

    await page.goto('/admin/vehiculos/eventos');
    await expect(page.getByRole('listitem', { name: 'Cambio de aceite' })).toContainText('Cada 10.000 km · avisa 500 km antes');
    await page.getByRole('button', { name: 'Agregar evento' }).click();
    const v = page.getByRole('dialog', { name: 'Agregar evento' });
    await v.getByLabel('Qué hay que hacer').fill('Service de los 100.000');
    await elegirOpcion(v.getByLabel('Cuándo toca'), { label: 'Al llegar a un kilometraje' });
    await v.getByRole('button', { name: 'Guardar evento' }).click();
    await expect(v.getByText('Escribí los kilómetros: 10.000.')).toBeVisible();
    await v.getByLabel('Cuántos kilómetros').fill('100.000');
    await elegirOpcion(v.getByLabel('Para cuál'), { label: 'Kangoo 1' });
    await v.getByRole('button', { name: 'Guardar evento' }).click();
    await expect(page.getByRole('listitem', { name: 'Service de los 100.000' })).toContainText('Al llegar a 100.000 km');
  });

  test('cargar una multa: el sistema dice quién lo llevaba', async ({ page }) => {
    await page.goto('/admin/vehiculos');
    await page.getByRole('button', { name: 'Cargar multa' }).click();
    const v = page.getByRole('dialog', { name: 'Cargar multa' });
    await elegirOpcion(v.getByLabel('Vehículo'), { label: 'Kangoo 1' });
    const dia = new Date(Date.now() - 5 * 86_400_000 - 3 * 3_600_000).toISOString().slice(0, 10).split('-').reverse().join('/');
    await v.getByLabel('Día').fill(dia);
    await expect(v.getByText('Lo tenía Tamara Técnica.')).toBeVisible();
    await expect(v.getByLabel('Quién lo llevaba')).toHaveAttribute('data-valor', 'usr-tec2');
    await v.getByLabel('Motivo').fill('Mal estacionado');
    await v.getByLabel(/^Importe/).fill('45.000');
    await v.getByRole('button', { name: 'Guardar multa' }).click();
    await expect(page.getByText('Multa guardada.')).toBeVisible();
    await page.goto('/admin/vehiculos/veh-1?ver=multas');
    const multa = page.getByRole('listitem', { name: 'Mal estacionado' });
    await expect(multa).toContainText('$ 45.000');
    await expect(multa).toContainText('Tamara Técnica · Todavía no contestó');
    await multa.getByRole('button', { name: 'Editar multa: Mal estacionado' }).click();
    const e = page.getByRole('dialog', { name: 'Editar multa' });
    await e.getByLabel(/^Fecha de pago/).fill(dia);
    await e.getByRole('button', { name: 'Guardar multa' }).click();
    await expect(multa).toContainText('Pagada');
  });
});
