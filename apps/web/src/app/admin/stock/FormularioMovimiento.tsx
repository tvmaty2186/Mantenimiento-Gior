'use client';

import { useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { Alerta, Boton, Campo, Desplegable, Entrada, Selector, textos } from '@gior/ui';
import { useEnvio } from '@/componentes/useEnvio';
import { useCrear } from '@/componentes/crear/useCrear';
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
  ordenes = [],
  otInicial,
}: {
  articulos: Array<Opcion & { unidad: string }>;
  depositos: Opcion[];
  articuloInicial?: string;
  tipos: TipoAlta[];
  /** OT abiertas a las que se puede cargar un egreso (ADR 076). */
  ordenes?: Opcion[];
  otInicial?: string;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoStock>(moverStock, {});
  const e = estado.errores ?? {};
  const [tipo, setTipo] = useState<TipoAlta>(otInicial && tipos.includes('egreso') ? 'egreso' : (tipos[0] ?? 'ingreso'));
  const [articuloId, setArticuloId] = useState(articuloInicial ?? '');
  const [depositoId, setDepositoId] = useState(depositos.length === 1 ? depositos[0]!.id : '');
  const [destinoId, setDestinoId] = useState('');
  const [otId, setOtId] = useState(otInicial ?? '');
  // "+ Nuevo artículo" y "+ Nuevo depósito" al final de las listas (ADR 086).
  const art = useCrear('articulo', articulos, (a) => setArticuloId(a.id), (id) => id === articuloId && setArticuloId(''));
  const paraDestino = useRef(false);
  const dep = useCrear(
    'deposito',
    depositos,
    (d) => (paraDestino.current ? setDestinoId(d.id) : setDepositoId(d.id)),
    (id) => {
      if (id === depositoId) setDepositoId('');
      if (id === destinoId) setDestinoId('');
    },
  );
  const crearDeposito = (destino: boolean) =>
    dep.crear && { ...dep.crear, alTocar: (b: string) => ((paraDestino.current = destino), dep.crear!.alTocar(b)) };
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
          <Desplegable
            name="articuloId"
            opciones={art.opciones}
            crear={art.crear}
            gestionar={art.gestionar}
            valor={articuloId ? [articuloId] : []}
            alCambiar={(ids) => setArticuloId(ids[0] ?? '')}
          />
        </Campo>
        <Campo etiqueta={textos.etiquetas.deposito} error={e.depositoId}>
          <Desplegable
            name="depositoId"
            opciones={dep.opciones}
            crear={crearDeposito(false)}
            gestionar={dep.gestionar}
            valor={depositoId ? [depositoId] : []}
            alCambiar={(ids) => {
              const nuevo = ids[0] ?? '';
              if (nuevo === destinoId) setDestinoId('');
              setDepositoId(nuevo);
            }}
          />
        </Campo>
        {tipo === 'transferencia' ? (
          <Campo etiqueta={textos.etiquetas.depositoDestino} error={e.destinoId}>
            <Desplegable
              name="destinoId"
              opciones={dep.opciones.filter((d) => d.id !== depositoId)}
              crear={crearDeposito(true)}
              gestionar={dep.gestionar}
              valor={destinoId ? [destinoId] : []}
              alCambiar={(ids) => setDestinoId(ids[0] ?? '')}
            />
          </Campo>
        ) : null}
        {tipo === 'egreso' && ordenes.length > 0 ? (
          <Campo etiqueta={textos.etiquetas.otDelEgreso} opcional ayuda={textos.ayudas.otDelEgreso} error={e.otId}>
            <Desplegable name="otId" opciones={ordenes} valor={otId ? [otId] : []} alCambiar={(ids) => setOtId(ids[0] ?? '')} />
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
      {art.ventana}
      {dep.ventana}
      <div>
        <Boton type="submit" icono={<Check className="size-5" />} cargando={enviando}>
          {textos.botones.registrar}
        </Boton>
      </div>
    </form>
  );
}
