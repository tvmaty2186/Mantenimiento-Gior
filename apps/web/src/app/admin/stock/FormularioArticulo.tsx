'use client';

import { PackagePlus, Save } from 'lucide-react';
import { Alerta, AreaTexto, Boton, Campo, Casilla, Entrada, Selector, textos } from '@gior/ui';
import { CATEGORIAS_ARTICULO, type Articulo } from '@/lib/datos/tipos';
import { CATEGORIA_ARTICULO } from '@/componentes/estados';
import { useEnvio } from '@/componentes/useEnvio';
import { guardarArticulo, type EstadoStock } from './acciones';
import { CampoFoto } from '@/componentes/foto/CampoFoto';
import { SelectorUnidad } from '@/componentes/SelectorUnidad';

export function FormularioArticulo({ articulo }: { articulo?: Articulo }) {
  const { estado, enviar, enviando } = useEnvio<EstadoStock>(guardarArticulo, {});
  const e = estado.errores ?? {};
  return (
    <form onSubmit={enviar} noValidate className="hoja flex flex-col gap-5 p-5">
      <h2 className="text-xl font-semibold">{textos.titulos.datosArticulo}</h2>
      {estado.mensaje ? <Alerta tono="peligro">{estado.mensaje}</Alerta> : null}
      {articulo ? (
        <>
          <input type="hidden" name="id" value={articulo.id} />
          <input type="hidden" name="version" value={articulo.version} />
        </>
      ) : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Campo etiqueta={textos.etiquetas.codigo} error={e.codigo}>
          <Entrada name="codigo" maxLength={30} autoCapitalize="characters" defaultValue={articulo?.codigo ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
          <Entrada name="nombre" maxLength={120} defaultValue={articulo?.nombre ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.categoria} error={e.categoria}>
          <Selector name="categoria" defaultValue={articulo?.categoria ?? 'repuesto'}>
            {CATEGORIAS_ARTICULO.map((c) => (
              <option key={c} value={c}>
                {CATEGORIA_ARTICULO[c]}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={textos.etiquetas.unidad} error={e.unidad}>
          <SelectorUnidad actual={articulo?.unidad} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.stockMinimo} error={e.stockMinimo}>
          <Entrada name="stockMinimo" inputMode="decimal" defaultValue={String(articulo?.stockMinimo ?? 0).replace('.', ',')} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.reposicionDias} ayuda={textos.ayudas.reposicionDias} opcional error={e.reposicionDias}>
          <Entrada name="reposicionDias" inputMode="numeric" maxLength={4} defaultValue={articulo?.reposicionDias ? String(articulo.reposicionDias) : ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.marca} opcional error={e.marca}>
          <Entrada name="marca" maxLength={60} defaultValue={articulo?.marca ?? ''} />
        </Campo>
      </div>
      <Campo etiqueta={textos.etiquetas.descripcion} opcional error={e.descripcion}>
        <AreaTexto name="descripcion" maxLength={1000} defaultValue={articulo?.descripcion ?? ''} />
      </Campo>
      {articulo ? null : <CampoFoto ayuda={textos.ayudas.fotoArticulo} error={e.foto} />}
      <Casilla name="activo" value="si" etiqueta={textos.etiquetas.articuloActivo} defaultChecked={articulo?.activo ?? true} />
      <div>
        <Boton type="submit" icono={articulo ? <Save className="size-5" /> : <PackagePlus className="size-5" />} cargando={enviando}>
          {articulo ? textos.botones.guardarArticulo : textos.botones.crearArticulo}
        </Boton>
      </div>
    </form>
  );
}
