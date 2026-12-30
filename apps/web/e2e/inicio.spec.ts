import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** Inicio: lo de todos los días y, al final, Configuración (ADR 059). */
test('Inicio: botones de uso diario y Configuración al final', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ingresar(page);
  await page.goto('/admin');
  const nombres = await page.getByRole('navigation', { name: 'Aplicaciones' }).getByRole('link').allInnerTexts();
  expect(nombres.map((n) => n.trim())).toEqual([
    'Tablero', 'Reportes', 'Tickets', 'Órdenes de trabajo', 'Informes diarios', 'Agenda', 'Preventivos',
    'Locales', 'Equipos', 'Documentos',
    'Todo el personal', 'Técnicos', 'Cuadrillas en vivo', 'Proveedores', 'Seguimiento GPS',
    'Stock', 'Herramientas', 'Pedidos y entregas',
    'Configuración',
  ]);
  await page.screenshot({ path: process.env.CAPTURA_INICIO ?? 'test-results/inicio.png', fullPage: true });
});

test('el menú de arriba sigue el orden y los grupos de Inicio', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ingresar(page);
  await page.goto('/admin');
  const menu = page.getByRole('navigation', { name: 'Menú principal' });
  const grupos = await menu.getByRole('button').allInnerTexts();
  expect(grupos.map((g) => g.trim())).toEqual(['Operación', 'Activos', 'Personal', 'Materiales', 'Configuración']);
  const abrir = async (grupo: string) => {
    await menu.getByRole('button', { name: grupo }).click();
    const nombres = (await page.locator(`#menu-${grupo.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()}`).getByRole('link').allInnerTexts()).map((n) => n.trim());
    await page.keyboard.press('Escape');
    return nombres;
  };
  expect(await abrir('Operación')).toEqual(['Tickets', 'Órdenes de trabajo', 'Informes diarios', 'Nueva recorrida', 'Agenda', 'Preventivos']);
  expect(await abrir('Materiales')).toEqual(['Stock', 'Depósitos', 'Herramientas', 'Entregar', 'Auditorías', 'Pedidos y entregas']);
  // Los vehículos son activos, como los equipos (ADR 184).
  expect(await abrir('Activos')).toContain('Vehículos');
  const config = await abrir('Configuración');
  expect(config[0]).toBe('Ver todo');
  expect(config.filter((n) => ['Mi empresa', 'Roles y permisos', 'Historial'].includes(n))).toEqual(['Mi empresa', 'Roles y permisos', 'Historial']);
  await menu.getByRole('button', { name: 'Configuración' }).click();
  await menu.getByRole('link', { name: 'Ver todo' }).click();
  await expect(page).toHaveURL(/\/admin\/configuracion$/);
  await expect(menu.getByRole('button', { name: 'Configuración' })).toHaveClass(/font-semibold/);
});

test('Configuración agrupa lo que se arma una vez', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ingresar(page);
  await page.goto('/admin');
  await page.getByRole('navigation', { name: 'Aplicaciones' }).getByRole('link', { name: 'Configuración' }).click();
  await expect(page.getByRole('heading', { name: 'Configuración', level: 1 })).toBeVisible();
  const grupos = {
    Empresa: ['Empresas', 'Mi empresa', 'Marca'],
    Personas: ['Roles y permisos', 'Especialidades', 'Compartir enlaces'],
    'Lugares y datos': ['Locales', 'Equipos', 'Sitios', 'Importar'],
    Trabajo: ['Tipos de equipo', 'Formularios', 'Despacho'],
    Control: ['Historial', 'Errores'],
  };
  for (const [grupo, apps] of Object.entries(grupos)) {
    const nombres = await page.getByRole('region', { name: grupo }).getByRole('link').allInnerTexts();
    expect(nombres.map((n) => n.trim()), grupo).toEqual(apps);
  }
  await page.getByRole('region', { name: 'Personas' }).getByRole('link', { name: 'Especialidades' }).click();
  await expect(page).toHaveURL(/\/admin\/areas$/);
});

test('lo que salió de Inicio se encuentra en su pantalla madre', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ingresar(page);
  await page.goto('/admin/tablero');
  await page.locator('#contenido').getByRole('link', { name: 'Reportes', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/reportes$/);
  await page.goto('/admin/tecnicos');
  await expect(page.locator('#contenido').getByRole('link', { name: 'Invitar', exact: true })).toHaveAttribute('href', '/admin/usuarios/invitar');
  await page.locator('#contenido').getByRole('link', { name: 'Turnos y guardias', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/turnos$/);
  await page.goto('/admin/herramientas');
  await page.locator('#contenido').getByRole('link', { name: 'Auditorías', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/auditorias$/);
});

test('el técnico ve sus turnos en Inicio y no un Configuración casi vacío', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ingresar(page, 'tecnico@demo.gior');
  await page.goto('/admin');
  const nombres = (await page.getByRole('navigation', { name: 'Aplicaciones' }).getByRole('link').allInnerTexts()).map((n) => n.trim());
  expect(nombres).toContain('Turnos y guardias');
  expect(nombres).not.toContain('Configuración');
});

test('el encargado ve pocos botones y sin Configuración', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ingresar(page, 'encargado@demo.gior');
  await page.goto('/admin');
  const nombres = (await page.getByRole('navigation', { name: 'Aplicaciones' }).getByRole('link').allInnerTexts()).map((n) => n.trim());
  expect(nombres).not.toContain('Configuración');
  expect(nombres.length).toBeLessThanOrEqual(8);
  await page.goto('/admin/configuracion');
  await expect(page.getByRole('heading', { name: 'Configuración', level: 1 })).toHaveCount(0);
});

/** Ningún nombre de aplicación se corta a mitad de palabra (ej.: "Especialidade / s"). */
for (const [ruta, ancho] of [360, 768, 1280].flatMap((a) => [['/admin', a], ['/admin/configuracion', a]] as const)) {
  test(`${ruta}: nombres sin cortar palabras a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 900 });
    await ingresar(page);
    await page.goto(ruta);
    const cortados = await page
      .locator('main ul a > span:last-child')
      .evaluateAll((spans) =>
        spans
          .filter((s) => {
            const alto = parseFloat(getComputedStyle(s).lineHeight);
            const renglones = Math.round(s.getBoundingClientRect().height / alto);
            return renglones > (s.textContent ?? '').trim().split(/\s+/).length;
          })
          .map((s) => s.textContent),
      );
    expect(cortados).toEqual([]);
  });
}
