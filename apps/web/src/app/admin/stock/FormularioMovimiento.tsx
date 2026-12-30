'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Plus, RotateCcw, X } from 'lucide-react';
import { Alerta, Boton, Campo, Desplegable, Entrada, Selector, cx, textos } from '@gior/ui';
import Link from '@/componentes/Enlace';
import { useEnvio } from '@/componentes/useEnvio';
import { useCrear } from '@/componentes/crear/useCrear';
import { moverStockVarios, type EstadoMovimientos } from './acciones';

type Opcion = { id: string; nombre: string };
type TipoAlta = 'ingreso' | 'egreso' | 'ajuste' | 'transferencia';

const TIPOS: Array<[TipoAlta, string]> = [
  ['ingreso', 'Ingreso (entra al depósito)'],
  ['egreso', 'Egreso (sale del depósito)'],
  ['transferencia', 'Transferencia a otro depósito'],
  ['ajuste', 'Ajuste por recuento'],
];

const o = textos.oficina;
const num = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 2 });
const leerNumero = (t: string) => {
  const n = Number(t.trim().replace(',', '.'));
  return t.trim() === '' || !Number.isFinite(n) ? null : n;
};

interface Renglon {
  clave: number;
  articuloId: string;
  cantidad: string;
}

/**
 * Movimiento de stock con varios renglones (ADR 184): tipo, depósito y motivo una vez; después un renglón por artículo,
 * con cuánto hay en el depósito elegido y si un egreso no alcanza. Al registrar se queda lista para otro.
 * `tipos`: los que el usuario puede hacer (ajuste pide stock.ajustar).
 */
export function FormularioMovimiento({
  articulos,
  depositos,
  saldos,
  articuloInicial,
  tipos,
  ordenes = [],
  otInicial,
}: {
  articulos: Array<Opcion & { unidad: string }>;
  depositos: Opcion[];
  /** Saldo por artículo y depósito: `${articuloId}|${depositoId}` → cantidad. */
  saldos: Record<string, number>;
  articuloInicial?: string;
  tipos: TipoAlta[];
  /** OT abiertas a las que se puede cargar un egreso (ADR 076). */
  ordenes?: Opcion[];
  otInicial?: string;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoMovimientos>(moverStockVarios, {});
  const e = estado.errores ?? {};
  const [tipo, setTipo] = useState<TipoAlta>(otInicial && tipos.includes('egreso') ? 'egreso' : (tipos[0] ?? 'ingreso'));
  const [depositoId, setDepositoId] = useState(depositos.length === 1 ? depositos[0]!.id : '');
  const [destinoId, setDestinoId] = useState('');
  const [otId, setOtId] = useState(otInicial ?? '');
  const proxima = useRef(1);
  const [renglones, setRenglones] = useState<Renglon[]>([{ clave: 0, articuloId: articuloInicial ?? '', cantidad: '' }]);
  const [vuelta, setVuelta] = useState(0);
  // Para qué renglón se está creando un artículo nuevo.
  const paraRenglon = useRef(0);
  const cambiar = (clave: number, cambio: Partial<Renglon>) => setRenglones((l) => l.map((r) => (r.clave === clave ? { ...r, ...cambio } : r)));
  // "+ Nuevo artículo" y "+ Nuevo depósito" al final de las listas (ADR 086).
  const art = useCrear('articulo', articulos, (a) => cambiar(paraRenglon.current, { articuloId: a.id }), (id) =>
    setRenglones((l) => l.map((r) => (r.articuloId === id ? { ...r, articuloId: '' } : r))),
  );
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

  // Registrado: la pantalla queda vacía para el próximo remito (mismo tipo y depósito).
  const ultimaVez = useRef(0);
  useEffect(() => {
    if (estado.listo && estado.listo.vez !== ultimaVez.current) {
      ultimaVez.current = estado.listo.vez;
      setRenglones([{ clave: proxima.current++, articuloId: '', cantidad: '' }]);
      setVuelta((v) => v + 1);
    }
  }, [estado.listo]);

  const nombreDeposito = depositos.find((d) => d.id === depositoId)?.nombre ?? '';
  const sale = tipo === 'egreso' || tipo === 'transferencia';
  const validos = renglones.filter((r) => r.articuloId).length;

  return (
    <form key={vuelta} onSubmit={enviar} noValidate className="flex flex-col gap-6">
      {estado.listo ? (
        <Alerta tono="exito">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span>{estado.listo.renglones === 1 ? o.unRenglonListo : o.renglonesListos.replace('{n}', String(estado.listo.renglones))}</span>
            <Link href="/admin/stock" className="font-semibold text-marca underline underline-offset-4">
              {o.verStock}
            </Link>
          </div>
        </Alerta>
      ) : null}
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {articuloInicial ? <input type="hidden" name="volverA" value={articuloInicial} /> : null}

      <section className="hoja grid gap-5 p-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.tipoMovimiento} error={e.tipo}>
          <Selector name="tipo" value={tipo} onChange={(ev) => setTipo(ev.target.value as TipoAlta)}>
            {TIPOS.filter(([t]) => tipos.includes(t)).map(([t, texto]) => (
              <option key={t} value={t}>
                {texto}
              </option>
            ))}
          </Selector>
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
        <Campo etiqueta={textos.etiquetas.motivo} opcional={tipo !== 'ajuste'} error={e.motivo}>
          <Entrada name="motivo" maxLength={300} />
        </Campo>
      </section>

      <section aria-labelledby="renglones" className="hoja flex flex-col gap-4 p-5">
        <div>
          <h2 id="renglones" className="text-xl font-semibold">{o.renglones}</h2>
          <p className="text-sm text-texto-2">{o.renglonesAyuda}</p>
        </div>
        {e.renglones ? <p role="alert" className="text-sm font-semibold text-peligro">{e.renglones}</p> : null}
        <ol className="flex flex-col gap-4">
          {renglones.map((r, i) => {
            const a = articulos.find((x) => x.id === r.articuloId);
            const saldo = a && depositoId ? (saldos[`${a.id}|${depositoId}`] ?? 0) : null;
            const n = leerNumero(r.cantidad);
            const falta = sale && saldo !== null && n !== null && n > saldo;
            const saldoTexto =
              saldo === null || !a
                ? a ? o.eligeDeposito : null
                : falta
                  ? o.noAlcanza.replace('{cant}', num(saldo)).replace('{unidad}', a.unidad)
                  : sale && n !== null && n > 0
                    ? o.quedan.replace('{cant}', num(saldo)).replace('{unidad}', a.unidad).replace('{resto}', `${num(saldo - n)} ${a.unidad}`)
                    : o.hayEn.replace('{cant}', num(saldo)).replace('{unidad}', a.unidad).replace('{deposito}', nombreDeposito);
            const etiquetaArt = i === 0 ? textos.etiquetas.articulo : o.articuloN.replace('{n}', String(i + 1));
            const etiquetaCant = `${tipo === 'ajuste' ? textos.etiquetas.cantidadContada : textos.etiquetas.cantidad}${i === 0 ? '' : ` ${i + 1}`}${a ? ` (${a.unidad})` : ''}`;
            return (
              <li key={r.clave} className="grid items-start gap-3 border-b border-borde pb-4 last:border-b-0 last:pb-0 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]">
                <input type="hidden" name="renglon" value={r.clave} />
                <Campo etiqueta={etiquetaArt} error={e[`articulo-${r.clave}`]}>
                  <Desplegable
                    name={`articuloId-${r.clave}`}
                    opciones={art.opciones.filter((x) => x.id === r.articuloId || !renglones.some((y) => y.articuloId === x.id))}
                    crear={art.crear && { ...art.crear, alTocar: (b: string) => ((paraRenglon.current = r.clave), art.crear!.alTocar(b)) }}
                    gestionar={art.gestionar}
                    valor={r.articuloId ? [r.articuloId] : []}
                    alCambiar={(ids) => cambiar(r.clave, { articuloId: ids[0] ?? '' })}
                  />
                </Campo>
                <Campo
                  etiqueta={etiquetaCant}
                  ayuda={i === 0 && tipo === 'ajuste' ? textos.ayudas.ajuste : undefined}
                  error={e[`cantidad-${r.clave}`]}
                >
                  <Entrada name={`cantidad-${r.clave}`} inputMode="decimal" value={r.cantidad} onChange={(ev) => cambiar(r.clave, { cantidad: ev.target.value })} />
                </Campo>
                <div className="flex items-center md:pt-8">
                  {renglones.length > 1 ? (
                    <button
                      type="button"
                      aria-label={o.quitarRenglon.replace('{n}', String(i + 1))}
                      onClick={() => setRenglones((l) => l.filter((x) => x.clave !== r.clave))}
                      className="inline-flex size-11 items-center justify-center rounded text-texto-2 hover:bg-superficie hover:text-peligro"
                    >
                      <X className="size-5" aria-hidden />
                    </button>
                  ) : null}
                </div>
                {saldoTexto ? (
                  <p className={cx('-mt-1 text-sm md:col-span-3', falta ? 'font-semibold text-peligro' : 'text-texto-2')}>{saldoTexto}</p>
                ) : null}
              </li>
            );
          })}
        </ol>
        <div>
          <Boton
            type="button"
            variante="secundario"
            icono={<Plus className="size-5" />}
            onClick={() => setRenglones((l) => [...l, { clave: proxima.current++, articuloId: '', cantidad: '' }])}
            disabled={renglones.length >= 100}
          >
            {o.agregarRenglon}
          </Boton>
        </div>
      </section>
      {art.ventana}
      {dep.ventana}
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" icono={<Check className="size-5" />} cargando={enviando}>
          {validos > 1 ? o.registrarN.replace('{n}', String(validos)) : textos.botones.registrar}
        </Boton>
        {estado.listo ? (
          <Boton type="button" variante="terciario" icono={<RotateCcw className="size-5" />} onClick={() => setVuelta((v) => v + 1)}>
            {o.registrarOtro}
          </Boton>
        ) : null}
      </div>
    </form>
  );
}
