'use client';

import { useState, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Entrada, textos } from '@gior/ui';
import { EscanerQr } from '@/componentes/EscanerQr';
import { buscarPorCodigo } from '@/lib/codigos';

/** Abrir una herramienta escaneando su QR o escribiendo el código (ADR 184). */
export function IrPorCodigo({ herramientas }: { herramientas: Array<{ id: string; codigo: string }> }) {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const ir = (t: string) => {
    const h = buscarPorCodigo(t, herramientas);
    if (!h) return setError(textos.oficina.noEncontrada.replace('{codigo}', t.trim().slice(0, 40)));
    setError(null);
    router.push(`/admin/herramientas/${encodeURIComponent(h.id)}`);
  };
  const alTeclear = (ev: KeyboardEvent<HTMLInputElement>) => {
    if (ev.key === 'Enter' && texto.trim()) {
      ev.preventDefault();
      ir(texto);
    }
  };
  return (
    <div className="hoja flex flex-col gap-3 p-4 md:flex-row md:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <label htmlFor="ir-por-codigo" className="font-semibold">{textos.oficina.codigoOQr}</label>
        <Entrada id="ir-por-codigo" value={texto} onChange={(ev) => setTexto(ev.target.value)} onKeyDown={alTeclear} autoComplete="off" autoCapitalize="characters" enterKeyHint="go" className="max-w-md" />
        {error ? <p role="alert" className="text-sm font-semibold text-peligro">{error}</p> : null}
      </div>
      <div className="md:pt-7">
        <EscanerQr alLeer={ir} />
      </div>
    </div>
  );
}
