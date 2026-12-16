'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink, Save, Trash2 } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, GrupoBotones, clasesBoton, textos } from '@gior/ui';
import { eliminarRapido, fichaRapida, renombrarRapido, type TipoGestion } from '@/app/admin/crear-rapido/gestionar';
import type { Creado } from './FormulariosCrear';

/**
 * Ventana de editar o eliminar una opción de la lista (ADR 091). Editar = cambiar el nombre (las personas no) y
 * "Abrir la ficha" en otra pestaña para todo lo demás; eliminar = dar de baja, con confirmación.
 */
export function GestionarItem({
  tipo,
  modo,
  item,
  alListo,
  alCancelar,
}: {
  tipo: TipoGestion;
  modo: 'editar' | 'eliminar';
  item: Creado;
  alListo: (cambio: { id: string; nombre: string | null; eliminado: boolean }) => void;
  alCancelar: () => void;
}) {
  const [nombre, setNombre] = useState(item.nombre);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [ficha, setFicha] = useState<string | null>(null);
  // Para borrar hay que escribir el nombre (informe de prueba del 15/12): un toque sin querer no borra nada.
  const [confirmacion, setConfirmacion] = useState('');
  const normal = (t: string) => t.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
  const confirmado = modo !== 'eliminar' || normal(confirmacion) === normal(item.nombre);
  useEffect(() => {
    if (modo === 'editar') void fichaRapida(tipo, item.id).then(setFicha);
  }, [modo, tipo, item.id]);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirmado) return;
    setEnviando(true);
    const r = modo === 'eliminar' ? await eliminarRapido(tipo, item.id) : await renombrarRapido(tipo, item.id, nombre);
    setEnviando(false);
    if (!r.ok) return setError(r.mensaje);
    alListo({ id: item.id, nombre: modo === 'editar' ? nombre.trim() : null, eliminado: modo === 'eliminar' });
  };

  return (
    <form onSubmit={guardar} noValidate className="flex flex-col gap-5">
      {error ? <Alerta tono="peligro">{error}</Alerta> : null}
      {modo === 'eliminar' ? (
        <>
          <Alerta tono="alerta">{tipo === 'persona' ? textos.mensajes.quitarDeEmpresa : textos.mensajes.eliminarDeLista}</Alerta>
          <Campo etiqueta={textos.etiquetas.escribiNombre} ayuda={item.nombre}>
            <Entrada name="confirmacion" autoComplete="off" value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} autoFocus />
          </Campo>
        </>
      ) : tipo === 'persona' ? null : (
        <Campo etiqueta={textos.etiquetas.nombre}>
          <Entrada name="nombre" maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus />
        </Campo>
      )}
      <GrupoBotones>
        {modo === 'eliminar' ? (
          <Boton type="submit" variante="peligro" icono={<Trash2 className="size-5" />} cargando={enviando} disabled={!confirmado}>
            {textos.botones.siEliminar}
          </Boton>
        ) : tipo === 'persona' ? null : (
          <Boton type="submit" icono={<Save className="size-5" />} cargando={enviando}>
            {textos.botones.guardar}
          </Boton>
        )}
        {modo === 'editar' && ficha ? (
          <a
            href={ficha}
            target="_blank"
            rel="noopener"
            className={clasesBoton({ variante: 'secundario' })}
          >
            <ExternalLink aria-hidden="true" className="size-5" />
            {textos.botones.abrirFicha}
          </a>
        ) : null}
        <Boton type="button" variante="secundario" onClick={alCancelar}>
          {textos.botones.cancelar}
        </Boton>
      </GrupoBotones>
    </form>
  );
}
