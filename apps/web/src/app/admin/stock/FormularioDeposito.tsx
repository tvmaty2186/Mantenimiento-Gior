'use client';

import { useState } from 'react';
import { Save, Warehouse } from 'lucide-react';
import { Alerta, Boton, Campo, Casilla, Entrada, Selector, textos } from '@gior/ui';
import { ElegirConAlta } from '@/componentes/crear/DesplegableConAlta';
import { TIPOS_DEPOSITO, type Deposito, type TipoDeposito } from '@/lib/datos/tipos';
import { TIPO_DEPOSITO } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarDeposito, type EstadoStock } from './acciones';

export function FormularioDeposito({
  deposito,
  tecnicos,
  sitios = [],
}: {
  deposito?: Deposito;
  tecnicos: Array<{ id: string; nombre: string }>;
  sitios?: Array<{ id: string; nombre: string }>;
}) {
  const { estado, enviar, enviando } = useEnvio<EstadoStock>(guardarDeposito, {});
  const e = estado.errores ?? {};
  const [tipo, setTipo] = useState<TipoDeposito>(deposito?.tipo ?? 'central');
  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {deposito ? (
        <>
          <input type="hidden" name="id" value={deposito.id} />
          <input type="hidden" name="version" value={deposito.version} />
        </>
      ) : null}
      <div className="grid gap-5 md:grid-cols-3">
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
          <Entrada name="nombre" maxLength={80} defaultValue={deposito?.nombre ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.tipoDeposito} error={e.tipo}>
          <Selector name="tipo" value={tipo} onChange={(ev) => setTipo(ev.target.value as TipoDeposito)}>
            {TIPOS_DEPOSITO.map((t) => (
              <option key={t} value={t}>
                {TIPO_DEPOSITO[t]}
              </option>
            ))}
          </Selector>
        </Campo>
        {tipo === 'movil_tecnico' ? (
          <Campo etiqueta={textos.etiquetas.tecnicoDeposito} ayuda={textos.ayudas.depositoMovil} error={e.tecnicoId}>
            <ElegirConAlta alta="persona" name="tecnicoId" opcional opciones={tecnicos} inicial={deposito?.tecnicoId ?? ''} />
          </Campo>
        ) : (
          <Campo etiqueta={textos.etiquetas.sitioDelDeposito} ayuda={textos.ayudas.sitioDelDeposito} error={e.sitioId}>
            <Selector name="sitioId" defaultValue={deposito?.sitioId ?? ''}>
              <option value="">{textos.estados.sinLugar}</option>
              {sitios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </Selector>
          </Campo>
        )}
      </div>
      <Casilla name="activo" value="si" etiqueta={textos.etiquetas.depositoActivo} defaultChecked={deposito?.activo ?? true} />
      <div>
        <Boton type="submit" icono={deposito ? <Save className="size-5" /> : <Warehouse className="size-5" />} cargando={enviando}>
          {deposito ? textos.botones.guardarDeposito : textos.botones.crearDeposito}
        </Boton>
      </div>
    </form>
  );
}
