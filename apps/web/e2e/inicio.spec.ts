import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

/** Inicio ordena las aplicaciones de lo más general a lo más particular (ADR 057). */
test('Inicio: botones de lo más general a lo más particular', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await ingresar(page);
  await page.goto('/admin');
  const nombres = await page.getByRole('navigation', { name: 'Aplicaciones' }).getByRole('link').allInnerTexts();
  expect(nombres.map((n) => n.trim())).toEqual([
    'Empresas', 'Marca', 'Mi empresa',
    'Sitios', 'Locales', 'Equipos', 'Importar', 'Documentos',
    'Usuarios', 'Roles y permisos', 'Especialidades', 'Técnicos', 'Turnos y guardias',
    'Stock', 'Herramientas', 'Auditorías', 'Entregas', 'Solicitudes',
    'Formularios', 'Preventivos', 'Agenda', 'Tickets', 'Despacho', 'Órdenes de trabajo', 'Seguimiento GPS',
    'Tablero', 'Reportes', 'Historial',
  ]);
  await page.screenshot({ path: process.env.CAPTURA_INICIO ?? 'test-results/inicio.png', fullPage: true });
});
