'use client';

import { useState, type ReactNode } from 'react';
import { UserRound } from 'lucide-react';
import { Campo, Entrada, Selector, textos } from '@gior/ui';
import type { Legajo } from '@/lib/datos/tipos';
import { fotoCarnet } from '@/lib/fotos';
import { generarNombreUsuario } from '@/lib/legajo';

const TALLES_LETRA = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 border-t border-borde pt-4 first:border-t-0 first:pt-0">
      <legend className="float-left mb-1 w-full text-lg font-semibold">{titulo}</legend>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{children}</div>
    </fieldset>
  );
}

/** Talle con lista (XS a XXXL) que conserva un valor viejo que no esté en la lista. */
function Talle({ name, valor, ...resto }: { name: string; valor: string } & Record<string, unknown>) {
  const opciones = valor && !TALLES_LETRA.includes(valor) ? [valor, ...TALLES_LETRA] : TALLES_LETRA;
  // `resto`: id y aria-* que pone Campo, para que la lista quede unida a su etiqueta.
  return (
    <Selector {...resto} name={name} defaultValue={valor}>
      <option value="">{textos.etiquetas.sinDato}</option>
      {opciones.map((t) => (
        <option key={t} value={t}>
          {t}
        </option>
      ))}
    </Selector>
  );
}

/**
 * Campos del legajo (ADR 093), en el orden en que se piden: datos personales, contacto, trabajo, ropa y acceso.
 * `modo`: "invitar" (el mail se escribe y el usuario se arma solo), "editar" (quien edita usuarios) o "propio".
 * `extraTrabajo`: lo que agrega cada pantalla en Trabajo (rol y locales al invitar).
 */
export function CamposLegajo({
  modo,
  valores,
  errores = {},
  sectores = [],
  extraTrabajo,
  emailObligatorio = true,
}: {
  modo: 'invitar' | 'editar' | 'propio';
  valores?: Partial<Legajo>;
  errores?: Record<string, string>;
  sectores?: string[];
  extraTrabajo?: ReactNode;
  emailObligatorio?: boolean;
}) {
  const v = valores ?? {};
  const [nombre, setNombre] = useState(v.nombre ?? '');
  const [apellido, setApellido] = useState(v.apellido ?? '');
  const [usuario, setUsuario] = useState(v.nombreUsuario ?? '');
  const [usuarioTocado, setUsuarioTocado] = useState(modo !== 'invitar');
  const [foto, setFoto] = useState<string | null>(v.fotoUrl ?? null);
  const [errorFoto, setErrorFoto] = useState<string | null>(null);
  const usuarioMostrado = usuarioTocado ? usuario : generarNombreUsuario(nombre, apellido);
  const e = errores;

  return (
    <div className="flex flex-col gap-6">
      <Seccion titulo={textos.titulos.datosPersonales}>
        <div className="flex items-center gap-4 md:col-span-2 xl:col-span-3">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element -- foto del legajo (URL firmada o vista previa local)
            <img src={foto} alt={textos.etiquetas.fotoLegajo} className="size-24 shrink-0 rounded-full border border-borde object-cover" />
          ) : (
            <span aria-hidden="true" className="inline-flex size-24 shrink-0 items-center justify-center rounded-full border border-borde bg-superficie">
              <UserRound className="size-10 text-texto-2" />
            </span>
          )}
          <Campo etiqueta={textos.etiquetas.fotoLegajo} opcional error={errorFoto ?? e.foto} className="min-w-0 flex-1">
            <input
              type="file"
              name="foto"
              accept="image/*"
              className="block w-full min-w-0 text-base file:mr-3 file:min-h-11 file:rounded-md file:border file:border-borde-campo file:bg-fondo file:px-3 file:font-semibold"
              onChange={async (ev) => {
                const campo = ev.currentTarget;
                const archivo = campo.files?.[0];
                if (!archivo) return;
                const jpg = await fotoCarnet(archivo);
                if (!jpg) {
                  setErrorFoto(textos.mensajes.fotoNoJpg);
                  campo.value = '';
                  return;
                }
                setErrorFoto(null);
                const dt = new DataTransfer();
                dt.items.add(jpg);
                campo.files = dt.files;
                setFoto(URL.createObjectURL(jpg));
              }}
            />
          </Campo>
        </div>
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
          <Entrada name="nombre" autoComplete="off" maxLength={80} value={nombre} onChange={(ev) => setNombre(ev.target.value)} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.apellido} opcional error={e.apellido}>
          <Entrada name="apellido" autoComplete="off" maxLength={80} value={apellido} onChange={(ev) => setApellido(ev.target.value)} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.dni} opcional error={e.dni}>
          <Entrada name="dni" inputMode="numeric" maxLength={12} defaultValue={v.dni ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.cuil} opcional ayuda={textos.ayudas.cuil} error={e.cuil}>
          <Entrada name="cuil" inputMode="numeric" maxLength={13} defaultValue={v.cuil ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.fechaNacimiento} opcional error={e.fechaNacimiento}>
          <Entrada name="fechaNacimiento" type="date" defaultValue={v.fechaNacimiento ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.domicilio} opcional error={e.domicilio}>
          <Entrada name="domicilio" maxLength={200} defaultValue={v.domicilio ?? ''} />
        </Campo>
      </Seccion>

      <Seccion titulo={textos.titulos.contacto}>
        <Campo etiqueta={textos.etiquetas.telefonoWhatsapp} opcional error={e.telefono}>
          <Entrada name="telefono" type="tel" inputMode="tel" maxLength={30} defaultValue={v.telefono ?? ''} />
        </Campo>
        {modo === 'invitar' ? (
          <Campo etiqueta={textos.etiquetas.emailOpcional} opcional={!emailObligatorio} error={e.email}>
            <Entrada name="email" type="email" inputMode="email" autoComplete="off" />
          </Campo>
        ) : (
          <Campo etiqueta={textos.etiquetas.emailOpcional} opcional>
            <Entrada value={v.email || '—'} readOnly disabled />
          </Campo>
        )}
        <Campo etiqueta={textos.etiquetas.contactoEmergencia} opcional error={e.contactoEmergencia}>
          <Entrada name="contactoEmergencia" maxLength={80} defaultValue={v.contactoEmergencia ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.telefonoEmergencia} opcional error={e.telefonoEmergencia}>
          <Entrada name="telefonoEmergencia" type="tel" inputMode="tel" maxLength={30} defaultValue={v.telefonoEmergencia ?? ''} />
        </Campo>
      </Seccion>

      <Seccion titulo={textos.titulos.trabajo}>
        {extraTrabajo}
        {modo === 'propio' ? (
          <Campo etiqueta={textos.etiquetas.rol} opcional>
            <Entrada value={v.rol ?? ''} readOnly disabled />
          </Campo>
        ) : null}
        <Campo etiqueta={textos.etiquetas.sector} opcional error={e.sector}>
          <Entrada name="sector" maxLength={60} list="sectores-legajo" defaultValue={v.sector ?? ''} />
        </Campo>
        <datalist id="sectores-legajo">
          {sectores.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        {modo !== 'invitar' && (v.especialidades?.length ?? 0) > 0 ? (
          <Campo etiqueta={textos.etiquetas.especialidades} opcional ayuda={textos.ayudas.especialidadesLegajo}>
            <Entrada value={v.especialidades!.map((x) => x.nombre).join(', ')} readOnly disabled />
          </Campo>
        ) : null}
        <Campo etiqueta={textos.etiquetas.fechaIngreso} opcional error={e.fechaIngreso}>
          <Entrada name="fechaIngreso" type="date" defaultValue={v.fechaIngreso ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.vehiculoACargo} opcional ayuda={textos.ayudas.vehiculo} error={e.vehiculo}>
          <Entrada name="vehiculo" maxLength={80} defaultValue={v.vehiculo ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.registroVence} opcional error={e.registroVence}>
          <Entrada name="registroVence" type="date" defaultValue={v.registroVence ?? ''} />
        </Campo>
      </Seccion>

      <Seccion titulo={textos.titulos.ropaDeTrabajo}>
        <Campo etiqueta={textos.etiquetas.talleRemera} opcional error={e.talleRemera}>
          <Talle name="talleRemera" valor={v.talleRemera ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.tallePantalon} opcional error={e.tallePantalon}>
          <Entrada name="tallePantalon" maxLength={10} defaultValue={v.tallePantalon ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.talleCalzado} opcional error={e.talleCalzado}>
          <Entrada name="talleCalzado" inputMode="numeric" maxLength={10} defaultValue={v.talleCalzado ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.talleCampera} opcional error={e.talleCampera}>
          <Talle name="talleCampera" valor={v.talleCampera ?? ''} />
        </Campo>
      </Seccion>

      <Seccion titulo={textos.titulos.acceso}>
        <Campo etiqueta={textos.etiquetas.nombreUsuario} ayuda={textos.ayudas.nombreUsuario} error={e.nombreUsuario}>
          <Entrada
            name="nombreUsuario"
            autoComplete="off"
            autoCapitalize="none"
            maxLength={30}
            value={usuarioMostrado}
            onChange={(ev) => {
              setUsuarioTocado(true);
              setUsuario(ev.target.value.toLowerCase().replace(/\s/g, ''));
            }}
          />
        </Campo>
        <Campo etiqueta={textos.etiquetas.contrasena} opcional ayuda={modo === 'propio' ? textos.ayudas.miContrasena : textos.ayudas.contrasenaLegajo}>
          <Entrada value="••••••••" readOnly disabled aria-readonly="true" />
        </Campo>
      </Seccion>
    </div>
  );
}
