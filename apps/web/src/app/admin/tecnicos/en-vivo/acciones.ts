'use server';

import { puede, type CodigoPermiso } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { ESTADO_ORDEN, TIPO_ENTREGA_HERRAMIENTA, TIPO_TURNO, cantidadConUnidad, codigoOrden } from '@/componentes/estados';
import { repositorio } from '@/lib/datos';
import { contexto } from '@/lib/contexto';
import { diaConAnio, diaDe, horaDe, inicioDia, sumarDias } from '@/lib/fechas';

export interface RenglonFicha {
  id: string;
  titulo: string;
  detalle?: string;
  /** Algo para mirar (vencido, a reponer). */
  alerta?: string;
  href?: string;
}
export interface SolapaFicha {
  id: 'hoy' | 'herramientas' | 'ropa' | 'epp' | 'historial';
  renglones: RenglonFicha[];
  /** EPP del catálogo que todavía no recibió. */
  faltan?: string[];
}
export interface DatosFichaEnVivo {
  especialidades: string;
  turno: string | null;
  solapas: SolapaFicha[];
  /** Puede abrir la ficha completa del técnico. */
  verFicha: boolean;
}

/** Lo que se busca al abrir la ficha de un técnico en Cuadrillas en vivo (ADR 155): según lo que cada uno puede ver. */
export async function datosFicha(usuarioId: string): Promise<DatosFichaEnVivo | null> {
  const { empresa, permisos } = await contexto();
  if (!empresa || !usuarioId || !puede(permisos, 'cuadrillas.ver_en_vivo', 'locales_asignados')) return null;
  const repo = await repositorio();
  const ve = (p: CodigoPermiso) => puede(permisos, p);
  const hoy = diaDe(new Date());
  const veHerramientas = ve('herramientas.ver') || ve('herramientas.administrar');
  const veEntregas = ve('entregas.ver') || ve('entregas.registrar');
  const [tecnicos, areas, turnos, informe, dias, aCargo, articulos] = await Promise.all([
    repo.tecnicosDetalle(empresa.id),
    repo.areas(empresa.id),
    ve('turnos.ver') ? repo.turnos(empresa.id, inicioDia(hoy), inicioDia(sumarDias(hoy, 1)), usuarioId) : [],
    repo.informeDiario(empresa.id, usuarioId, hoy),
    repo.informeDiarioDias(empresa.id, usuarioId, sumarDias(hoy, -14), sumarDias(hoy, -1)),
    veHerramientas || veEntregas ? repo.aCargo(empresa.id) : [],
    veEntregas ? repo.articulos(empresa.id) : [],
  ]);
  const suyo = aCargo.find((x) => x.tecnicoId === usuarioId);
  const especialidades = (tecnicos.find((x) => x.id === usuarioId)?.especialidades ?? []).flatMap((id) => areas.find((a) => a.id === id)?.nombre ?? []).join(', ');
  const turno = turnos.find((x) => x.tipo === 'trabajo') ?? turnos[0];
  const ahora = new Date().toISOString();
  const baseInforme = `/admin/tecnicos/${encodeURIComponent(usuarioId)}/informe`;

  const recibido = (categoria: 'ropa' | 'epp'): RenglonFicha[] =>
    (suyo?.recibido ?? [])
      .filter((r) => r.categoria === categoria)
      .map((r, i) => ({
        id: `${r.entregaId}-${i}`,
        titulo: r.nombre,
        detalle: `${textos.estados.entregado} ${diaConAnio(diaDe(r.fecha))} · ${cantidadConUnidad(r.cantidad, r.unidad)}`,
        ...(r.reponerEl && r.reponerEl <= hoy ? { alerta: textos.estados.reponer } : {}),
      }));
  const tiene = new Set((suyo?.recibido ?? []).map((r) => r.nombre.toLowerCase()));

  const solapas: SolapaFicha[] = [];
  if (informe) {
    solapas.push({
      id: 'hoy',
      renglones: [
        ...informe.ordenes.map((o) => ({
          id: o.id, titulo: `${codigoOrden(o.numero)} · ${o.titulo}`, href: `/admin/ordenes/${encodeURIComponent(o.id)}`,
          detalle: [ESTADO_ORDEN[o.estado as keyof typeof ESTADO_ORDEN]?.texto, o.local, o.iniciadaEn ? t(textos.etiquetas.desdeHora, o.iniciadaEn) : null].filter(Boolean).join(' · '),
        })),
        ...informe.tareas.map((x) => ({ id: x.id, titulo: x.descripcion, detalle: [x.local ?? x.lugar, horaDe(x.creadoEn)].filter(Boolean).join(' · ') })),
        ...informe.visitas.map((v, i) => ({ id: `v-${i}`, titulo: `${v.tipo === 'llegada' ? 'Llegó a' : 'Salió de'} ${v.local ?? ''}`, detalle: horaDe(v.registradaEn) })),
      ],
    });
  }
  if (veHerramientas) {
    solapas.push({
      id: 'herramientas',
      renglones: (suyo?.herramientas ?? []).map((h) => ({
        id: h.id, titulo: h.nombre, href: `/admin/herramientas/${encodeURIComponent(h.id)}`,
        detalle: [h.codigo, h.tenencia ? TIPO_ENTREGA_HERRAMIENTA[h.tenencia.modalidad] : null].filter(Boolean).join(' · '),
        ...(h.tenencia?.vence && h.tenencia.vence <= ahora ? { alerta: textos.estados.prestamoVencido } : {}),
      })),
    });
  }
  if (veEntregas) {
    solapas.push(
      { id: 'ropa', renglones: recibido('ropa') },
      { id: 'epp', renglones: recibido('epp'), faltan: articulos.filter((a) => a.activo && a.categoria === 'epp' && !tiene.has(a.nombre.toLowerCase())).map((a) => a.nombre) },
    );
  }
  if (informe) {
    const n = (cantidad: number, uno: string, varios: string) => (cantidad > 0 ? [`${cantidad} ${cantidad === 1 ? uno : varios}`] : []);
    solapas.push({
      id: 'historial',
      renglones: dias.map((d) => ({
        id: d.fecha, titulo: diaConAnio(d.fecha), href: `${baseInforme}?dia=${d.fecha}`,
        detalle: [...n(d.ordenes, 'OT', 'OT'), ...n(d.tareas, 'tarea', 'tareas'), ...n(d.visitas, 'marca de llegada o salida', 'marcas de llegada y salida')].join(' · '),
      })),
    });
  }
  return {
    especialidades,
    turno: turno
      ? turno.tipo === 'trabajo' || turno.tipo === 'guardia_activa'
        ? textos.etiquetas.turnoDe.replace('{desde}', horaDe(turno.inicio)).replace('{hasta}', horaDe(turno.fin))
        : TIPO_TURNO[turno.tipo].texto
      : null,
    solapas,
    verFicha: ve('tecnicos.ver') || ve('tecnicos.administrar'),
  };
}

const t = (plantilla: string, iso: string) => plantilla.replace('{hora}', horaDe(iso));
