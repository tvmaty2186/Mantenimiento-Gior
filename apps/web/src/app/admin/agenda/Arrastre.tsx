'use client';

import { createContext, useContext, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Alerta, Boton, Campo, EntradaFecha, GrupoBotones, Ventana, cx, textos } from '@gior/ui';
import { moverEnAgenda } from './acciones';

const TIPO = 'application/x-gior-ot';
type AOtro = { id: string; codigo: string; dia: string | null };
type Contexto = {
  activo: boolean;
  soltar: (id: string, dia: string) => void;
  moviendo: boolean;
  /** Abre la ventana "Cambiar el día de la OT" (sirve en el celular y con teclado, donde no se arrastra). */
  cambiar: (ot: AOtro) => void;
};
const ContextoArrastre = createContext<Contexto>({ activo: false, soltar: () => {}, moviendo: false, cambiar: () => {} });

export const useArrastre = () => useContext(ContextoArrastre);

/** Arrastrar una OT a otro día del almanaque, o elegir el día en una ventana (ADR 079 y 127). Sin permiso, nada cambia. */
export function ZonaArrastre({ activo, children }: { activo: boolean; children: ReactNode }) {
  const router = useRouter();
  const [moviendo, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ot, setOt] = useState<AOtro | null>(null);
  const [dia, setDia] = useState('');
  const soltar = (id: string, destino: string) =>
    iniciar(async () => {
      setError(null);
      setAviso(null);
      const r = await moverEnAgenda(id, destino);
      if (r.ok) {
        setAviso(r.programada ? textos.mensajes.otProgramadaDia : textos.mensajes.otMovidaDeDia);
        setOt(null);
        router.refresh();
      } else setError(r.mensaje);
    });
  const cambiar = (x: AOtro) => {
    setOt(x);
    setDia(x.dia ?? '');
    setError(null);
  };
  return (
    <ContextoArrastre.Provider value={{ activo, soltar, moviendo, cambiar }}>
      <div aria-live="polite" className="empty:hidden">
        {error && !ot ? <Alerta tono="peligro">{error}</Alerta> : aviso ? <Alerta tono="exito">{aviso}</Alerta> : null}
      </div>
      {children}
      {activo ? (
        <Ventana abierta={ot !== null} titulo={textos.titulos.cambiarDiaOt} alCerrar={() => setOt(null)}>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (ot && dia) soltar(ot.id, dia);
            }}
          >
            <p className="numeros font-semibold">{ot?.codigo}</p>
            <Campo etiqueta={textos.etiquetas.nuevoDia} ayuda={ot?.dia ? textos.ayudas.agendaArrastrar : textos.ayudas.agendaSinFecha}>
              <EntradaFecha tipoNativo="date" name="dia" value={dia} onChange={(e) => setDia(e.target.value)} required />
            </Campo>
            {error && ot ? <Alerta tono="peligro">{error}</Alerta> : null}
            <GrupoBotones>
              <Boton variante="secundario" onClick={() => setOt(null)}>
                {textos.botones.cancelar}
              </Boton>
              <Boton type="submit" cargando={moviendo} disabled={!dia}>
                {textos.botones.guardar}
              </Boton>
            </GrupoBotones>
          </form>
        </Ventana>
      ) : null}
    </ContextoArrastre.Provider>
  );
}

export function Arrastrable({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  const { activo, moviendo } = useContext(ContextoArrastre);
  if (!activo) return <div className={className}>{children}</div>;
  return (
    <div
      draggable={!moviendo}
      onDragStart={(e) => {
        e.dataTransfer.setData(TIPO, id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      className={cx('cursor-grab active:cursor-grabbing', className)}
      data-ot={id}
    >
      {children}
    </div>
  );
}

export function DiaDestino({ dia, children, className }: { dia: string; children: ReactNode; className?: string }) {
  const { activo, soltar } = useContext(ContextoArrastre);
  const [encima, setEncima] = useState(false);
  if (!activo) return <div className={cx('flex flex-col gap-1', className)}>{children}</div>;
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
      className={cx('flex flex-col gap-1 rounded', encima && 'bg-marca-suave outline-2 outline-dashed outline-marca', className)}
    >
      {children}
    </div>
  );
}
