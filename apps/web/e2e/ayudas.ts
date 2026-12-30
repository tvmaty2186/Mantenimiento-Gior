import { expect, type Locator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export const ANCHOS = [320, 390, 768, 1024, 1440] as const;

/**
 * Los técnicos trabajan desde la app y en producción no entran a la web (ADR 136). En modo demo, las pruebas que
 * recorren sus pantallas web entran con la cookie de pruebas; `sinCookieTecnico` prueba lo que ve un técnico de verdad.
 */
export async function ingresar(
  page: Page,
  email = 'admin@demo.gior',
  contrasena = 'demo1234',
  { sinCookieTecnico = false, tecnicoWeb = false }: { sinCookieTecnico?: boolean; tecnicoWeb?: boolean } = {},
) {
  if ((tecnicoWeb || /^tecnico\d*@/.test(email)) && !sinCookieTecnico) {
    await page.context().addCookies([{ name: 'gior_pruebas_tecnico_web', value: '1', domain: '127.0.0.1', path: '/' }]);
  } else {
    await page.context().clearCookies({ name: 'gior_pruebas_tecnico_web' });
  }
  await page.goto('/ingresar');
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="contrasena"]').fill(contrasena);
  await page.locator('button[type="submit"]').click();
  // El encargado entra a su portal (ADR 068); el técnico sin la cookie de pruebas, a "Entrá desde la app" (ADR 136); el resto, al panel.
  await page.waitForURL(/\/(admin|local|solo-app)/);
}

export interface Problema {
  regla: string;
  detalle: string;
}

/**
 * Controles de diseño del doc 11 §13, medidos en el navegador:
 * 1. Ningún texto se sale de su caja (salvo truncado intencional con title).
 * 2. Ningún botón con el texto en dos líneas.
 * 3. Texto del botón centrado y con al menos 8 px de aire a cada lado.
 * 4. Ningún elemento interactivo encimado sobre otro.
 * 5. En pantallas angostas (< 600 px) los objetivos táctiles miden al menos 44 px de alto.
 * 6. La página no tiene desplazamiento horizontal (las tablas se desplazan dentro de su caja).
 * 7. Todo campo de contraseña tiene su botón para ver la contraseña.
 */
export async function controlarDiseno(page: Page): Promise<Problema[]> {
  // Esperar la fuente y dos cuadros: los anchos automáticos se recalculan con la fuente real.
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  return page.evaluate(() => {
    const problemas: { regla: string; detalle: string }[] = [];
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      // Los textos solo para lectores de pantalla (sr-only, 1 px) no se miden.
      // checkVisibility(): lo que está dentro de un <details> cerrado no se ve aunque tenga tamaño.
      return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && el.checkVisibility();
    };
    const nombre = (el: Element) =>
      `${el.tagName.toLowerCase()}「${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40)}」`;

    // 7. Contraseñas con botón para verla
    for (const campo of document.querySelectorAll<HTMLInputElement>('input[type="password"]')) {
      const boton = campo.id ? document.querySelector(`button[aria-controls="${CSS.escape(campo.id)}"]`) : null;
      if (!boton || !visible(boton)) {
        problemas.push({ regla: 'contrasena-sin-ver', detalle: campo.name || campo.id || 'contraseña' });
      }
    }

    // 6. Sin desplazamiento horizontal de la página
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth + 1) {
      problemas.push({ regla: 'sin-scroll-horizontal', detalle: `${doc.scrollWidth} > ${doc.clientWidth}` });
    }

    // Elementos dentro de contenedores con scroll propio (tablas) pueden quedar fuera de vista: se ignoran.
    const dentroDeScroll = (el: Element) => {
      let p = el.parentElement;
      while (p && p !== document.body) {
        const s = getComputedStyle(p);
        if (/(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth) return true;
        p = p.parentElement;
      }
      return false;
    };

    // 1. Desborde de texto
    const textos = document.querySelectorAll<HTMLElement>('button, a, label, h1, h2, h3, p, td, th, span, option');
    for (const el of textos) {
      if (!visible(el) || el.tagName === 'OPTION') continue;
      const s = getComputedStyle(el);
      const truncadoIntencional = s.textOverflow === 'ellipsis' && el.hasAttribute('title');
      if (truncadoIntencional || s.overflowX === 'auto' || s.overflowX === 'scroll') continue;
      if (el.scrollWidth > el.clientWidth + 1 && s.display !== 'inline') {
        problemas.push({ regla: 'texto-desborda', detalle: `${nombre(el)} ${el.scrollWidth}>${el.clientWidth}` });
      }
    }

    // 2 y 3. Botones
    const botones = [...document.querySelectorAll<HTMLElement>('button, a[role="button"], [data-boton]')].filter(visible);
    for (const b of botones) {
      const texto = (b.textContent ?? '').trim();
      if (!texto) continue; // botones de solo ícono
      // Solo los nodos de texto (el ícono no cuenta como línea).
      const recorrido = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      const rects: DOMRect[] = [];
      for (let n = recorrido.nextNode(); n; n = recorrido.nextNode()) {
        if (!(n.textContent ?? '').trim() || !visible(n.parentElement!)) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        let propios = [...r.getClientRects()].filter((x) => x.width > 0);
        // Recorte intencional con "…" (dato largo, doc 11 §4.4): el texto visible termina donde termina su caja.
        const padre = n.parentElement!;
        const sp = getComputedStyle(padre);
        if (sp.textOverflow === 'ellipsis' && padre.hasAttribute('title')) {
          const caja = padre.getBoundingClientRect();
          propios = propios.map((x) => new DOMRect(x.left, x.top, Math.max(0, Math.min(x.right, caja.right) - x.left), x.height));
        }
        rects.push(...propios);
      }
      if (rects.length === 0) continue;
      const tops = rects.map((r) => r.top);
      if (Math.max(...tops) - Math.min(...tops) > 6) problemas.push({ regla: 'boton-dos-lineas', detalle: nombre(b) });
      const rb = b.getBoundingClientRect();
      const rt = {
        left: Math.min(...rects.map((r) => r.left)),
        right: Math.max(...rects.map((r) => r.right)),
        top: Math.min(...rects.map((r) => r.top)),
        bottom: Math.max(...rects.map((r) => r.bottom)),
        width: 1,
      };
      if (rt.width > 0 && rb.width > 40) {
        const izq = rt.left - rb.left;
        const der = rb.right - rt.right;
        // Botones sin borde ni fondo (títulos de tabla, enlaces): el aire lo da el contenedor.
        const eb = getComputedStyle(b);
        const esEnlaceTexto = parseFloat(eb.borderLeftWidth) === 0 && eb.backgroundColor === 'rgba(0, 0, 0, 0)';
        if (!esEnlaceTexto && (izq < 8 || der < 8)) {
          problemas.push({ regla: 'boton-sin-aire', detalle: `${nombre(b)} izq ${izq.toFixed(0)} der ${der.toFixed(0)}` });
        }
        // Ícono arriba y texto abajo: se mide el conjunto (ADR 175).
        if (eb.flexDirection === 'column') {
          for (const svg of b.querySelectorAll('svg')) {
            const ri = svg.getBoundingClientRect();
            rt.top = Math.min(rt.top, ri.top);
            rt.bottom = Math.max(rt.bottom, ri.bottom);
          }
        }
        const centradoV = Math.abs(rt.top - rb.top - (rb.bottom - rt.bottom));
        if (centradoV > 4) problemas.push({ regla: 'boton-descentrado', detalle: `${nombre(b)} Δ${centradoV.toFixed(0)}` });
      }
    }

    // 4. Elementos interactivos encimados
    const interactivos = [
      ...document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [role="separator"]'),
    ].filter((el) => visible(el) && !dentroDeScroll(el));
    for (let i = 0; i < interactivos.length; i++) {
      for (let j = i + 1; j < interactivos.length; j++) {
        const a = interactivos[i]!;
        const b = interactivos[j]!;
        if (a.contains(b) || b.contains(a)) continue;
        // Una capa flotante abierta (lista desplegable, doc 11 §4.5) tapa a propósito lo de abajo;
        // lo que está DENTRO de la capa se sigue controlando entre sí.
        if (!!a.closest('[data-flotante]') !== !!b.closest('[data-flotante]')) continue;
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        const ancho = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const alto = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (ancho > 2 && alto > 2) problemas.push({ regla: 'encimados', detalle: `${nombre(a)} ↔ ${nombre(b)}` });
      }
    }

    // 5. Objetivos táctiles
    if (window.innerWidth < 600) {
      for (const el of interactivos) {
        if (el.getAttribute('role') === 'separator' || el.closest('table')) continue; // la tabla tiene su propia vista móvil
        // Casillas y opciones: el área táctil es toda su etiqueta.
        const tipo = el.getAttribute('type');
        const zona = (tipo === 'checkbox' || tipo === 'radio') && el.closest('label') ? el.closest('label')! : el;
        const r = zona.getBoundingClientRect();
        const esEnlaceEnTexto = el.tagName === 'A' && getComputedStyle(el).display === 'inline';
        if (!esEnlaceEnTexto && r.height < 43.5) {
          problemas.push({ regla: 'tactil-chico', detalle: `${nombre(el)} alto ${r.height.toFixed(0)}` });
        }
      }
    }
    return problemas;
  });
}

export async function esperarSinProblemas(page: Page, contexto: string) {
  let problemas = await controlarDiseno(page);
  // Las tablas ajustan sus columnas al abrir: con la máquina cargada se llegaba a medir antes. Lo que queda mal, falla igual.
  for (let i = 0; problemas.length > 0 && i < 4; i += 1) {
    await page.waitForTimeout(500);
    problemas = await controlarDiseno(page);
  }
  expect(problemas, `${contexto}\n${problemas.map((p) => `· ${p.regla}: ${p.detalle}`).join('\n')}`).toEqual([]);
}

export async function controlarAccesibilidad(page: Page) {
  const resultado = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  const graves = resultado.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`);
  expect(graves).toEqual([]);
}

/** Abre un menú desplegable de la barra superior (estilo Odoo) y entra a una opción. */
export async function irAlMenu(page: Page, grupo: string, opcion: string) {
  const menu = page.getByRole('navigation', { name: 'Menú principal' });
  await menu.getByRole('button', { name: grupo }).click();
  await menu.getByRole('link', { name: opcion }).click();
}

/** Abre el desplegable con esa etiqueta y elige (o quita) la opción (ADR 058). Escape lo cierra. */
export async function elegirEnDesplegable(lugar: Page | Locator, etiqueta: string | RegExp, opcion: string) {
  await lugar.getByRole('button', { name: etiqueta, exact: typeof etiqueta === 'string' }).click();
  const pagina = 'page' in lugar ? lugar.page() : lugar;
  await pagina.getByRole('listbox').getByRole('option', { name: opcion }).click();
  await pagina.keyboard.press('Escape');
}

/** Elige en una lista de una sola opción (`Selector`, ADR 171): por texto, por valor o por posición. */
export async function elegirOpcion(campo: Locator, opcion: string | { label: string } | { index: number }) {
  const lista = campo.page().getByRole('listbox');
  // Recién cargada una pantalla grande, el primer toque puede llegar antes de que responda: se repite hasta que abre.
  await expect(async () => {
    if ((await campo.getAttribute('aria-expanded')) !== 'true') await campo.click();
    await expect(lista).toBeVisible({ timeout: 1000 });
  }).toPass();
  if (typeof opcion === 'string') await lista.locator(`[role="option"][data-valor="${opcion}"]`).click();
  else if ('label' in opcion) await lista.getByRole('option', { name: opcion.label, exact: true }).click();
  else await lista.getByRole('option').nth(opcion.index).click();
  await expect(lista).toHaveCount(0);
}

/** En el editor de formularios (ADR 175): agrega una pregunta de ese tipo con ese texto y la deja abierta. */
export async function agregarPregunta(page: Page, tipo: string, texto: string) {
  const antes = await page.locator('[data-soltar^="c_"]').count();
  await page.getByRole('button', { name: 'Agregar pregunta' }).last().click();
  await expect(page.locator('[data-soltar^="c_"]')).toHaveCount(antes + 1);
  await elegirOpcion(page.getByRole('button', { name: /^Tipo de pregunta/ }), { label: tipo });
  await page.getByLabel('Pregunta', { exact: true }).fill(texto);
}

/** Espera a que el editor de formularios termine de guardar solo. */
export async function seGuardoSolo(page: Page) {
  await expect(page.getByRole('status').getByText('Guardado', { exact: true })).toBeVisible();
}

/** Opciones elegidas de un desplegable múltiple (las etiquetas que quedan a la vista). */
export function elegidasEn(lugar: Page | Locator) {
  return lugar.getByRole('list', { name: 'elegidas' });
}

/**
 * Completa "Nueva OT" salvo el local (ADR 133): técnico, formulario y fecha (sin hora).
 * `tecnico: null` lo deja vacío: es opcional (ADR 165).
 */
export async function completarNuevaOt(
  page: Page,
  { tecnico = 'Tomás Técnico', formulario = 'Control de cámara frigorífica', fecha = '21122026' }: { tecnico?: string | null; formulario?: string; fecha?: string } = {},
) {
  if (tecnico) await elegirEnDesplegable(page, 'Técnicos (opcional)', tecnico);
  await elegirEnDesplegable(page, 'Formularios a completar', formulario);
  await page.getByLabel('Fecha', { exact: true }).pressSequentially(fecha);
}

/** Día de Argentina, tantos días desde hoy, como "aaaa-mm-dd". */
export const diaRelativo = (dias: number) => new Date(Date.now() - 3 * 3600_000 + dias * 86_400_000).toISOString().slice(0, 10);

/** Hoy en Argentina como se tipea en una fecha: "ddmmaaaa". */
export function hoyEnArgentina(): string {
  const d = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  return `${d.slice(8, 10)}${d.slice(5, 7)}${d.slice(0, 4)}`;
}

/** Dibuja una firma en zigzag dentro del recuadro. */
export async function firmar(page: Page, recuadro: Locator) {
  const caja = (await recuadro.boundingBox())!;
  await page.mouse.move(caja.x + caja.width * 0.1, caja.y + caja.height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 12; i += 1) {
    await page.mouse.move(caja.x + caja.width * (0.1 + i * 0.06), caja.y + caja.height * (i % 2 ? 0.3 : 0.7), { steps: 2 });
  }
  await page.mouse.up();
}

/** El técnico confirma con su firma lo que le entregaron (ADR 159). La página ya está abierta con su cuenta. */
export async function confirmarYFirmar(page: Page) {
  const confirmar = page.getByRole('region', { name: 'Confirmá que lo recibiste' });
  await firmar(page, confirmar.getByRole('img', { name: 'Firma' }));
  await confirmar.getByRole('button', { name: 'Confirmar y firmar' }).click();
  await expect(page.getByText('Listo. Quedó firmado que lo recibiste.')).toBeVisible();
}

/** Los historiales arrancan cerrados (ADR 162): lo abre si hace falta y devuelve la sección. */
export async function abrirHistorial(page: Page, titulo = 'Historial'): Promise<Locator> {
  const seccion = page.getByRole('region', { name: titulo, exact: true });
  const boton = seccion.getByRole('button', { name: titulo, exact: true });
  await expect(boton).toBeVisible();
  // Recién cargada la página, el primer toque puede llegar antes de que el botón responda.
  await expect(async () => {
    if ((await boton.getAttribute('aria-expanded')) !== 'true') await boton.click();
    await expect(boton).toHaveAttribute('aria-expanded', 'true', { timeout: 500 });
  }).toPass();
  return seccion;
}

/** Abre el menú de la cuenta (avatar arriba a la derecha): ahí están Mi legajo, Mis avisos y Salir (ADR 183). */
export async function abrirMenuUsuario(page: Page) {
  await page.getByRole('button', { name: /^Tu cuenta/ }).click();
  await expect(page.getByRole('button', { name: 'Salir' })).toBeVisible();
}

/** La campanita abre los últimos avisos (ADR 183); **Ver todos** lleva a la lista completa. */
export async function irAAvisos(page: Page, nombre: RegExp = /^Avisos/) {
  await page.getByRole('banner').getByRole('button', { name: nombre }).click();
  await page.getByRole('region', { name: 'Últimos avisos' }).getByRole('link', { name: 'Ver todos' }).click();
  await expect(page).toHaveURL(/\/avisos(\?|$)/);
}
