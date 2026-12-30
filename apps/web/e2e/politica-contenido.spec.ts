import { expect, test } from '@playwright/test';
import { ingresar } from './ayudas';

// ADR 185: la política de contenido no puede frenar nada del panel (mapas, fotos, estilos, firmas).
test.describe('Política de contenido', () => {
  test('la página de ingreso lleva la política y sus scripts, la marca del pedido', async ({ page }) => {
    const r = await page.goto('/ingresar');
    const politica = r!.headers()['content-security-policy'] ?? '';
    const marca = /'nonce-([^']+)'/.exec(politica)?.[1];
    expect(marca).toBeTruthy();
    expect(politica).toContain("frame-ancestors 'none'");
    expect(await page.locator('script').evaluateAll((l) => l.filter((s) => !(s as HTMLScriptElement).nonce).length)).toBe(0);
    const otra = await page.goto('/ingresar');
    expect(otra!.headers()['content-security-policy']).not.toContain(marca!);
  });

  test('un script metido en la página no corre', async ({ page }) => {
    await page.goto('/ingresar');
    await page.evaluate(() => {
      const d = document.createElement('div');
      d.innerHTML = '<img src="data:,x" onerror="window.__intruso = true">';
      document.body.append(d);
    });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as unknown as { __intruso?: boolean }).__intruso)).toBeUndefined();
  });

  test('las pantallas del panel no chocan con la política', async ({ page }) => {
    const frenados: string[] = [];
    await page.exposeFunction('anotarFreno', (t: string) => frenados.push(t));
    await page.addInitScript(() =>
      document.addEventListener('securitypolicyviolation', (e) =>
        (window as unknown as { anotarFreno: (t: string) => void }).anotarFreno(`${location.pathname}: ${e.violatedDirective} ${e.blockedURI}`),
      ),
    );
    await ingresar(page, 'admin@demo.gior');
    for (const ruta of ['/admin', '/admin/ordenes', '/admin/seguimiento', '/admin/tecnicos/en-vivo', '/admin/equipos/etiquetas', '/admin/mi-legajo', '/admin/importar', '/admin/reportes', '/admin/locales/loc-palermo', '/admin/ayuda']) {
      await page.goto(ruta);
      await page.waitForLoadState('networkidle').catch(() => undefined);
    }
    expect(frenados).toEqual([]);
  });
});
