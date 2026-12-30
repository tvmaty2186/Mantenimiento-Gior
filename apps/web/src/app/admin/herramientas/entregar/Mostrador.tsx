'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PackageCheck, Plus, RotateCcw, X } from 'lucide-react';
import { Alerta, Boton, Campo, Desplegable, Entrada, PanelFirma, Selector, cx, textos } from '@gior/ui';
import type { ModalidadHerramienta, TipoEntregaHerramienta } from '@/lib/datos/tipos';
import { TIPO_ENTREGA_HERRAMIENTA } from '@/componentes/estados';
import { EscanerQr } from '@/componentes/EscanerQr';
import { Miniatura } from '@/componentes/foto/Miniatura';
import { useEnvio } from '@/componentes/useEnvio';
import { buscarPorCodigo } from '@/lib/codigos';
import { entregarVarias, type EstadoMostrador } from '../acciones';

export interface HerramientaMostrador {
  id: string;
  codigo: string;
  nombre: string;
  fotoId: string | null;
  modalidad: ModalidadHerramienta;
  disponible: boolean;
  /** "Prestada a Tomás Técnico", "En reparación"… */
  estado: string;
}

const o = textos.oficina;

/**
 * Pantalla de mostrador (ADR 184): 1) técnico, 2) herramientas (código, lector, cámara o buscador; quedan en una lista
 * con ✕), 3) préstamo o asignación para todas, 4) firma acá o en su app. Al terminar se queda lista para la próxima.
 */
export function Mostrador({
  herramientas,
  tecnicos,
  venceSugerido,
  tecnicoInicial,
  herramientaInicial,
}: {
  herramientas: HerramientaMostrador[];
  tecnicos: Array<{ id: string; nombre: string }>;
  venceSugerido: string;
  tecnicoInicial: string;
  herramientaInicial: string;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoMostrador>(entregarVarias, {});
  const [tecnico, setTecnico] = useState(tecnicos.some((t) => t.id === tecnicoInicial) ? tecnicoInicial : '');
  const [elegidas, setElegidas] = useState<string[]>(() =>
    herramientas.some((h) => h.id === herramientaInicial && h.disponible) ? [herramientaInicial] : [],
  );
  const [codigo, setCodigo] = useState('');
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);
  const [tipo, setTipo] = useState<TipoEntregaHerramienta>('prestamo');
  const [firmaModo, setFirmaModo] = useState<'aqui' | 'app'>('aqui');
  const [vuelta, setVuelta] = useState(0);
  const e = estado.errores ?? {};

  // El lector de códigos escribe donde está el foco: arranca acá, sin mover la pantalla (en tablets saltaba al paso 2).
  useEffect(() => {
    document.querySelector<HTMLInputElement>('[data-codigo-mostrador]')?.focus({ preventScroll: true });
  }, []);

  // Entregadas: la pantalla queda vacía para el próximo técnico.
  const ultimaVez = useRef(0);
  useEffect(() => {
    if (estado.listo && estado.listo.vez !== ultimaVez.current) {
      ultimaVez.current = estado.listo.vez;
      setElegidas([]);
      setTecnico('');
      setAviso(null);
      setVuelta((v) => v + 1);
    }
  }, [estado.listo]);

  const agregar = useCallback(
    (texto: string) => {
      const h = buscarPorCodigo(texto, herramientas);
      const mostrado = texto.trim().slice(0, 40);
      if (!h) return setAviso({ tono: 'peligro', texto: o.noEncontrada.replace('{codigo}', mostrado) });
      if (!h.disponible) return setAviso({ tono: 'peligro', texto: o.noDisponible.replace('{codigo}', h.codigo).replace('{estado}', h.estado) });
      setElegidas((lista) => {
        if (lista.includes(h.id)) {
          setAviso({ tono: 'peligro', texto: o.yaEnLista.replace('{codigo}', h.codigo) });
          return lista;
        }
        setAviso({ tono: 'exito', texto: o.agregada.replace('{codigo}', h.codigo) });
        return [...lista, h.id];
      });
      setCodigo('');
    },
    [herramientas],
  );

  const alTeclear = (ev: KeyboardEvent<HTMLInputElement>) => {
    // Los lectores de código escriben el texto y un Enter: se agrega sin enviar el formulario.
    if (ev.key === 'Enter') {
      ev.preventDefault();
      if (codigo.trim()) agregar(codigo);
    }
  };

  const enLista = elegidas.map((id) => herramientas.find((h) => h.id === id)).filter((h): h is HerramientaMostrador => !!h);
  const nombreTecnico = tecnicos.find((t) => t.id === tecnico)?.nombre ?? '';
  const n = enLista.length;
  // Si alguna solo se presta o solo se asigna, se avisa al enviar (lo valida la base).
  const opcionesBuscar = herramientas
    .filter((h) => h.disponible && !elegidas.includes(h.id))
    .map((h) => ({ id: h.id, nombre: `${h.codigo} · ${h.nombre}` }));

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
      {estado.listo ? (
        <Alerta tono="exito">
          {(estado.listo.firmada ? o.entregadasFirmadas : o.entregadasApp)
            .replace('{n}', estado.listo.cantidad === 1 ? o.unaHerramienta : o.nHerramientas.replace('{n}', String(estado.listo.cantidad)))
            .replace('{quien}', estado.listo.quien)}
        </Alerta>
      ) : null}
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      <input type="hidden" name="tecnicoNombre" value={nombreTecnico} />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section aria-labelledby="paso-tecnico" className="hoja flex flex-col gap-4 p-5">
          <h2 id="paso-tecnico" className="text-xl font-semibold">{o.pasoTecnico}</h2>
          <Campo etiqueta={textos.etiquetas.tecnico} error={e.tecnicoId}>
            {/* Solo se elige: sin lápiz de editar al lado de cada persona (informe de auditoría). */}
            <Desplegable name="tecnicoId" opciones={tecnicos} valor={tecnico ? [tecnico] : []} alCambiar={(ids) => setTecnico(ids[0] ?? '')} />
          </Campo>

          <h2 id="paso-como" className="pt-2 text-xl font-semibold">{o.pasoComo}</h2>
          <div className="grid gap-5 md:grid-cols-2">
            <Campo etiqueta={textos.etiquetas.tipoEntregaHerr} ayuda={textos.ayudas.modalidadHerramienta} error={e.modalidad}>
              <Selector name="modalidad" value={tipo} onChange={(ev) => setTipo(ev.target.value as TipoEntregaHerramienta)}>
                {(['prestamo', 'asignacion'] as const).map((m) => (
                  <option key={m} value={m}>
                    {TIPO_ENTREGA_HERRAMIENTA[m]}
                  </option>
                ))}
              </Selector>
            </Campo>
            {tipo === 'prestamo' ? (
              <Campo etiqueta={textos.etiquetas.devolverAntes} ayuda={textos.ayudas.devolverAntes} error={e.vence}>
                <Entrada name="vence" type="datetime-local" defaultValue={venceSugerido} />
              </Campo>
            ) : null}
            <Campo etiqueta={textos.etiquetas.motivo} opcional error={e.motivo} className="md:col-span-2">
              <Entrada name="motivo" maxLength={300} autoComplete="off" />
            </Campo>
          </div>
        </section>

        <section aria-labelledby="paso-herramientas" className="hoja flex flex-col gap-4 p-5">
          <h2 id="paso-herramientas" className="text-xl font-semibold">{o.pasoHerramientas}</h2>
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <Campo etiqueta={o.codigoOQr} ayuda={o.codigoAyuda} className="flex-1">
              <Entrada
                data-codigo-mostrador=""
                value={codigo}
                onChange={(ev) => setCodigo(ev.target.value)}
                onKeyDown={alTeclear}
                autoComplete="off"
                autoCapitalize="characters"
                enterKeyHint="done"
              />
            </Campo>
            <div className="flex flex-wrap gap-2 md:mb-7">
              <Boton type="button" variante="secundario" icono={<Plus className="size-5" />} onClick={() => agregar(codigo)} disabled={!codigo.trim()}>
                {o.agregar}
              </Boton>
            </div>
          </div>
          <EscanerQr alLeer={agregar} />
          <Campo etiqueta={o.buscarHerramienta}>
            <Desplegable opciones={opcionesBuscar} valor={[]} alCambiar={(ids) => ids[0] && agregar(herramientas.find((h) => h.id === ids[0])!.codigo)} />
          </Campo>
          {aviso ? (
            <p role="status" className={cx('font-semibold', aviso.tono === 'exito' ? 'text-exito' : 'text-peligro')}>
              {aviso.texto}
            </p>
          ) : null}

          <div className="flex flex-col gap-2">
            <h3 className="font-semibold">
              {o.herramientasEnLista} <span className="numeros font-normal text-texto-2">({n})</span>
            </h3>
            {e.herramientas ? <p role="alert" className="text-sm font-semibold text-peligro">{e.herramientas}</p> : null}
            {n === 0 ? (
              <p className="rounded border border-dashed border-borde p-4 text-texto-2">{o.listaVacia}</p>
            ) : (
              <ul aria-label={o.herramientasEnLista} className="flex flex-col divide-y divide-borde rounded border border-borde">
                {enLista.map((h) => (
                  <li key={h.id} className="flex items-center gap-3 p-3">
                    <input type="hidden" name="herramientaId" value={h.id} />
                    <Miniatura fotoId={h.fotoId} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold [overflow-wrap:anywhere]">{h.nombre}</p>
                      <p className="numeros text-sm text-texto-2">
                        {h.codigo}
                        {h.modalidad !== 'ambas' ? ` · Solo ${TIPO_ENTREGA_HERRAMIENTA[h.modalidad].toLowerCase()}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={o.quitar.replace('{que}', `${h.codigo} ${h.nombre}`)}
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded text-texto-2 hover:bg-superficie hover:text-peligro"
                      onClick={() => setElegidas((l) => l.filter((x) => x !== h.id))}
                    >
                      <X className="size-5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <section aria-labelledby="paso-firma" className="hoja flex flex-col gap-4 p-5">
        <h2 id="paso-firma" className="text-xl font-semibold">{o.pasoFirma}</h2>
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">{o.firmaDelTecnico}</legend>
          {(['aqui', 'app'] as const).map((m) => (
            <label
              key={m}
              className={cx(
                'flex cursor-pointer items-start gap-3 rounded-lg border p-4',
                firmaModo === m ? 'border-marca bg-marca-suave' : 'border-borde',
              )}
            >
              <input type="radio" name="firmaModo" value={m} checked={firmaModo === m} onChange={() => setFirmaModo(m)} className="mt-1 size-5 accent-[var(--color-marca)]" />
              <span className="flex flex-col">
                <span className="font-semibold">{m === 'aqui' ? o.firmaAqui : o.firmaApp}</span>
                <span className="text-sm text-texto-2">{m === 'aqui' ? o.firmaAquiAyuda : o.firmaAppAyuda}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {firmaModo === 'aqui' ? (
          <div key={vuelta} className="flex flex-col gap-2">
            <p className="font-semibold">{nombreTecnico ? `${o.firmaDelTecnico}: ${nombreTecnico}` : o.firmaDelTecnico}</p>
            <PanelFirma name="firma" etiqueta={o.firmaDelTecnico} textoBorrar={textos.botones.borrarFirma} error={e.firma} />
          </div>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" icono={<PackageCheck className="size-5" />} cargando={enviando}>
            {o.entregarN.replace('{n}', String(n))}
          </Boton>
          {n > 0 || tecnico ? (
            <Boton
              type="button"
              variante="terciario"
              icono={<RotateCcw className="size-5" />}
              onClick={() => {
                setElegidas([]);
                setTecnico('');
                setAviso(null);
                setVuelta((v) => v + 1);
                document.querySelector<HTMLInputElement>('[data-codigo-mostrador]')?.focus();
              }}
            >
              {o.entregarOtras}
            </Boton>
          ) : null}
        </div>
      </section>
    </form>
  );
}
