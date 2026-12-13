'use client';

import { createContext, useContext, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Alerta, cx, textos } from '@gior/ui';
import { moverEnAgenda } from './acciones';

const TIPO = 'application/x-gior-ot';
type Contexto = { activo: boolean; soltar: (id: string, dia: string) => void; moviendo: boolean };
const ContextoArrastre = createContext<Contexto>({ activo: false, soltar: () => {}, moviendo: false });

/** Arrastrar una OT a otro día de la agenda (ADR 079). Sin permiso, todo queda como antes. */
export function ZonaArrastre({ activo, children }: { activo: boolean; children: ReactNode }) {
  const router = useRouter();
  const [moviendo, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const soltar = (id: string, dia: string) =>
    iniciar(async () => {
      setError(null);
      setAviso(null);
      const r = await moverEnAgenda(id, dia);
      if (r.ok) {
        setAviso(textos.mensajes.otMovidaDeDia);
        router.refresh();
      } else setError(r.mensaje);
    });
  return (
    <ContextoArrastre.Provider value={{ activo, soltar, moviendo }}>
      <div aria-live="polite" className="empty:hidden">
        {error ? <Alerta tono="peligro">{error}</Alerta> : aviso ? <Alerta tono="exito">{aviso}</Alerta> : null}
      </div>
      {children}
    </ContextoArrastre.Provider>
  );
}

export function Arrastrable({ id, children }: { id: string; children: ReactNode }) {
  const { activo, moviendo } = useContext(ContextoArrastre);
  if (!activo) return <>{children}</>;
  return (
    <div
      draggable={!moviendo}
      onDragStart={(e) => {
        e.dataTransfer.setData(TIPO, id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      className="cursor-grab active:cursor-grabbing"
      data-ot={id}
    >
      {children}
    </div>
  );
}

export function DiaDestino({ dia, children }: { dia: string; children: ReactNode }) {
  const { activo, soltar } = useContext(ContextoArrastre);
  const [encima, setEncima] = useState(false);
  if (!activo) return <div className="flex flex-col gap-1">{children}</div>;
  return (
    <div
      data-dia={dia}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(TIPO)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setEncima(true);
      }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => {
        e.preventDefault();
        setEncima(false);
        const id = e.dataTransfer.getData(TIPO);
        if (id) soltar(id, dia);
      }}
      className={cx('flex min-h-16 flex-col gap-1 rounded', encima && 'bg-marca-suave outline-2 outline-dashed outline-marca')}
    >
      {children}
    </div>
  );
}
