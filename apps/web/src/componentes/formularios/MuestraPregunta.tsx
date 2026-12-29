import { INFO_TIPO_CAMPO, TEXTO_ITEM_CHECKLIST, type Campo } from '@gior/shared';
import { cx, textos } from '@gior/ui';
import { ICONO_TIPO } from './iconosTipo';

const MAX_A_LA_VISTA = 6;

/** Cómo se va a ver la respuesta, dibujada y sin tocar: es lo que muestra una tarjeta cerrada del editor (ADR 175). */
export function MuestraPregunta({ campo: c }: { campo: Campo }) {
  switch (c.tipo) {
    case 'texto_corto':
      return <Renglon>{textos.editor.muestraCorta}</Renglon>;
    case 'texto_largo':
      return <Renglon largo>{textos.editor.muestraLarga}</Renglon>;
    case 'si_no':
      return <Lista marca="redonda" nombres={[textos.botones.si, textos.botones.no]} />;
    case 'opcion_unica':
      return <Lista marca="redonda" nombres={c.config.opciones.map((o) => o.texto)} />;
    case 'opcion_multiple':
      return <Lista marca="cuadrada" nombres={c.config.opciones.map((o) => o.texto)} />;
    case 'lista':
      return <Lista marca="numero" nombres={c.config.opciones.map((o) => o.texto)} />;
    case 'tareas_hechas':
      return <Lista marca="cuadrada" nombres={c.config.items.map((o, i) => `${i + 1}. ${o.texto}`)} />;
    case 'checklist': {
      const estados = [TEXTO_ITEM_CHECKLIST.ok, TEXTO_ITEM_CHECKLIST.no_ok, ...(c.config.permitir_na ? [TEXTO_ITEM_CHECKLIST.na] : [])];
      return (
        <div className="flex flex-col gap-3">
          {c.config.items.slice(0, MAX_A_LA_VISTA).map((o) => (
            <div key={o.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
              <span className="min-w-0 [overflow-wrap:anywhere]">{o.texto}</span>
              <span className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-texto-2">
                {estados.map((e) => (
                  <span key={e} className="inline-flex items-center gap-2">
                    <Marca tipo="redonda" />
                    {e}
                  </span>
                ))}
              </span>
            </div>
          ))}
          <Mas total={c.config.items.length} />
        </div>
      );
    }
    case 'numero': {
      const { min, max, unidad } = c.config;
      const rango = min !== undefined && max !== undefined ? `de ${min} a ${max}` : min !== undefined ? `desde ${min}` : max !== undefined ? `hasta ${max}` : '';
      return <Renglon>{[INFO_TIPO_CAMPO.numero.nombre, unidad ? `en ${unidad}` : '', rango].filter(Boolean).join(' ')}</Renglon>;
    }
    case 'medicion': {
      const { min_ok: min, max_ok: max, unidad } = c.config;
      const rango = min !== undefined && max !== undefined ? `de ${min} a ${max}` : min !== undefined ? `desde ${min}` : max !== undefined ? `hasta ${max}` : '';
      return <Renglon>{`${INFO_TIPO_CAMPO.medicion.nombre} en ${unidad}${rango ? ` · aceptable ${rango}` : ''}`}</Renglon>;
    }
    case 'escala':
      return (
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2 text-texto-2">
          {c.config.etiqueta_min ? <span>{c.config.etiqueta_min}</span> : null}
          {Array.from({ length: c.config.max }, (_, i) => (
            <span key={i} className="numeros flex flex-col items-center gap-1 text-sm">
              {i + 1}
              <Marca tipo="redonda" />
            </span>
          ))}
          {c.config.etiqueta_max ? <span>{c.config.etiqueta_max}</span> : null}
        </div>
      );
    default: {
      const Icono = ICONO_TIPO[c.tipo];
      return (
        <p className="flex items-center gap-3 text-texto-2">
          <Icono className="size-5 shrink-0" />
          <span className="min-w-0">{INFO_TIPO_CAMPO[c.tipo].descripcion}</span>
        </p>
      );
    }
  }
}

function Renglon({ children, largo = false }: { children: string; largo?: boolean }) {
  return <p className={cx('w-full border-b border-dotted border-borde-campo pb-1 text-texto-2', !largo && 'sm:w-3/5')}>{children}</p>;
}

/** Redondel, cuadrado o número que va delante de cada opción. */
export function Marca({ tipo, numero }: { tipo: 'redonda' | 'cuadrada' | 'numero'; numero?: number }) {
  if (tipo === 'numero') return <span className="numeros inline-flex w-5 shrink-0 justify-center text-texto-2">{numero}.</span>;
  return <span className={cx('inline-block size-5 shrink-0 border-2 border-borde-campo', tipo === 'redonda' ? 'rounded-full' : 'rounded')} />;
}

function Lista({ marca, nombres }: { marca: 'redonda' | 'cuadrada' | 'numero'; nombres: string[] }) {
  return (
    <div className="flex flex-col gap-3">
      {nombres.slice(0, MAX_A_LA_VISTA).map((t, i) => (
        <span key={i} className="flex items-start gap-3">
          <Marca tipo={marca} numero={i + 1} />
          <span className="min-w-0 [overflow-wrap:anywhere]">{t}</span>
        </span>
      ))}
      <Mas total={nombres.length} />
    </div>
  );
}

function Mas({ total }: { total: number }) {
  return total > MAX_A_LA_VISTA ? <span className="text-sm text-texto-2">{textos.editor.masItems.replace('{n}', String(total - MAX_A_LA_VISTA))}</span> : null;
}
