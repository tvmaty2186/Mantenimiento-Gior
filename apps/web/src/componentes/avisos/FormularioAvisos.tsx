'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Bell, CheckCircle2, ClipboardList, FileText, Inbox, Loader2, Package, Store, Users, Warehouse, Wrench, type LucideIcon } from 'lucide-react';
import { Casilla, cx, textos } from '@gior/ui';
import { guardarMisAvisos } from './acciones';

export interface GrupoFormulario {
  id: string;
  titulo: string;
  ayuda: string | null;
  avisos: Array<{ codigo: string; etiqueta: string; activo: boolean; siempre?: boolean }>;
}

const ICONO: Record<string, LucideIcon> = {
  mis_tareas: Wrench, entregas: Package, mis_tickets: Inbox, mi_local: Store, gestion: Users, solicitudes: ClipboardList,
  panol: Warehouse, documentos: FileText,
};

type Estado = 'quieto' | 'guardando' | 'guardado' | 'error';

/**
 * Mis avisos (ADR 182): una tarjeta por grupo con su dibujo y "Todos los de este grupo". Cada cambio se guarda solo
 * (doc 11 §15.2) y lo dice arriba: "Guardando…", "Guardado" o que no se pudo.
 */
export function FormularioAvisos({ grupos, columnas }: { grupos: GrupoFormulario[]; columnas: boolean }) {
  const [valores, setValores] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(grupos.flatMap((g) => g.avisos.filter((a) => !a.siempre).map((a) => [a.codigo, a.activo]))),
  );
  const [estado, setEstado] = useState<Estado>('quieto');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vuelta = useRef(0);

  useEffect(() => () => {
    if (espera.current) clearTimeout(espera.current);
  }, []);

  function cambiar(nuevos: Record<string, boolean>) {
    const todos = { ...valores, ...nuevos };
    setValores(todos);
    setEstado('guardando');
    if (espera.current) clearTimeout(espera.current);
    const esta = ++vuelta.current;
    espera.current = setTimeout(() => {
      void guardarMisAvisos(todos)
        .then((r) => {
          if (esta !== vuelta.current) return;
          setEstado(r.mensaje ? 'error' : 'guardado');
          setMensaje(r.mensaje ?? null);
        })
        .catch(() => {
          if (esta !== vuelta.current) return;
          setEstado('error');
          setMensaje(null);
        });
    }, 400);
  }

  return (
    <div className="flex flex-col gap-4">
      <p role="status" aria-live="polite" className="flex min-h-7 items-center gap-2 text-sm font-semibold">
        {estado === 'guardando' ? (
          <>
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            {textos.avisos.guardando}
          </>
        ) : estado === 'guardado' ? (
          <span className="inline-flex items-center gap-2 text-exito">
            <CheckCircle2 aria-hidden="true" className="size-4" />
            {textos.avisos.guardado}
          </span>
        ) : estado === 'error' ? (
          <span className="inline-flex items-center gap-2 text-peligro">
            <AlertCircle aria-hidden="true" className="size-4" />
            {mensaje ?? textos.avisos.noSeGuardo}
          </span>
        ) : (
          <span className="font-normal text-texto-2">{textos.avisos.seGuardaSolo}</span>
        )}
      </p>
      <div className={columnas ? 'grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3' : 'flex flex-col gap-4'}>
        {grupos.map((g) => {
          const Icono = ICONO[g.id] ?? Bell;
          const apagables = g.avisos.filter((a) => !a.siempre);
          const prendidos = apagables.filter((a) => valores[a.codigo]).length;
          return (
            <fieldset key={g.id} className="hoja flex min-w-0 flex-col gap-1 p-4 sm:p-5">
              <legend className="sr-only">{g.titulo}</legend>
              <div aria-hidden="true" className="mb-2 flex items-center gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-marca-suave text-marca">
                  <Icono className="size-5" />
                </span>
                <span className="text-lg font-semibold">{g.titulo}</span>
              </div>
              {g.ayuda ? <p className="text-sm text-texto-2">{g.ayuda}</p> : null}
              {apagables.length > 1 ? (
                <Casilla
                  etiqueta={textos.avisos.todos}
                  className="border-b border-borde pb-1"
                  checked={prendidos === apagables.length}
                  onChange={(e) => cambiar(Object.fromEntries(apagables.map((a) => [a.codigo, e.currentTarget.checked])))}
                />
              ) : null}
              {g.avisos.map((a) => (
                // Los de OT asignada no se pueden apagar (ADR 130): marcados y deshabilitados, con el motivo.
                <Casilla
                  key={a.codigo}
                  etiqueta={a.etiqueta}
                  className={cx(!a.siempre && !valores[a.codigo] && 'opacity-90')}
                  checked={a.siempre ? true : !!valores[a.codigo]}
                  disabled={a.siempre}
                  onChange={(e) => cambiar({ [a.codigo]: e.currentTarget.checked })}
                  ayuda={a.siempre ? textos.ayudas.avisoSiempre : undefined}
                />
              ))}
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}
