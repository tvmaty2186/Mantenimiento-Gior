'use client';

import { useState } from 'react';
import { Pencil, Plus, Save } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Desplegable, Entrada, GrupoBotones, Ventana, textos } from '@gior/ui';
import { NuevaEspecialidad } from '@/componentes/NuevaEspecialidad';
import { useEnvio } from '@/componentes/useEnvio';
import type { Proveedor } from '@/lib/datos/tipos';
import { guardarProveedor, type EstadoProveedor } from './acciones';

const t = textos.proveedores;
type Opcion = { id: string; nombre: string };

/** Agregar un proveedor o editar uno, en una ventana (ADR 164). */
export function BotonProveedor({ proveedor: p, areas, puedeCrearEspecialidad }: { proveedor?: Proveedor; areas: Opcion[]; puedeCrearEspecialidad: boolean }) {
  const [abierta, setAbierta] = useState(false);
  const [vez, setVez] = useState(0);
  const [guardado, setGuardado] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <Boton
        variante={p ? 'secundario' : 'principal'}
        icono={p ? <Pencil className="size-5" /> : <Plus className="size-5" />}
        aria-label={p ? `${textos.botones.editar} ${p.nombre}` : undefined}
        onClick={() => {
          setGuardado(false);
          setVez((v) => v + 1);
          setAbierta(true);
        }}
      >
        {p ? textos.botones.editar : t.agregar}
      </Boton>
      {guardado && !abierta ? (
        <p role="status" className="text-sm font-semibold text-exito">
          {t.guardado}
        </p>
      ) : null}
      <Ventana abierta={abierta} titulo={p ? p.nombre : t.agregar} alCerrar={() => setAbierta(false)}>
        <Formulario
          key={vez}
          proveedor={p}
          areas={areas}
          puedeCrearEspecialidad={puedeCrearEspecialidad}
          alGuardar={() => {
            setGuardado(true);
            setAbierta(false);
          }}
        />
      </Ventana>
    </div>
  );
}

function Formulario({ proveedor: p, areas, puedeCrearEspecialidad, alGuardar }: { proveedor?: Proveedor; areas: Opcion[]; puedeCrearEspecialidad: boolean; alGuardar: () => void }) {
  const { estado, enviar, enviando } = useEnvio<EstadoProveedor>(async (previo, datos) => {
    const r = await guardarProveedor(previo, datos);
    if (r.ok) alGuardar();
    return r;
  }, {});
  const [opciones, setOpciones] = useState(areas);
  const [especialidades, setEspecialidades] = useState(p?.especialidades ?? []);
  const [creando, setCreando] = useState<string | null>(null);
  const e = estado.errores ?? {};
  return (
    <>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        {estado.mensaje && !estado.ok ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
        {p ? (
          <>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="version" value={p.version} />
          </>
        ) : null}
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
          <Entrada name="nombre" maxLength={80} defaultValue={p?.nombre} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.especialidades} error={e.especialidades} ayuda={t.especialidadesAyuda}>
          <Desplegable
            name="especialidades"
            multiple
            opciones={opciones}
            valor={especialidades}
            alCambiar={setEspecialidades}
            crear={puedeCrearEspecialidad ? { texto: textos.botones.nuevaEspecialidad, alTocar: (buscado) => setCreando(buscado) } : undefined}
          />
        </Campo>
        <Campo etiqueta={textos.etiquetas.telefono} error={e.telefono}>
          <Entrada name="telefono" type="tel" maxLength={30} defaultValue={p?.telefono} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.notas} opcional error={e.notas} ayuda={t.notasAyuda}>
          <AreaTexto name="notas" maxLength={500} defaultValue={p?.notas ?? ''} />
        </Campo>
        <div className="flex flex-col gap-1">
          <Casilla name="paraSupervisor" etiqueta={t.paraSupervisor} defaultChecked={p?.paraSupervisor ?? false} />
          <p className="text-sm text-texto-2">{t.paraSupervisorAyuda}</p>
        </div>
        {p ? <Casilla name="activo" etiqueta={textos.etiquetas.activo} defaultChecked={p.activo} /> : null}
        <GrupoBotones>
          <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
            {t.guardar}
          </Boton>
        </GrupoBotones>
      </form>
      <Ventana abierta={creando !== null} titulo={textos.botones.nuevaEspecialidad} alCerrar={() => setCreando(null)}>
        <NuevaEspecialidad
          key={creando ?? ''}
          nombreInicial={creando ?? ''}
          alCancelar={() => setCreando(null)}
          alCrear={(area) => {
            setOpciones((lista) => [...lista, area].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
            setEspecialidades((lista) => [...lista, area.id]);
            setCreando(null);
          }}
        />
      </Ventana>
    </>
  );
}
