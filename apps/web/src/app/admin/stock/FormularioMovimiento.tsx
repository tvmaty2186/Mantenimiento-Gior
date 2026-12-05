'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { Alerta, Boton, Campo, Entrada, Selector, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { moverStock, type EstadoStock } from './acciones';

type Opcion = { id: string; nombre: string };
type TipoAlta = 'ingreso' | 'egreso' | 'ajuste' | 'transferencia';

const TIPOS: Array<[TipoAlta, string]> = [
  ['ingreso', 'Ingreso (entra al depósito)'],
  ['egreso', 'Egreso (sale del depósito)'],
  ['transferencia', 'Transferencia a otro depósito'],
  ['ajuste', 'Ajuste por recuento'],
];

/** Alta de un movimiento de stock. `tipos`: los que el usuario puede hacer (ajuste pide stock.ajustar). */
export function FormularioMovimiento({
  articulos,
  depositos,
  articuloInicial,
  tipos,
}: {
  articulos: Array<Opcion & { unidad: string }>;
  depositos: Opcion[];
  articuloInicial?: string;
  tipos: TipoAlta[];
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoStock>(moverStock, {});
  const e = estado.errores ?? {};
  const [tipo, setTipo] = useState<TipoAlta>(tipos[0] ?? 'ingreso');
  const [articuloId, setArticuloId] = useState(articuloInicial ?? '');
  const [depositoId, setDepositoId] = useState(depositos.length === 1 ? depositos[0]!.id : '');
  const unidad = articulos.find((a) => a.id === articuloId)?.unidad;

  return (
    <form onSubmit={enviar} noValidate className="hoja flex flex-col gap-5 p-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.tipoMovimiento} error={e.tipo}>
          <Selector name="tipo" value={tipo} onChange={(ev) => setTipo(ev.target.value as TipoAlta)}>
            {TIPOS.filter(([t]) => tipos.includes(t)).map(([t, texto]) => (
              <option key={t} value={t}>
                {texto}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.articulo} error={e.articuloId}>
          <Selector name="articuloId" value={articuloId} onChange={(ev) => setArticuloId(ev.target.value)}>
            <option value="">—</option>
            {articulos.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.deposito} error={e.depositoId}>
          <Selector name="depositoId" value={depositoId} onChange={(ev) => setDepositoId(ev.target.value)}>
            <option value="">—</option>
            {depositos.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </Selector>
        </Campo>
        {tipo === 'transferencia' ? (
          <Campo etiqueta={textos.etiquetas.depositoDestino} error={e.destinoId}>
            <Selector name="destinoId" defaultValue="">
              <option value="">—</option>
              {depositos
                .filter((d) => d.id !== depositoId)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre}
                  </option>
                ))}
            </Selector>
          </Campo>
        ) : null}
        <Campo
          etiqueta={`${tipo === 'ajuste' ? textos.etiquetas.cantidadContada : textos.etiquetas.cantidad}${unidad ? ` (${unidad})` : ''}`}
          ayuda={tipo === 'ajuste' ? textos.ayudas.ajuste : undefined}
          error={e.cantidad}
        >
          <Entrada name="cantidad" inputMode="decimal" />
        </Campo>
        <Campo etiqueta={textos.etiquetas.motivo} opcional={tipo !== 'ajuste'} error={e.motivo}>
          <Entrada name="motivo" maxLength={300} />
        </Campo>
      </div>
      <div>
        <Boton type="submit" icono={<Check className="size-5" />} cargando={enviando}>
          {textos.botones.registrar}
        </Boton>
      </div>
    </form>
  );
}
