/**
 * Copias de seguridad de Mantenimiento Gior (ADR 178).
 * Se pega una sola vez en script.google.com y se toca "Ejecutar". Después trabaja solo todas las madrugadas.
 * Las copias llegan cerradas con tu frase: ni este programa ni Google las pueden abrir.
 */
const CODIGO = 'PEGAR-CODIGO';
const DIRECCION = 'https://mzzpqkwwnkpaykokwikq.supabase.co/functions/v1/copia-seguridad';
const CARPETA = 'Copias de seguridad Gior';

/** Lo único que se toca a mano: conecta, deja programado y hace la primera copia. */
function instalar() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('clave')) {
    const nueva = [1, 2, 3].map(() => Utilities.getUuid()).join('').replace(/-/g, '');
    pedir_({ que: 'vincular', codigo: CODIGO }, nueva);
    p.setProperty('clave', nueva);
  }
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('copiar').timeBased().everyDays(1).atHour(4).inTimezone('America/Argentina/Buenos_Aires').create();
  copiar();
  console.log('LISTO. Las copias están en tu Drive, en la carpeta "' + CARPETA + '". Ya podés cerrar esta página.');
}

/** La copia de cada madrugada. Si algo falla, Google te manda un mail y el sistema avisa en Avisos. */
function copiar() {
  const turno = LockService.getScriptLock();
  if (!turno.tryLock(1000)) return;
  try {
    const empezo = Date.now();
    const carpeta = carpeta_();
    guardar_(carpeta, pedir_({ que: 'base' }));
    for (let quedan = true; quedan && Date.now() - empezo < 240000;) {
      const r = pedir_({ que: 'archivos' });
      if (!encabezado_(r, 'x-gior-id')) break;
      guardar_(carpeta, r);
      quedan = encabezado_(r, 'x-gior-quedan') === 'si';
    }
    limpiar_(carpeta);
  } finally {
    turno.releaseLock();
  }
}

function pedir_(cuerpo, clave) {
  const opciones = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(cuerpo),
    headers: { 'x-gior-clave': clave || PropertiesService.getScriptProperties().getProperty('clave') || '' },
    muteHttpExceptions: true,
  };
  let r;
  for (let intento = 1; intento <= 3; intento++) {
    r = UrlFetchApp.fetch(DIRECCION, opciones);
    if (r.getResponseCode() < 500) break;
    Utilities.sleep(intento * 5000);
  }
  if (r.getResponseCode() === 200) return r;
  let motivo = 'el sistema no contestó (' + r.getResponseCode() + ')';
  try { motivo = JSON.parse(r.getContentText()).error || motivo; } catch (e) { /* queda el motivo general */ }
  throw new Error('No se pudo hacer la copia: ' + motivo);
}

/** Guarda solo si llegó entera, y recién entonces le avisa al sistema. */
function guardar_(carpeta, r) {
  const datos = r.getContent();
  const huella = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, datos)
    .map((b) => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
  if (huella !== encabezado_(r, 'x-gior-sha256')) throw new Error('La copia llegó incompleta.');
  const archivo = carpeta.createFile(Utilities.newBlob(datos, 'application/octet-stream', encabezado_(r, 'x-gior-nombre')));
  pedir_({ que: 'guardada', id: encabezado_(r, 'x-gior-id'), bytes: archivo.getSize() });
  console.log('Guardada: ' + archivo.getName());
}

function encabezado_(r, nombre) {
  const todos = r.getHeaders();
  const clave = Object.keys(todos).find((k) => k.toLowerCase() === nombre);
  return clave ? String(todos[clave]) : '';
}

function carpeta_() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('carpeta');
  if (id) {
    try {
      const c = DriveApp.getFolderById(id);
      if (!c.isTrashed()) return c;
    } catch (e) { /* la borraron: se hace de nuevo */ }
  }
  const nueva = DriveApp.createFolder(CARPETA);
  p.setProperty('carpeta', nueva.getId());
  return nueva;
}

/** De la base quedan los últimos 30 días y la primera de cada mes durante un año. Las de fotos y papeles no se borran. */
function limpiar_(carpeta) {
  const bases = [];
  for (const it = carpeta.getFiles(); it.hasNext();) {
    const f = it.next();
    const m = /^base_(\d{4}-\d{2})-\d{2}_\d{4}\.sql\.gz\.gior$/.exec(f.getName());
    if (m) bases.push({ f, mes: m[1], nombre: f.getName() });
  }
  bases.sort((a, b) => (a.nombre < b.nombre ? -1 : 1));
  const dia = 86400000;
  const meses = {};
  bases.forEach((b) => {
    const edad = Date.now() - b.f.getDateCreated().getTime();
    const primera = !meses[b.mes];
    meses[b.mes] = true;
    if (edad > 366 * dia || (edad > 30 * dia && !primera)) b.f.setTrashed(true);
  });
}
