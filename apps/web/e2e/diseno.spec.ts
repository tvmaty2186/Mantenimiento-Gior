import { expect, test } from '@playwright/test';
import { ANCHOS, controlarAccesibilidad, esperarSinProblemas, ingresar, diaRelativo } from './ayudas';

/** Controles de diseño del doc 11 §13 en cada ancho de pantalla. */
const PANTALLAS = [
  { ruta: '/ingresar', nombre: 'Ingresar', conSesion: false },
  { ruta: '/privacidad', nombre: 'Política de privacidad (sin ingresar, ADR 201)', conSesion: false },
  { ruta: '/admin', nombre: 'Inicio', conSesion: true },
  { ruta: '/admin/configuracion', nombre: 'Configuración', conSesion: true },
  { ruta: '/admin/ayuda', nombre: 'Ayuda', conSesion: true },
  { ruta: '/admin/ayuda?q=asignar', nombre: 'Ayuda con respuestas', conSesion: true },
  { ruta: '/admin/ayuda/solicitudes', nombre: 'Ayuda de una pantalla', conSesion: true },
  { ruta: '/local/ayuda', nombre: 'Ayuda del portal', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/admin/vehiculos/veh-1?ver=documentos', nombre: 'Documentación del vehículo', conSesion: true },
  { ruta: '/admin/documentos/nuevo?vehiculo=veh-1', nombre: 'Documento de un vehículo', conSesion: true },
  { ruta: '/admin/roles', nombre: 'Roles y permisos', conSesion: true },
  { ruta: '/admin/roles/emp-demo-1-rol-0', nombre: 'Permisos del rol', conSesion: true },
  { ruta: '/admin/locales', nombre: 'Locales', conSesion: true },
  { ruta: '/admin/locales/nuevo', nombre: 'Nuevo local', conSesion: true },
  { ruta: '/admin/locales/marcas', nombre: 'Marcas de locales', conSesion: true },
  { ruta: '/admin/locales/loc-belgrano', nombre: 'Ficha de local', conSesion: true },
  { ruta: '/admin/locales/loc-palermo?ver=imagen', nombre: 'Ficha de local con imagen', conSesion: true },
  { ruta: '/admin/locales/loc-belgrano?ver=datos', nombre: 'Datos del local', conSesion: true },
  { ruta: '/admin/locales/loc-palermo?ver=personal', nombre: 'Personal del local', conSesion: true },
  { ruta: '/admin/equipos', nombre: 'Equipos', conSesion: true },
  { ruta: '/admin/equipos/nuevo', nombre: 'Nuevo equipo', conSesion: true },
  { ruta: '/admin/equipos/eq-emp-demo-1-1', nombre: 'Ficha de equipo', conSesion: true },
  { ruta: '/admin/equipos/eq-emp-demo-1-1?ver=etiqueta', nombre: 'Etiqueta del equipo', conSesion: true },
  { ruta: '/admin/equipos/eq-emp-demo-1-1/etiqueta', nombre: 'Etiqueta QR', conSesion: true },
  { ruta: '/admin/areas', nombre: 'Especialidades', conSesion: true },
  { ruta: '/admin/tipos-equipo', nombre: 'Tipos de equipo', conSesion: true },
  { ruta: '/admin/tecnicos', nombre: 'Técnicos', conSesion: true },
  { ruta: '/admin/tecnicos/usr-tec', nombre: 'Ficha de técnico', conSesion: true },
  { ruta: '/admin/turnos', nombre: 'Turnos y guardias (mes)', conSesion: true },
  { ruta: '/admin/turnos/semana', nombre: 'Turnos y guardias (semana)', conSesion: true },
  { ruta: '/admin/turnos/fichas?nueva=1', nombre: 'Fichas de turno', conSesion: true },
  { ruta: '/admin/agenda?vista=mes', nombre: 'Agenda (mes)', conSesion: true },
  { ruta: '/admin/agenda?vista=semana', nombre: 'Agenda (semana)', conSesion: true },
  { ruta: '/admin/agenda?vista=dia', nombre: 'Agenda (día)', conSesion: true },
  { ruta: '/admin/tablero', nombre: 'Tablero', conSesion: true },
  { ruta: '/admin/tablero/locales', nombre: 'Tablero por local', conSesion: true },
  { ruta: '/admin/tablero/locales/loc-palermo', nombre: 'Tablero del local', conSesion: true },
  { ruta: '/admin/tecnicos/cuadrillas', nombre: 'Cuadrillas', conSesion: true },
  { ruta: '/admin/tecnicos/en-vivo', nombre: 'Cuadrillas en vivo', conSesion: true },
  { ruta: '/admin/proveedores', nombre: 'Proveedores', conSesion: true },
  { ruta: '/admin/vehiculos', nombre: 'Vehículos', conSesion: true },
  { ruta: '/admin/vehiculos/veh-1', nombre: 'Vehículo, quién lo usó', conSesion: true },
  { ruta: '/admin/vehiculos/veh-1?ver=pendientes', nombre: 'Vehículo, pendientes', conSesion: true },
  { ruta: '/admin/vehiculos/veh-1?ver=multas', nombre: 'Vehículo, multas', conSesion: true },
  { ruta: '/admin/vehiculos/eventos', nombre: 'Eventos automáticos de vehículos', conSesion: true },
  { ruta: '/admin/tecnicos/indicadores', nombre: 'Indicadores de técnicos', conSesion: true },
  { ruta: '/admin/tecnicos/usr-tec/indicadores', nombre: 'Indicadores del técnico', conSesion: true },
  { ruta: '/admin/tecnicos/usr-tec/informe', nombre: 'Informe diario del técnico', conSesion: true },
  { ruta: '/admin/informes', nombre: 'Informes diarios', conSesion: true },
  { ruta: '/admin/equipos/etiquetas?local=loc-palermo', nombre: 'Etiquetas QR de un local', conSesion: true },
  { ruta: '/admin/herramientas/etiquetas', nombre: 'Etiquetas de herramientas', conSesion: true },
  { ruta: '/admin/stock', nombre: 'Stock', conSesion: true },
  { ruta: '/admin/stock/articulos/art-burlete', nombre: 'Ficha de artículo', conSesion: true },
  { ruta: '/admin/stock/articulos/nuevo', nombre: 'Nuevo artículo', conSesion: true },
  { ruta: '/admin/stock/movimiento', nombre: 'Registrar movimiento', conSesion: true },
  { ruta: '/admin/stock/depositos', nombre: 'Depósitos', conSesion: true },
  { ruta: '/admin/seguimiento', nombre: 'Seguimiento GPS', conSesion: true },
  { ruta: '/admin/seguimiento?tecnico=usr-tec', nombre: 'Recorrido de un técnico', conSesion: true },
  { ruta: '/admin/seguimiento/configuracion', nombre: 'Configurar seguimiento', conSesion: true },
  { ruta: '/admin/sitios', nombre: 'Sitios', conSesion: true },
  { ruta: '/admin/despacho', nombre: 'Despacho', conSesion: true },
  { ruta: '/admin/avisos/configurar', nombre: 'Mis avisos', conSesion: true },
  { ruta: '/admin/usuarios', nombre: 'Usuarios', conSesion: true },
  { ruta: '/admin/personal', nombre: 'Personal', conSesion: true },
  { ruta: '/admin/usuarios/invitar', nombre: 'Invitar', conSesion: true },
  { ruta: '/admin/mi-legajo', nombre: 'Mi legajo', conSesion: true },
  { ruta: '/admin/usuarios/m-usr-tec', nombre: 'Ficha de usuario con legajo', conSesion: true },
  { ruta: '/admin/empresas', nombre: 'Empresas', conSesion: true },
  { ruta: '/admin/herramientas', nombre: 'Herramientas', conSesion: true },
  { ruta: '/admin/herramientas/nueva', nombre: 'Nueva herramienta', conSesion: true },
  { ruta: '/admin/herramientas/her-detector', nombre: 'Herramienta disponible', conSesion: true },
  { ruta: '/admin/herramientas/her-pinza', nombre: 'Préstamo vencido', conSesion: true },
  { ruta: '/admin/herramientas/her-remachadora', nombre: 'Herramienta sin firmar', conSesion: true },
  { ruta: '/admin/herramientas/her-soldadora', nombre: 'Devolución sin firmar', conSesion: true },
  { ruta: '/admin/herramientas/a-cargo', nombre: 'Qué tiene cada técnico', conSesion: true },
  { ruta: '/admin/herramientas/entregar', nombre: 'Entregar herramientas', conSesion: true },
  { ruta: '/admin/mi-empresa', nombre: 'Mi empresa', conSesion: true },
  { ruta: '/admin/reportes', nombre: 'Reportes', conSesion: true },
  { ruta: '/admin/planes/varios', nombre: 'Plan en varios locales', conSesion: true },
  { ruta: '/admin/entregas/ent-2/comprobante', nombre: 'Comprobante de entrega', conSesion: true },
  { ruta: '/admin/tickets/tk-1/pdf', nombre: 'Ticket en PDF', conSesion: true },
  { ruta: '/admin/historial', nombre: 'Historial de cambios', conSesion: true },
  { ruta: '/admin/historial/cam-8', nombre: 'Detalle del cambio', conSesion: true },
  { ruta: '/admin/errores', nombre: 'Errores del sistema', conSesion: true },
  { ruta: '/admin/errores/err-1', nombre: 'Detalle del error', conSesion: true },
  { ruta: '/admin/auditorias', nombre: 'Auditorías', conSesion: true },
  { ruta: '/admin/auditorias/nueva', nombre: 'Nueva auditoría', conSesion: true },
  { ruta: '/admin/auditorias/aud-ctl', nombre: 'Auditoría en curso', conSesion: true },
  { ruta: '/admin/auditorias/respuesta/resp-ctl-tec2', nombre: 'Revisar auditoría', conSesion: true },
  { ruta: '/admin/auditorias/programadas', nombre: 'Auditorías programadas', conSesion: true },
  { ruta: '/local', nombre: 'Portal del encargado', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/nuevo', nombre: 'Reportar un problema', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/nuevo?equipo=eq-emp-demo-1-2', nombre: 'Reportar con el equipo del QR', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/solo-app', nombre: 'Entrá desde la app (técnico, ADR 136)', conSesion: true, email: 'tecnico@demo.gior' },
  { ruta: '/local/tickets/tk-5', nombre: 'Pedido del encargado para firmar', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/tickets/tk-6', nombre: 'Pedido con técnico y día', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/tickets/tk-11', nombre: 'Pedido con reporte guiado', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/admin/tickets/tk-11', nombre: 'Ticket con reporte guiado e historial', conSesion: true, email: 'coordinador@demo.gior' },
  { ruta: '/local/terminados', nombre: 'Terminados del encargado', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/avisos', nombre: 'Avisos del encargado', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/avisos/configurar', nombre: 'Mis avisos del encargado', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/mi-legajo', nombre: 'Mi legajo del encargado', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/pedidos', nombre: 'Pedidos del local', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/pedidos?ver=firmar', nombre: 'Pedidos para firmar', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/tecnicos', nombre: 'Técnicos del local', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/equipos', nombre: 'Equipos del local', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/equipos/eq-emp-demo-1-2', nombre: 'Equipo del local', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local/visitas', nombre: 'Próximas visitas del local', conSesion: true, email: 'encargado@demo.gior' },
  { ruta: '/local', nombre: 'Portal del supervisor regional', conSesion: true, email: 'supervisor@demo.gior' },
  { ruta: '/local/elegir', nombre: 'Elegir local del supervisor', conSesion: true, email: 'supervisor@demo.gior' },
  { ruta: '/admin/auditorias', nombre: 'Mis auditorías (técnica)', conSesion: true, email: 'tecnico2@demo.gior' },
  { ruta: '/admin/auditorias/respuesta/resp-ctl-tec', nombre: 'Responder auditoría', conSesion: true, email: 'tecnico@demo.gior' },
  { ruta: '/admin/solicitudes', nombre: 'Pedidos por resolver', conSesion: true },
  { ruta: '/admin/solicitudes?ver=compras', nombre: 'Pedidos en compras', conSesion: true },
  { ruta: '/admin/solicitudes?ver=firmar', nombre: 'Pedidos por firmar', conSesion: true },
  { ruta: '/admin/solicitudes?ver=cerrados', nombre: 'Pedidos cerrados', conSesion: true },
  { ruta: '/admin/solicitudes?ver=firmar', nombre: 'Pedidos del técnico', conSesion: true, email: 'tecnico@demo.gior' },
  { ruta: '/admin/solicitudes/nueva', nombre: 'Nuevo pedido', conSesion: true },
  { ruta: '/admin/solicitudes/configuracion', nombre: 'Tipos de pedido y sectores', conSesion: true },
  { ruta: '/admin/solicitudes/sol-2', nombre: 'Pedido por resolver', conSesion: true },
  { ruta: '/admin/solicitudes/sol-3', nombre: 'Pedido en compras', conSesion: true },
  { ruta: '/admin/solicitudes/sol-8', nombre: 'Pedido entregado en parte', conSesion: true },
  { ruta: '/admin/empresas/nueva', nombre: 'Nueva empresa', conSesion: true },
  { ruta: '/admin/empresas/emp-demo-2', nombre: 'Empresa', conSesion: true },
  { ruta: '/bienvenida', nombre: 'Bienvenida', conSesion: false },
  { ruta: '/c/4d1242fa-c794-4ab6-847e-e3af556de6cd', nombre: 'Credencial vigente', conSesion: false },
  { ruta: '/c/00000000-0000-4000-8000-000000000000', nombre: 'Credencial que no existe', conSesion: false },
  { ruta: '/admin/sitios/nuevo', nombre: 'Nuevo sitio', conSesion: true },
  { ruta: '/admin/sitios/sit-taller', nombre: 'Editar sitio', conSesion: true },
  { ruta: '/admin/entregas/nueva', nombre: 'Entregar algo', conSesion: true },
  { ruta: '/admin/enlaces', nombre: 'Enlaces para compartir', conSesion: true },
  { ruta: '/admin/entregas/ent-1', nombre: 'Entrega pendiente', conSesion: true },
  { ruta: '/admin/entregas/ent-2', nombre: 'Entrega firmada', conSesion: true },
  { ruta: '/admin/entregas/ent-4', nombre: 'Entrega en mano por confirmar', conSesion: true },
  { ruta: '/admin/avisos', nombre: 'Avisos', conSesion: true },
  { ruta: '/admin/documentos', nombre: 'Documentos', conSesion: true },
  { ruta: '/admin/documentos/nuevo', nombre: 'Nuevo documento', conSesion: true },
  { ruta: '/admin/documentos/doc-hab-palermo', nombre: 'Ficha de documento', conSesion: true },
  { ruta: '/admin/marca', nombre: 'Marca del sistema', conSesion: true },
  { ruta: '/admin/planes', nombre: 'Planes preventivos', conSesion: true },
  { ruta: '/admin/planes/nuevo', nombre: 'Nuevo plan', conSesion: true },
  { ruta: '/admin/planes/calendario', nombre: 'Calendario preventivo', conSesion: true },
  { ruta: `/admin/seguimiento/visitas?desde=${diaRelativo(-60)}&hasta=${diaRelativo(0)}`, nombre: 'Control de visitas', conSesion: true },
  { ruta: '/admin/planes/plan-camara', nombre: 'Ficha de plan', conSesion: true },
  { ruta: '/admin/tickets', nombre: 'Tickets', conSesion: true },
  { ruta: '/admin/tickets/nuevo', nombre: 'Nuevo ticket', conSesion: true },
  { ruta: '/admin/tickets/tk-1', nombre: 'Ficha de ticket abierto', conSesion: true },
  { ruta: '/admin/tickets/tk-2', nombre: 'Ficha de ticket resuelto', conSesion: true },
  { ruta: '/admin/turnos/nuevo', nombre: 'Cargar turno', conSesion: true },
  { ruta: '/admin/turnos/turno-1', nombre: 'Editar turno', conSesion: true },
  { ruta: '/admin/importar', nombre: 'Importar', conSesion: true },
  { ruta: '/admin/formularios', nombre: 'Formularios', conSesion: true },
  { ruta: '/admin/ordenes', nombre: 'Órdenes de trabajo', conSesion: true },
  { ruta: '/admin/ordenes/nueva?local=loc-palermo', nombre: 'Nueva OT', conSesion: true },
  { ruta: '/admin/recorridas/nueva', nombre: 'Nueva recorrida', conSesion: true, email: 'supervisor@demo.gior' },
  { ruta: '/admin/ordenes/ot-recorrida/formularios/ot-recorrida%7Cfrm-recorrida', nombre: 'Completar recorrida', conSesion: true, email: 'supervisor@demo.gior' },
  { ruta: '/admin/ordenes/nueva?desde=ot-3&formulario=ot-3%7Cfrm-camara', nombre: 'Nueva OT correctiva', conSesion: true },
  { ruta: '/admin/ordenes/ot-8', nombre: 'OT con proveedor', conSesion: true },
  { ruta: '/admin/ordenes/ot-4', nombre: 'OT para asignar', conSesion: true },
  { ruta: '/admin/ordenes/ot-1', nombre: 'OT, la ve el supervisor regional', conSesion: true, email: 'supervisor@demo.gior' },
  { ruta: '/admin/ordenes/ot-3', nombre: 'Ficha de OT finalizada', conSesion: true },
  { ruta: '/admin/ordenes/ot-9', nombre: 'OT con conformidad', conSesion: true },
  { ruta: '/admin/tickets/tk-5', nombre: 'Ticket con conformidad', conSesion: true },
  { ruta: '/admin/ordenes/ot-1', nombre: 'Ficha de OT asignada', conSesion: true },
  { ruta: '/admin/ordenes/ot-2', nombre: 'OT con fotos y archivos', conSesion: true },
  { ruta: '/admin/ordenes/ot-3/informe', nombre: 'Informe de trabajo', conSesion: true },
  { ruta: '/admin/ordenes/ot-3/formularios/ot-3%7Cfrm-camara', nombre: 'Respuestas de formulario', conSesion: true },
  { ruta: '/admin/formularios/nuevo', nombre: 'Nuevo formulario', conSesion: true },
  { ruta: '/admin/formularios/frm-camara', nombre: 'Constructor de formulario', conSesion: true },
  { ruta: '/admin/formularios/frm-camara?ver=configuracion', nombre: 'Configuración de formulario', conSesion: true },
  { ruta: '/admin/formularios/frm-camara?ver=uso', nombre: 'Dónde se usa un formulario', conSesion: true },
] as const;

for (const pantalla of PANTALLAS) {
  test.describe(pantalla.nombre, () => {
    for (const ancho of ANCHOS) {
      test(`diseño correcto a ${ancho} px`, async ({ page }) => {
        await page.setViewportSize({ width: ancho, height: 900 });
        if (pantalla.conSesion) await ingresar(page, 'email' in pantalla ? pantalla.email : undefined);
        await page.goto(pantalla.ruta);
        await page.waitForLoadState('networkidle');
        await esperarSinProblemas(page, `${pantalla.nombre} a ${ancho} px`);
      });
    }

    test('texto agrandado al 150 % sin desbordes', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 900 });
      if (pantalla.conSesion) await ingresar(page, 'email' in pantalla ? pantalla.email : undefined);
      // Como si la persona tuviera la letra agrandada en el navegador (antes de cargar la página).
      await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
          const s = document.createElement('style');
          s.textContent = 'html { font-size: 150% !important; }';
          document.head.append(s);
        });
      });
      await page.goto(pantalla.ruta);
      await page.waitForLoadState('networkidle');
      await esperarSinProblemas(page, `${pantalla.nombre} con texto al 150 %`);
    });

    if (pantalla.conSesion) {
      test('a pantalla completa usa todo el ancho', async ({ page }) => {
        await page.setViewportSize({ width: 1920, height: 1000 });
        await ingresar(page, 'email' in pantalla ? pantalla.email : undefined);
        await page.goto(pantalla.ruta);
        await page.waitForLoadState('networkidle');
        // El contenido ocupa el ancho útil de <main> de izquierda a derecha (sin columna angosta ni márgenes vacíos).
        const medidas = await page.locator('main#contenido').evaluate((main) => {
          const estilo = getComputedStyle(main);
          const util = main.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
          // El primero que se ve: con una miga, el Volver genérico queda oculto (ADR 183).
          const hijo = [...main.children].find((h) => getComputedStyle(h).display !== 'none') as HTMLElement;
          return { util, contenido: hijo.getBoundingClientRect().width };
        });
        expect(medidas.contenido, `${pantalla.nombre}: ${medidas.contenido} de ${medidas.util} px`).toBeGreaterThanOrEqual(medidas.util - 2);
      });
    }

    test('accesibilidad AA (axe)', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      if (pantalla.conSesion) await ingresar(page, 'email' in pantalla ? pantalla.email : undefined);
      await page.goto(pantalla.ruta);
      await controlarAccesibilidad(page);
    });
  });
}
