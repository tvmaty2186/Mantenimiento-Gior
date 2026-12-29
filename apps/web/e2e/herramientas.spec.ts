import { expect, test } from '@playwright/test';
import { abrirHistorial, confirmarYFirmar, elegirEnDesplegable, ingresar, irAlMenu, elegirOpcion } from './ayudas';

/** Herramientas con código, asignaciones y préstamos (ADR 036). */
test.describe('Herramientas', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test('el pañol da de alta, presta, el técnico firma, se extiende y recibe la devolución dañada', async ({ page }) => {
    const codigo = `HE-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    await ingresar(page);
    await irAlMenu(page, 'Materiales', 'Herramientas');
    await expect(page.getByRole('heading', { name: 'Herramientas', level: 1 })).toBeVisible();
    // El préstamo vencido de la demo se ve marcado.
    await expect(page.getByRole('row', { name: /PIN-01/ }).getByText('Préstamo vencido')).toBeVisible();

    await page.getByRole('link', { name: 'Nueva herramienta' }).click();
    await page.getByRole('button', { name: 'Crear herramienta' }).click();
    await expect(page.getByText('Escribí el nombre.')).toBeVisible();
    await page.getByLabel('Código').fill(codigo);
    await page.getByLabel('Nombre de la herramienta').fill('Llave dinamométrica');
    // Al crearla solo se dice dónde se guarda: darla a un técnico es otro paso.
    await expect(page.getByLabel('Asignación o préstamo')).toHaveCount(0);
    await page.getByRole('button', { name: 'Crear herramienta' }).click();
    await expect(page.getByText('Elegí dónde se guarda.')).toBeVisible();
    await elegirEnDesplegable(page, 'Dónde se guarda', 'Pañol central');
    await page.getByRole('button', { name: 'Crear herramienta' }).click();
    await expect(page.getByText('Listo. Se guardó la herramienta.')).toBeVisible();
    await expect(page.getByRole('heading', { name: `${codigo} · Llave dinamométrica` })).toBeVisible();
    const url = page.url();
    await expect(page.getByRole('region', { name: 'Dónde está' }).getByText('Pañol central').first()).toBeVisible();

    // Cambiar de lugar: queda en el historial.
    await elegirEnDesplegable(page, 'Nuevo lugar', 'Taller Barracas');
    await page.getByRole('button', { name: 'Cambiar de lugar' }).click();
    await expect(page.getByText('Listo. Se cambió el lugar.')).toBeVisible();
    await abrirHistorial(page);
    await expect(page.getByText('Cambio de lugar')).toBeVisible();

    // Préstamo: en el panel no firma nadie, el técnico la firma en su app (ADR 159).
    const entregar = page.getByRole('region', { name: 'Prestar o asignar' });
    await elegirEnDesplegable(entregar, 'Técnico', 'Tomás Técnico');
    await expect(entregar.getByRole('img', { name: 'Firma' })).toHaveCount(0);
    await entregar.getByLabel('Motivo').fill('Ajuste de compresor');
    await entregar.getByRole('button', { name: 'Entregar herramienta' }).click();
    await expect(page.getByText('Listo. Le avisamos al técnico para que la confirme y firme en su app.')).toBeVisible();
    await expect(page.getByText('Por confirmar', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirmar y firmar' })).toHaveCount(0);
    await expect(page.getByRole('main').getByText('Prestada', { exact: true }).first()).toBeVisible();

    // El técnico la firma.
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto(url.replace(/\?.*$/, ''));
    await confirmarYFirmar(page);
    await ingresar(page);
    await page.goto(url.replace(/\?.*$/, ''));
    await abrirHistorial(page);
    await expect(page.getByText('Recibida y firmada')).toBeVisible();
    await expect(page.getByText('Por confirmar', { exact: true })).toHaveCount(0);

    // Extender el préstamo.
    await page.getByRole('button', { name: 'Extender préstamo' }).click();
    await expect(page.getByText('Listo. Se extendió el préstamo.')).toBeVisible();
    await abrirHistorial(page);
    await expect(page.getByText('Préstamo extendido')).toBeVisible();

    // Devuelve dañada: pide nota y va a reparación.
    await elegirOpcion(page.getByLabel('Cómo volvió'), { label: 'Dañada' });
    await expect(page.getByRole('img', { name: 'Firma' })).toHaveCount(1); // Solo la de la recepción, en el Historial.
    await page.getByRole('button', { name: 'Registrar devolución' }).click();
    await expect(page.getByText('Contá qué le pasó.')).toBeVisible();
    await page.getByRole('region', { name: 'Devolución' }).getByLabel('Notas').fill('Se trabó el mecanismo');
    await page.getByRole('button', { name: 'Registrar devolución' }).click();
    // Vuelve en el momento; el técnico la firma en su app (ADR 160).
    await expect(page.getByText('Listo. Le avisamos al técnico para que firme la devolución en su app.')).toBeVisible();
    await abrirHistorial(page);
    await expect(page.getByText('Falta la firma', { exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByText('En reparación', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Se trabó el mecanismo')).toBeVisible();

    // Reparada: vuelve a estar disponible.
    await elegirOpcion(page.getByLabel('Nuevo estado'), { label: 'Disponible' });
    await page.getByRole('button', { name: 'Cambiar estado' }).click();
    await expect(page.getByText('Listo. Se cambió el estado.')).toBeVisible();
    await page.goto(url);
    await expect(page.getByRole('heading', { name: 'Prestar o asignar', level: 2 })).toBeVisible();
    // Volvió a su lugar.
    await expect(page.getByRole('region', { name: 'Dónde está' }).getByText('Taller Barracas').first()).toBeVisible();

    // El técnico recibió el aviso.
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/avisos');
    await expect(page.getByText('Te prestaron: Llave dinamométrica').first()).toBeVisible();
    await expect(page.getByText('Devolviste: Llave dinamométrica').first()).toBeVisible();
  });

  test('si el técnico no la recibió, lo dice y vuelve a estar disponible (ADR 159)', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/herramientas/nueva');
    const codigo = `HE-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    await page.getByLabel('Código').fill(codigo);
    await page.getByLabel('Nombre de la herramienta').fill('Crimpeadora');
    await elegirEnDesplegable(page, 'Dónde se guarda', 'Pañol central');
    await page.getByRole('button', { name: 'Crear herramienta' }).click();
    await expect(page.getByText('Listo. Se guardó la herramienta.')).toBeVisible();
    const url = page.url().replace(/\?.*$/, '');
    await elegirEnDesplegable(page.getByRole('region', { name: 'Prestar o asignar' }), 'Técnico', 'Tomás Técnico');
    await page.getByRole('button', { name: 'Entregar herramienta' }).click();
    await expect(page.getByText('Listo. Le avisamos al técnico para que la confirme y firme en su app.')).toBeVisible();
    await page.goto('/admin/herramientas');
    await expect(page.getByRole('row', { name: new RegExp(codigo) }).getByText('Por confirmar')).toBeVisible();
    // Sin firmar, para deshacerla no hace falta la firma del técnico.
    await page.goto(url);
    await expect(page.getByText('Todavía no firmó que la recibió: no hace falta su firma.')).toBeVisible();

    await ingresar(page, 'tecnico@demo.gior');
    await page.goto(url);
    await page.getByText('No lo recibí').click();
    await page.getByLabel('Qué pasó').fill('Me dieron otra');
    await page.getByRole('button', { name: 'Avisar que no llegó' }).click();
    await expect(page.getByText('Listo. Le avisamos al pañol que no lo recibiste.')).toBeVisible();

    await ingresar(page);
    await page.goto(url);
    await abrirHistorial(page);
    await expect(page.getByText('No la recibió', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Prestar o asignar' })).toBeVisible();
  });

  test('el técnico ve solo lo suyo y no puede entregar', async ({ page }) => {
    await ingresar(page, 'tecnico@demo.gior');
    await page.goto('/admin/herramientas');
    await expect(page.getByRole('row', { name: /TAL-01/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /PIN-01/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Nueva herramienta' })).toHaveCount(0);
    await page.getByRole('link', { name: 'TAL-01' }).click();
    await expect(page.getByRole('heading', { name: 'TAL-01 · Taladro percutor' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Registrar devolución' })).toHaveCount(0);
    const r = await page.goto('/admin/herramientas/her-pinza');
    expect(r?.status()).toBe(404);
    await page.goto('/admin/herramientas/a-cargo');
    await expect(page.getByRole('heading', { name: 'Tomás Técnico' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tamara Técnica' })).toHaveCount(0);
  });

  test('qué tiene cada técnico: herramientas, préstamos vencidos y EPP recibido', async ({ page }) => {
    await ingresar(page);
    await page.goto('/admin/herramientas');
    await page.getByRole('link', { name: 'Qué tiene cada uno' }).click();
    await expect(page.getByRole('heading', { name: 'Qué tiene cada técnico', level: 1 })).toBeVisible();
    const tamara = page.getByRole('region', { name: 'Tamara Técnica' });
    await expect(tamara.getByText('Pinza amperométrica')).toBeVisible();
    await expect(tamara.getByText('Préstamo vencido').first()).toBeVisible();
    await expect(tamara.getByText('Ropa de trabajo talle M')).toBeVisible();
    // Guantes entregados hace 35 días, con reposición cada 30: hay que reponerlos (RF-STK-09).
    const guantes = tamara.getByRole('listitem').filter({ hasText: 'Guantes de nitrilo' });
    await expect(guantes.getByText('Hay que reponer')).toBeVisible();
    await expect(guantes.getByText(/^Reponer el \d{2}\/\d{2}\/\d{4}$/)).toBeVisible();
    await expect(tamara.getByRole('listitem').filter({ hasText: 'Botines de seguridad' }).getByText('Hay que reponer')).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Tomás Técnico' }).getByText('Juego de manómetros')).toBeVisible();
  });
});
