'use client';

import Link from '@/componentes/Enlace';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { UserCheck, X } from 'lucide-react';
import { Alerta, Boton, Campo, Desplegable, textos } from '@gior/ui';
import { cambiarPersonalLocal } from '../acciones';

type Persona = { membresiaId: string; usuarioId: string; nombre: string; rolNombre: string };

/** Quiénes tienen este local a cargo y, con permiso, sumar o quitar personas (ADR 088). */
export function PersonalDelLocal({
  localId,
  aCargo,
  candidatos,
  editable,
}: {
  localId: string;
  aCargo: Persona[];
  candidatos: Persona[];
  editable: boolean;
}) {
  const router = useRouter();
  const [elegido, setElegido] = useState('');
  const [mensaje, setMensaje] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);
  const [enviando, iniciar] = useTransition();
  const cambiar = (membresiaId: string, asignar: boolean) =>
    iniciar(async () => {
      const r = await cambiarPersonalLocal(localId, membresiaId, asignar);
      setMensaje(r.ok ? (asignar ? { tono: 'exito', texto: textos.mensajes.personaAsignada } : null) : { tono: 'peligro', texto: r.mensaje });
      if (r.ok) {
        setElegido('');
        router.refresh();
      }
    });
  return (
    <section aria-labelledby="personal-local" className="hoja flex flex-col gap-4 p-5">
      <div>
        <h2 id="personal-local" className="text-xl font-semibold">{textos.titulos.personalDelLocal}</h2>
        <p className="mt-1 text-texto-2">{textos.ayudas.personalDelLocal}</p>
      </div>
      {mensaje ? <Alerta tono={mensaje.tono}>{mensaje.texto}</Alerta> : null}
      {aCargo.length === 0 ? (
        <p className="text-texto-2">{textos.mensajes.sinPersonalLocal}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-borde">
          {aCargo.map((p) => (
            <li key={p.membresiaId} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 first:pt-0 last:pb-0">
              <Link href={`/admin/usuarios/${p.membresiaId}`} className="inline-flex min-h-11 items-center font-semibold text-marca underline underline-offset-4">
                {p.nombre}
              </Link>
              <span className="text-texto-2">{p.rolNombre}</span>
              {editable ? (
                <Boton
                  type="button"
                  variante="terciario"
                  className="ml-auto"
                  icono={<X className="size-5" />}
                  disabled={enviando}
                  aria-label={`${textos.botones.quitar}: ${p.nombre}`}
                  onClick={() => cambiar(p.membresiaId, false)}
                >
                  {textos.botones.quitar}
                </Boton>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {editable && candidatos.length > 0 ? (
        <div className="flex flex-wrap items-end gap-3">
          <Campo etiqueta={textos.etiquetas.persona} className="w-full flex-1 sm:w-auto sm:min-w-64">
            <Desplegable
              name="persona"
              opciones={candidatos.map((c) => ({ id: c.membresiaId, nombre: `${c.nombre} · ${c.rolNombre}` }))}
              valor={elegido ? [elegido] : []}
              alCambiar={(ids) => setElegido(ids[0] ?? '')}
            />
          </Campo>
          <Boton type="button" icono={<UserCheck className="size-5" />} disabled={!elegido} cargando={enviando} onClick={() => cambiar(elegido, true)}>
            {textos.botones.asignarAlLocal}
          </Boton>
        </div>
      ) : null}
    </section>
  );
}
