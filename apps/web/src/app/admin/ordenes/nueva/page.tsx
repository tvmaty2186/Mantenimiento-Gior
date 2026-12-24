import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { puede } from '@gior/shared';
import { Alerta, textos } from '@gior/ui';
import { repositorio } from '@/lib/datos';
import { diaDe } from '@/lib/fechas';
import { contexto } from '@/lib/contexto';
import { Encabezado } from '@/componentes/Encabezado';
import { borradorCorrectiva } from '@/lib/correctiva';
import { FormularioOrden } from '../FormularioOrden';

export const metadata: Metadata = { title: 'Nueva orden de trabajo' };

export default async function PaginaNuevaOrden({
  searchParams,
}: {
  searchParams: Promise<{ local?: string; equipo?: string; equipoNuevo?: string; borrador?: string; desde?: string; formulario?: string; formularioNuevo?: string }>;
}) {
  const { empresa, permisos } = await contexto();
  if (!empresa || !puede(permisos, 'ordenes.crear', 'locales_asignados')) notFound();
  const { local: localPedido = '', equipo: equipoPedido = '', equipoNuevo = '', borrador, desde, formulario: fid, formularioNuevo = '' } = await searchParams;
  const repo = await repositorio();
  // OT correctiva desde las fallas de un formulario (ADR 073): mismo local y equipo, título y descripción armados.
  const origen = desde && fid ? await repo.orden(empresa.id, desde) : null;
  const deOrigen = origen ? (await repo.formulariosOrden(empresa.id, origen.id)).find((f) => f.id === fid) : undefined;
  const fallas = origen && deOrigen ? borradorCorrectiva(origen, deOrigen) : null;
  const local = fallas && origen ? origen.localId : localPedido;
  const equipo = fallas && origen && origen.equipos.length === 1 ? origen.equipos[0]!.id : equipoPedido;
  const [locales, areas, equipos, formularios] = await Promise.all([
    repo.locales(empresa.id),
    repo.areas(empresa.id),
    repo.equipos(empresa.id),
    puede(permisos, 'formularios.ver') ? repo.formularios(empresa.id) : Promise.resolve([]),
  ]);
  const activos = locales.filter((l) => l.activo);
  // Asignar al crear (pedido de la prueba con usuario inexperto): mismos sugeridos que en la ficha de la OT (ADR 058).
  const asigna = puede(permisos, 'ordenes.asignar', 'locales_asignados');
  const ahora = Date.now();
  const [tecnicos, turnos, ordenes, despacho, cuadrillas] = asigna
    ? await Promise.all([
        repo.tecnicosDetalle(empresa.id),
        puede(permisos, 'turnos.ver', 'empresa')
          ? repo.turnos(empresa.id, new Date(ahora - 86_400_000).toISOString(), new Date(ahora + 31 * 86_400_000).toISOString())
          : Promise.resolve(null),
        repo.ordenes(empresa.id),
        repo.configDespacho(empresa.id),
        puede(permisos, 'cuadrillas.gestionar', 'locales_asignados') ? repo.cuadrillasDelDia(empresa.id, diaDe(new Date(ahora))) : null,
      ])
    : [[], null, [], null, null];
  return (
    <div className="flex w-full flex-col gap-6">
      <Encabezado titulo={textos.titulos.nuevaOrden} />
      {equipoNuevo ? <Alerta tono="exito">{textos.mensajes.equipoElegido}</Alerta> : null}
      {formularioNuevo ? <Alerta tono="exito">{textos.mensajes.formularioElegido}</Alerta> : null}
      {fallas && !borrador ? <Alerta tono="info">{textos.mensajes.correctivaDesdeFallas}</Alerta> : null}
      <section className="hoja p-5">
        <FormularioOrden
          locales={activos.map((l) => ({ id: l.id, nombre: l.nombre }))}
          areas={areas.filter((a) => a.activo).map((a) => ({ id: a.id, nombre: a.nombre }))}
          equipos={equipos
            .filter((e) => e.activo)
            .map((e) => ({ id: e.id, nombre: e.nombre, codigo: e.codigo, localId: e.localId, tipo: e.tipo }))}
          formularios={formularios.filter((f) => f.estado === 'publicado').map((f) => ({ id: f.id, nombre: f.nombre, uso: f.uso, tiposEquipo: f.tiposEquipo }))}
          localInicial={activos.some((l) => l.id === local) ? local : ''}
          equipoInicial={equipoNuevo || equipo}
          tituloInicial={fallas?.titulo}
          descripcionInicial={fallas?.descripcion}
          prioridadInicial={fallas ? 'alta' : undefined}
          restaurar={borrador === '1'}
          puedeCrearLocal={puede(permisos, 'locales.crear', 'empresa')}
          puedeCrearEquipo={puede(permisos, 'equipos.crear')}
          puedeCrearEspecialidad={puede(permisos, 'configuracion.administrar')}
          puedeCrearFormulario={puede(permisos, 'formularios.editar') && puede(permisos, 'formularios.publicar')}
          formularioNuevo={formularioNuevo}
          asignacion={
            asigna
              ? {
                  tecnicos,
                  turnos: turnos?.map((t) => ({ usuarioId: t.usuarioId, tipo: t.tipo, inicio: t.inicio, fin: t.fin })) ?? null,
                  ordenes: ordenes.map((o) => ({ id: o.id, estado: o.estado, tecnicoIds: o.tecnicoIds })),
                  // ADR 133: el técnico es obligatorio, salvo en despacho automático (ahí lo elige el sistema).
                  obligatorio: despacho?.modo !== 'automatico',
                  cuadrillas,
                }
              : undefined
          }
        />
      </section>
    </div>
  );
}
