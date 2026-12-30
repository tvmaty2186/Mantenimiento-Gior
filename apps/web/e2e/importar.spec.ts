import { expect, test, type Page } from '@playwright/test';
import writeExcelFile from 'write-excel-file/node';
import { esperarSinProblemas, ingresar, elegirOpcion } from './ayudas';

async function excel(filas: Array<Array<string | number>>) {
  const datos = filas.map((f) => f.map((v) => ({ value: v, type: typeof v === 'number' ? Number : String })));
  return writeExcelFile(datos as never).toBuffer();
}

async function subir(page: Page, tipo: 'Locales' | 'Equipos' | 'Artículos de stock' | 'Herramientas' | 'Personal', nombre: string, contenido: Buffer) {
  await elegirOpcion(page.getByLabel('Qué querés importar'), { label: tipo });
  await page.getByLabel('Archivo de Excel (.xlsx)').setInputFiles({
    name: nombre,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: contenido,
  });
  await page.getByRole('button', { name: 'Revisar archivo' }).click();
}

test.describe('Importar desde Excel', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await ingresar(page);
    await page.goto('/admin/importar');
  });

  test('la plantilla se descarga como Excel', async ({ page }) => {
    const respuesta = await page.request.get('/admin/importar/plantilla/equipos');
    expect(respuesta.status()).toBe(200);
    expect(respuesta.headers()['content-type']).toContain('spreadsheetml');
    expect((await respuesta.body()).subarray(0, 2).toString()).toBe('PK'); // un .xlsx es un ZIP
  });

  test('con errores muestra cada problema y no guarda nada', async ({ page }) => {
    await subir(
      page,
      'Locales',
      'locales-con-errores.xlsx',
      await excel([
        ['Nombre *', 'Código', 'Latitud', 'Longitud'],
        ['Villa Urquiza', 'URQ', -34.57, ''],
        ['Flores', 'PAL', '', ''],
      ]),
    );
    // La que ya existe no es un problema: se saltea (ADR 184).
    await expect(page.getByText('1 de 2 filas tienen problemas.')).toBeVisible();
    await expect(page.getByText('Completá latitud y longitud, o dejá las dos vacías.')).toBeVisible();
    await expect(page.getByText('1 ya existe: se saltea')).toBeVisible();
    await expect(page.getByText('El código "PAL" ya existe en el sistema.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Importar', exact: true })).toHaveCount(0);
    await esperarSinProblemas(page, 'Importar con errores (escritorio)');
    await page.setViewportSize({ width: 360, height: 800 });
    await esperarSinProblemas(page, 'Importar con errores (celular)');
  });

  test('la plantilla no trae datos y explica cada columna (ADR 184)', async ({ page }) => {
    const { readSheet } = await import('read-excel-file/node');
    const archivo = await (await page.request.get('/admin/importar/plantilla/articulos')).body();
    const datos = await readSheet(archivo);
    expect(datos).toHaveLength(1); // solo los títulos
    expect(datos[0]?.[0]).toBe('Código *');
    const como = await readSheet(archivo, 'Cómo completar');
    expect(como.some((f) => f[0] === 'Categoría' && String(f[3]).includes('Repuesto'))).toBe(true);
    await elegirOpcion(page.getByLabel('Qué querés importar'), { label: 'Artículos de stock' });
    await page.getByText('Qué columnas lleva').click();
    await expect(page.getByRole('cell', { name: 'Unidad', exact: true })).toBeVisible();
  });

  test('importa las filas buenas y deja bajar las que fallan (ADR 184)', async ({ page }) => {
    await subir(
      page,
      'Artículos de stock',
      'articulos-mezclados.xlsx',
      await excel([
        ['Código *', 'Nombre *', 'Categoría', 'Unidad', 'Stock mínimo'],
        ['MEZ-01', 'Cinta mezclada', 'Insumo', 'u', 0],
        ['MEZ-02', 'Pegamento mezclado', 'Comida', 'u', 0],
        ['bur-01', 'Burlete que ya existe', 'Repuesto', 'm', 0],
      ]),
    );
    await expect(page.getByText('1 lista para importar')).toBeVisible();
    await expect(page.getByText('1 con problemas')).toBeVisible();
    await expect(page.getByText('1 ya existe: se saltea')).toBeVisible();
    const descarga = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Bajar las que fallan' }).click();
    expect((await descarga).suggestedFilename()).toBe('articulos-para-corregir.xlsx');
    await page.getByRole('button', { name: 'Importar (1)' }).click();
    await expect(page.getByText('Se importaron 1 artículos.').or(page.getByText('Se importó 1 artículo.'))).toBeVisible();
    await expect(page.getByText('Quedó 1 fila sin importar: corregila y subila de nuevo.')).toBeVisible();
    await esperarSinProblemas(page, 'Importar mezclado');
  });

  test('importa la planilla del grupo con marca, sociedad y CUIT (ADR 085)', async ({ page }) => {
    await subir(
      page,
      'Locales',
      'listado-locales.xlsx',
      await excel([
        ['Marca', 'Local', 'Localidad', 'Dirección', 'SOCIEDAD', 'CUIT'],
        ['Parrilla Sur', 'Núñez', 'CABA', 'Cabildo 4000', 'Sur Gastronómica SA', 30712345671],
        ['Parrilla Sur', 'Olivos', 'Vicente López', 'Maipú 2000', 'Sur Gastronómica SA', 30712345672],
      ]),
    );
    await expect(page.getByText('1 de 2 filas tienen problemas.')).toBeVisible();
    await expect(page.getByText('CUIT: no es válido (son 11 números y el último es el verificador).')).toBeVisible();
    await subir(
      page,
      'Locales',
      'listado-locales.xlsx',
      await excel([
        ['Marca', 'Local', 'Localidad', 'Dirección', 'SOCIEDAD', 'CUIT'],
        ['Parrilla Sur', 'Núñez', 'CABA', 'Cabildo 4000', 'Sur Gastronómica SA', 30712345671],
      ]),
    );
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    await expect(page.getByText('Se importaron 1 locales.').or(page.getByText('Se importó 1 local.'))).toBeVisible();
    await page.goto('/admin/locales');
    const fila = page.getByRole('row').filter({ hasText: 'Parrilla Sur Núñez' });
    await expect(fila).toContainText('Sur Gastronómica SA');
    await expect(fila).toContainText('30-71234567-1');
  });

  test('importa locales y después equipos que los usan', async ({ page }) => {
    await subir(
      page,
      'Locales',
      'locales.xlsx',
      await excel([
        ['Nombre *', 'Código', 'Dirección', 'Latitud', 'Longitud', 'Radio (m)'],
        ['Importado Almagro', 'ALM', 'Corrientes 3800', -34.6036, -58.4207, 120],
        ['Importado Boedo', 'BOE', 'San Juan 3500', '', '', ''],
      ]),
    );
    await expect(page.getByText('Las 2 filas están bien.')).toBeVisible();
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    await expect(page.getByText('Se importaron 2 locales.')).toBeVisible();

    await subir(
      page,
      'Equipos',
      'equipos.xlsx',
      await excel([
        ['Local *', 'Nombre *', 'Especialidad', 'Marca', 'Estado', 'Fecha de instalación'],
        ['ALM', 'Heladera importada', 'Refrigeración', 'Gafa', 'Operativo', '10/05/2022'],
        ['Importado Boedo', 'Horno importado', 'Cocción', '', 'Con falla', ''],
      ]),
    );
    await expect(page.getByText('Las 2 filas están bien.')).toBeVisible();
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    await expect(page.getByText('Se importaron 2 equipos.')).toBeVisible();

    await page.goto('/admin/equipos');
    await expect(page.getByText('Heladera importada')).toBeVisible();
    await expect(page.getByText('Horno importado')).toBeVisible();
  });

  test('importa artículos de stock y avisa los códigos que ya existen', async ({ page }) => {
    await subir(
      page,
      'Artículos de stock',
      'articulos-con-errores.xlsx',
      await excel([
        ['Código *', 'Nombre *', 'Categoría', 'Unidad', 'Stock mínimo'],
        ['bur-01', 'Burlete repetido', 'Repuesto', 'm', 2],
        ['FIL-AGUA', 'Filtro de agua importado', 'Comida', 'u', 1],
      ]),
    );
    await expect(page.getByText('El código "BUR-01" ya existe en el sistema.')).toBeVisible();
    await expect(page.getByText(/Categoría "Comida" no válida/)).toBeVisible();
    await expect(page.getByRole('button', { name: /^Importar/ })).toHaveCount(0);

    await subir(
      page,
      'Artículos de stock',
      'articulos.xlsx',
      await excel([
        ['Código *', 'Nombre *', 'Categoría', 'Unidad', 'Stock mínimo'],
        ['fil-agua', 'Filtro de agua importado', 'Insumo', 'u', 0], // mínimo 0: no suma alertas a stock.spec (datos compartidos)
        ['GUA-IMP', 'Guantes importados', 'EPP', 'par', ''],
      ]),
    );
    await expect(page.getByText('Las 2 filas están bien.')).toBeVisible();
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    await expect(page.getByText('Se importaron 2 artículos.')).toBeVisible();

    await page.goto('/admin/stock');
    await expect(page.getByText('Filtro de agua importado')).toBeVisible();
    await expect(page.getByText('Guantes importados')).toBeVisible();
  });

  test('un archivo que no es Excel se rechaza con un mensaje claro', async ({ page }) => {
    await page.getByLabel('Archivo de Excel (.xlsx)').setInputFiles({
      name: 'datos.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from('esto no es un excel'),
    });
    await page.getByRole('button', { name: 'Revisar archivo' }).click();
    await expect(page.getByText('No se pudo leer el archivo.')).toBeVisible();
  });

  test('importa herramientas con el lugar donde se guardan (informe 16/12)', async ({ page }) => {
    await subir(
      page,
      'Herramientas',
      'herramientas.xlsx',
      await excel([
        ['Código *', 'Nombre *', 'Marca', 'Dónde se guarda'],
        ['imp-tal', 'Taladro importado', 'Marca X', 'pañol central'],
        ['IMP-AMO', 'Amoladora importada', '', ''],
      ]),
    );
    await expect(page.getByText('Las 2 filas están bien.')).toBeVisible();
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    await expect(page.getByText('Se importaron 2 herramientas.')).toBeVisible();
    await page.goto('/admin/herramientas');
    await expect(page.getByText('Taladro importado')).toBeVisible();
  });

  test('revisa la planilla de personal: el rol tiene que existir', async ({ page }) => {
    await subir(
      page,
      'Personal',
      'personal.xlsx',
      await excel([
        ['Nombre *', 'Apellido', 'Mail', 'Teléfono', 'Rol *'],
        ['Persona', 'De prueba', 'prueba.importada@ejemplo.com', '', 'Técnico'],
        ['Sin', 'Contacto', '', '', 'Técnico'],
        ['Otra', 'Prueba', 'otra.prueba@ejemplo.com', '', 'Chofer'],
      ]),
    );
    await expect(page.getByText(/Rol "Chofer" no existe/)).toBeVisible();
    await expect(page.getByText('Poné el mail o el teléfono, para poder mandarle la invitación.')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Importar', exact: true })).toHaveCount(0);
  });

  test('importa personal sin mail ni teléfono: el perfil queda creado (ADR 110)', async ({ page }) => {
    await subir(
      page,
      'Personal',
      'personal.xlsx',
      await excel([
        ['Nombre *', 'Apellido', 'Mail', 'Teléfono', 'Rol *'],
        ['Ramiro', 'Sincontacto', '', '', 'Técnico'],
      ]),
    );
    await expect(page.getByText('Sin mail ni teléfono')).toBeVisible();
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    await expect(page.getByText('Se importó 1 persona.')).toBeVisible();
    await page.goto('/admin/personal');
    await expect(page.getByRole('row').filter({ hasText: 'Ramiro' }).filter({ hasText: 'No entró' })).toBeVisible();
  });
});
