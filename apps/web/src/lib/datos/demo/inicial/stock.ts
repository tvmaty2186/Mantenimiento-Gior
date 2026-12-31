import 'server-only';
import type { ArticuloDemo, DepositoDemo, MovimientoDemo } from '../tipos';

/** Stock de ejemplo: un artículo bajo el mínimo y uno sin stock, para ver las alertas. */
export function crearStock() {
  const articulos = new Map<string, ArticuloDemo>();
  const depositos = new Map<string, DepositoDemo>();
  const movimientos: MovimientoDemo[] = [];
  const art = (id: string, codigo: string, nombre: string, datos: Partial<ArticuloDemo> = {}) =>
    articulos.set(id, {
      id, empresaId: 'emp-demo-1', codigo, nombre, categoria: 'repuesto', unidad: 'u', marca: null, descripcion: null,
      stockMinimo: 0, reposicionDias: null, activo: true, version: 1, fotoId: null, ...datos,
    });
  art('art-burlete', 'BUR-01', 'Burlete de cámara', { unidad: 'm', stockMinimo: 5, fotoId: 'foto-art-burlete' });
  art('art-filtro', 'FIL-CAM', 'Filtro de campana', { stockMinimo: 4, marca: 'Franke' });
  art('art-termica', 'TER-16', 'Térmica 16 A', { stockMinimo: 2, marca: 'Schneider' });
  art('art-guantes', 'GUA-NIT', 'Guantes de nitrilo', { categoria: 'epp', unidad: 'caja', stockMinimo: 3, reposicionDias: 30, fotoId: 'foto-art-guantes' });
  art('art-botines', 'BOT-SEG', 'Botines de seguridad', { categoria: 'epp', unidad: 'par', stockMinimo: 2, reposicionDias: 180 });
  art('art-desengrasante', 'DES-5L', 'Desengrasante 5 L', { categoria: 'insumo', stockMinimo: 2 });
  depositos.set('dep-central', { id: 'dep-central', empresaId: 'emp-demo-1', nombre: 'Pañol central', tipo: 'central', tecnicoId: null, sitioId: null, activo: true, version: 1 });
  depositos.set('dep-taller', { id: 'dep-taller', empresaId: 'emp-demo-1', nombre: 'Taller Barracas', tipo: 'secundario', tecnicoId: null, sitioId: 'sit-taller', activo: true, version: 1 });
  depositos.set('dep-tomas', { id: 'dep-tomas', empresaId: 'emp-demo-1', nombre: 'Camioneta de Tomás', tipo: 'movil_tecnico', tecnicoId: 'usr-tec', sitioId: null, activo: true, version: 1 });
  // El sitio Depósito Avellaneda tiene su depósito de stock (ADR 107).
  depositos.set('dep-avellaneda', { id: 'dep-avellaneda', empresaId: 'emp-demo-1', nombre: 'Depósito Avellaneda', tipo: 'secundario', tecnicoId: null, sitioId: 'sit-deposito', activo: true, version: 1 });
  let n = 0;
  const mov = (articuloId: string, depositoId: string, tipo: MovimientoDemo['tipo'], cantidad: number, motivo: string | null, grupoId = `g-${n + 1}`, otId: string | null = null) => {
    n += 1;
    movimientos.push({
      id: `mov-${n}`, grupoId, empresaId: 'emp-demo-1', articuloId, depositoId, tipo, cantidad, motivo, otId,
      registradoPor: 'usr-admin', creadoEn: `2026-11-${String(10 + n).padStart(2, '0')}T13:00:00.000Z`,
    });
  };
  mov('art-burlete', 'dep-central', 'ingreso', 20, 'Compra');
  mov('art-filtro', 'dep-central', 'ingreso', 6, 'Compra');
  mov('art-guantes', 'dep-central', 'ingreso', 10, 'Compra');
  mov('art-desengrasante', 'dep-central', 'ingreso', 8, 'Compra');
  mov('art-filtro', 'dep-central', 'egreso', -4, 'Cambio de filtros en Palermo');
  mov('art-burlete', 'dep-central', 'transferencia_salida', -6, 'Para la camioneta', 'g-trf');
  mov('art-burlete', 'dep-tomas', 'transferencia_entrada', 6, 'Para la camioneta', 'g-trf');
  // Repuesto usado en una OT (ADR 076): el burlete que cambió Tomás en la cámara de Palermo.
  mov('art-burlete', 'dep-central', 'egreso', -2, 'Burlete de la puerta', 'g-ot3', 'ot-3');
  return { articulos, depositos, movimientos };
}
