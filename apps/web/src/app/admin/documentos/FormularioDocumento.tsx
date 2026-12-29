'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FilePlus, Save } from 'lucide-react';
import { categoriasPara, type CategoriaDocumento } from '@gior/shared';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Desplegable, Entrada, Selector, textos } from '@gior/ui';
import { DesplegableConAlta } from '@/componentes/crear/DesplegableConAlta';
import type { Documento } from '@/lib/datos/tipos';
import { CATEGORIA_DOCUMENTO } from '@/componentes/estados';
import { useBorrador } from '@/componentes/borrador';
import { useEnvio } from '@/componentes/useEnvio';
import { rutaCrear } from '@/lib/volver';
import { guardarDocumento, type EstadoDocumentoForm } from './acciones';

type Opcion = { id: string; nombre: string };

/**
 * Alta o edición de un documento con vencimiento (ADR 022). Local y equipo con el desplegable de ADR 058:
 * equipos solo del local elegido y "+ Nuevo equipo" (Guardar y volver) al cargar uno nuevo.
 */
export function FormularioDocumento({
  documento,
  locales,
  equipos,
  vehiculos,
  localInicial,
  vehiculoInicial,
  equipoInicial = '',
  restaurar = false,
  puedeCrearEquipo = false,
}: {
  documento?: Documento;
  locales: Opcion[];
  equipos: Array<Opcion & { localId: string }>;
  vehiculos: Array<Opcion & { detalle: string }>;
  localInicial?: string | undefined;
  vehiculoInicial?: string | undefined;
  equipoInicial?: string;
  /** Vuelve de crear un equipo: recupera lo que se había cargado. */
  restaurar?: boolean;
  puedeCrearEquipo?: boolean;
}) {
  const router = useRouter();
  const { estado, enviar, enviando } = useEnvio<EstadoDocumentoForm>(guardarDocumento, {});
  const e = estado.errores ?? {};
  const [localId, setLocalId] = useState(documento?.localId ?? localInicial ?? '');
  const [equipoId, setEquipoId] = useState(documento?.equipoId ?? equipoInicial);
  const [vehiculoId, setVehiculoId] = useState(documento?.vehiculoId ?? vehiculoInicial ?? '');
  const [categoria, setCategoria] = useState<CategoriaDocumento>(documento?.categoria ?? (vehiculoInicial ? 'cedula_verde' : 'habilitacion'));
  const elegirVehiculo = (id: string) => {
    setVehiculoId(id);
    // Es de un vehículo o de un local, no de los dos.
    if (id) {
      setLocalId('');
      setEquipoId('');
    }
    const lista = categoriasPara(id !== '');
    if (!lista.includes(categoria)) setCategoria(lista[0]!);
  };
  // El de un vehículo dado de baja (o que no puede listar) sigue a la vista.
  const vehiculosALaVista = documento?.vehiculoId && !vehiculos.some((v) => v.id === documento.vehiculoId)
    ? [...vehiculos, { id: documento.vehiculoId, nombre: documento.vehiculoNombre ?? textos.vehiculos.vehiculo, detalle: '' }] : vehiculos;
  const borrador = useBorrador<{ localId: string; categoria: CategoriaDocumento }>('documento-nuevo', restaurar, (b) => {
    if (b.categoria) setCategoria(b.categoria);
    if (!localInicial) setLocalId(b.localId);
  });
  const valor = borrador.valor;

  return (
    <form ref={borrador.formulario} key={borrador.vuelta} onSubmit={enviar} noValidate className="flex flex-col gap-6">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {documento ? (
        <>
          <input type="hidden" name="id" value={documento.id} />
          <input type="hidden" name="version" value={documento.version} />
        </>
      ) : null}

      <section aria-labelledby="datos-documento" className="hoja flex flex-col gap-5 p-5">
        <h2 id="datos-documento" className="text-xl font-semibold">
          {textos.titulos.datosDocumento}
        </h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Campo etiqueta={textos.etiquetas.nombre} opcional={vehiculoId !== ''} ayuda={vehiculoId ? textos.ayudas.nombreDocumentoVehiculo : undefined} error={e.nombre}>
            <Entrada name="nombre" maxLength={120} defaultValue={valor('nombre', documento?.nombre ?? '')} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.categoria} error={e.categoria}>
            <Selector name="categoria" value={categoria} onChange={(ev) => setCategoria(ev.target.value as CategoriaDocumento)}>
              {categoriasPara(vehiculoId !== '').map((c) => (
                <option key={c} value={c}>
                  {CATEGORIA_DOCUMENTO[c]}
                </option>
              ))}
            </Selector>
          </Campo>
          {!localId && vehiculosALaVista.length > 0 ? (
            <Campo etiqueta={textos.vehiculos.vehiculo} opcional ayuda={textos.ayudas.documentoVehiculo} error={e.vehiculoId}>
              <Desplegable
                name="vehiculoId"
                opcional
                opciones={vehiculosALaVista}
                valor={vehiculoId ? [vehiculoId] : []}
                alCambiar={(ids) => elegirVehiculo(ids[0] ?? '')}
              />
            </Campo>
          ) : null}
          {!vehiculoId ? (<>
          <Campo etiqueta={textos.etiquetas.local} opcional ayuda={textos.ayudas.deQueEs} error={e.localId}>
            <DesplegableConAlta alta="local"
              name="localId"
              opcional
              textoVacio={textos.etiquetas.todaLaEmpresa}
              opciones={locales}
              valor={localId ? [localId] : []}
              alCambiar={(ids) => {
                const nuevo = ids[0] ?? '';
                // El equipo es del local: si cambia el local, se elige de nuevo.
                if (nuevo !== localId) setEquipoId('');
                setLocalId(nuevo);
              }}
            />
          </Campo>
          <Campo etiqueta={textos.etiquetas.equipo} opcional error={e.equipoId}>
            {/* Filtro estricto (ADR 058): solo los equipos del local elegido. */}
            <Desplegable
              name="equipoId"
              opcional
              disabled={!localId}
              opciones={equipos.filter((x) => x.localId === localId)}
              valor={equipoId ? [equipoId] : []}
              alCambiar={(ids) => setEquipoId(ids[0] ?? '')}
              crear={
                !documento && puedeCrearEquipo && localId
                  ? {
                      texto: textos.botones.nuevoEquipo,
                      alTocar: () => {
                        borrador.guardar({ localId, categoria });
                        router.push(rutaCrear('/admin/equipos/nuevo', '/admin/documentos/nuevo?borrador=1', { local: localId }));
                      },
                    }
                  : undefined
              }
            />
          </Campo>
          </>) : null}
          <Campo etiqueta={textos.etiquetas.numeroDocumento} opcional error={e.numero}>
            <Entrada name="numero" maxLength={60} defaultValue={valor('numero', documento?.numero ?? '')} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.enlaceArchivo} opcional ayuda={textos.ayudas.enlaceArchivo} error={e.enlace}>
            <Entrada name="enlace" type="url" inputMode="url" maxLength={500} defaultValue={valor('enlace', documento?.enlace ?? '')} />
          </Campo>
        </div>
        <Campo etiqueta={textos.etiquetas.notas} opcional error={e.notas}>
          <AreaTexto name="notas" maxLength={2000} defaultValue={valor('notas', documento?.notas ?? '')} />
        </Campo>
      </section>

      <section aria-labelledby="vencimiento" className="hoja flex flex-col gap-5 p-5">
        <h2 id="vencimiento" className="text-xl font-semibold">
          {textos.titulos.vencimiento}
        </h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Campo etiqueta={textos.etiquetas.emitidoEn} opcional error={e.emitidoEn}>
            <Entrada name="emitidoEn" type="date" defaultValue={valor('emitidoEn', documento?.emitidoEn ?? '')} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.venceEn} opcional error={e.venceEn}>
            <Entrada name="venceEn" type="date" defaultValue={valor('venceEn', documento?.venceEn ?? '')} />
          </Campo>
          <Campo etiqueta={textos.etiquetas.avisoDias} ayuda={textos.ayudas.avisoDias} error={e.avisoDias}>
            <Entrada name="avisoDias" inputMode="numeric" defaultValue={valor('avisoDias', String(documento?.avisoDias ?? 30))} />
          </Campo>
        </div>
        <Casilla name="activo" value="si" etiqueta={textos.etiquetas.documentoActivo} defaultChecked={documento?.activo ?? true} />
      </section>

      <div>
        <Boton type="submit" icono={documento ? <Save className="size-5" /> : <FilePlus className="size-5" />} cargando={enviando}>
          {documento ? textos.botones.guardarDocumento : textos.botones.cargarDocumento}
        </Boton>
      </div>
    </form>
  );
}
