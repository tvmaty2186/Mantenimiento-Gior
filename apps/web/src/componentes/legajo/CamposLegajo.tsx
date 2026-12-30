'use client';

import { useState, type ReactNode } from 'react';
import { UserRound } from 'lucide-react';
import { Campo, Entrada, Selector, textos } from '@gior/ui';
import type { Legajo } from '@/lib/datos/tipos';
import { fotoCarnet } from '@/lib/fotos';
import { generarNombreUsuario } from '@/lib/legajo';

const TALLES_LETRA = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
/** Pantalón: número (36 a 60) o letra, en una lista como los demás talles (ADR 184). */
const TALLES_PANTALON = [...Array.from({ length: 13 }, (_, i) => String(36 + i * 2)), ...TALLES_LETRA];

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 border-t border-borde pt-4 first:border-t-0 first:pt-0">
      <legend className="float-left mb-1 w-full text-lg font-semibold">{titulo}</legend>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{children}</div>
    </fieldset>
  );
}

/** Talle con lista (XS a XXXL, o la que se pase) que conserva un valor viejo que no esté en la lista. */
function Talle({ name, valor, lista = TALLES_LETRA, ...resto }: { name: string; valor: string; lista?: string[] } & Record<string, unknown>) {
  const opciones = valor && !lista.includes(valor) ? [valor, ...lista] : lista;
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
  ponerContrasena = false,
}: {
  /** `local`: el legajo del encargado en su portal (ADR 181), sin trabajo, ropa ni contraseña. */
  modo: 'invitar' | 'editar' | 'propio' | 'local';
  valores?: Partial<Legajo>;
  errores?: Record<string, string>;
  sectores?: string[];
  extraTrabajo?: ReactNode;
  emailObligatorio?: boolean;
  /** Alta con contraseña (ADR 112): quien da de alta escribe la contraseña y el teléfono no hace falta. */
  ponerContrasena?: boolean;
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
  const local = modo === 'local';

  // La contraseña gris con puntos (sin ojo y que mandaba a un botón de otra pantalla) se sacó: la persona la elige
  // con el enlace, o se la ponés con "Poner contraseña" en su ficha (ADR 184).
  const acceso = (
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
        {ponerContrasena ? (
          <>
            <Campo etiqueta={textos.etiquetas.contrasena} ayuda={textos.ayudas.contrasenaAlta} error={e.contrasena}>
              <Entrada name="contrasena" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
            </Campo>
            <Campo etiqueta={textos.etiquetas.repetirContrasena} error={e.repetir}>
              <Entrada name="repetir" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
            </Campo>
          </>
        ) : null}
    </Seccion>
  );

  // Al invitar (ADR 184): primero lo que hace falta para mandar el acceso; foto, sector, vehículo y talles plegados.
  if (modo === 'invitar') {
    return (
      <div className="flex flex-col gap-6">
        <Seccion titulo={textos.titulos.datosPersonales}>
        <Campo etiqueta={textos.etiquetas.nombre} error={e.nombre}>
          <Entrada name="nombre" autoComplete="off" maxLength={80} value={nombre} onChange={(ev) => setNombre(ev.target.value)} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.apellido} opcional error={e.apellido}>
          <Entrada name="apellido" autoComplete="off" maxLength={80} value={apellido} onChange={(ev) => setApellido(ev.target.value)} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.telefonoWhatsapp} opcional={emailObligatorio || ponerContrasena} error={e.telefono}>
          <Entrada name="telefono" type="tel" inputMode="tel" maxLength={30} defaultValue={v.telefono ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.emailOpcional} opcional={!emailObligatorio} error={e.email}>
          <Entrada name="email" type="email" inputMode="email" autoComplete="off" />
        </Campo>
        </Seccion>
        <Seccion titulo={textos.titulos.trabajo}>
        {extraTrabajo}
        </Seccion>
        {acceso}
        <details className="rounded-md border border-borde">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 font-semibold">{textos.titulos.masDatosOpcional}</summary>
          <div className="flex flex-col gap-6 border-t border-borde p-4">
            <Seccion titulo={textos.titulos.fotoSectorVehiculo}>
        <div className="flex flex-wrap items-center gap-4 md:col-span-2 xl:col-span-3">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element -- foto del legajo (URL firmada o vista previa local)
            <img src={foto} alt={textos.etiquetas.fotoLegajo} className="size-24 shrink-0 rounded-full border border-borde object-cover" />
          ) : (
            <span aria-hidden="true" className="inline-flex size-24 shrink-0 items-center justify-center rounded-full border border-borde bg-superficie">
              <UserRound className="size-10 text-texto-2" />
            </span>
          )}
          <Campo etiqueta={textos.etiquetas.fotoLegajo} opcional error={errorFoto ?? e.foto} className="min-w-0 flex-1 basis-56">
            <Entrada
              type="file"
              name="foto"
              accept="image/*"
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
        <Campo etiqueta={textos.etiquetas.sector} opcional error={e.sector}>
          <Entrada name="sector" maxLength={60} list="sectores-legajo" defaultValue={v.sector ?? ''} />
        </Campo>
        <datalist id="sectores-legajo">
          {sectores.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <Campo etiqueta={textos.etiquetas.vehiculoACargo} opcional ayuda={textos.ayudas.vehiculo} error={e.vehiculo}>
          <Entrada name="vehiculo" maxLength={80} defaultValue={v.vehiculo ?? ''} />
        </Campo>
            </Seccion>
            <Seccion titulo={textos.titulos.ropaDeTrabajo}>
        <Campo etiqueta={textos.etiquetas.talleRemera} opcional error={e.talleRemera}>
          <Talle name="talleRemera" valor={v.talleRemera ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.tallePantalon} opcional error={e.tallePantalon}>
          <Talle name="tallePantalon" valor={v.tallePantalon ?? ''} lista={TALLES_PANTALON} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.talleCalzado} opcional error={e.talleCalzado}>
          <Entrada name="talleCalzado" inputMode="numeric" maxLength={10} defaultValue={v.talleCalzado ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.talleCampera} opcional error={e.talleCampera}>
          <Talle name="talleCampera" valor={v.talleCampera ?? ''} />
        </Campo>
            </Seccion>
          </div>
        </details>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Seccion titulo={textos.titulos.datosPersonales}>
        <div className="flex flex-wrap items-center gap-4 md:col-span-2 xl:col-span-3">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element -- foto del legajo (URL firmada o vista previa local)
            <img src={foto} alt={textos.etiquetas.fotoLegajo} className="size-24 shrink-0 rounded-full border border-borde object-cover" />
          ) : (
            <span aria-hidden="true" className="inline-flex size-24 shrink-0 items-center justify-center rounded-full border border-borde bg-superficie">
              <UserRound className="size-10 text-texto-2" />
            </span>
          )}
          <Campo etiqueta={textos.etiquetas.fotoLegajo} opcional error={errorFoto ?? e.foto} className="min-w-0 flex-1 basis-56">
            <Entrada
              type="file"
              name="foto"
              accept="image/*"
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
      </Seccion>

      <Seccion titulo={textos.titulos.contacto}>
        <Campo etiqueta={textos.etiquetas.telefonoWhatsapp} opcional error={e.telefono}>
          <Entrada name="telefono" type="tel" inputMode="tel" maxLength={30} defaultValue={v.telefono ?? ''} />
        </Campo>
        {/* ADR 139: el mail se cambia o se agrega acá, la persona en el suyo y quien gestiona en el de otros. */}
        <Campo
          etiqueta={textos.etiquetas.emailOpcional}
          ayuda={modo === 'propio' || local ? textos.ayudas.mailPropio : textos.ayudas.mailVacio}
          error={e.email}
        >
          <Entrada name="email" type="email" inputMode="email" autoComplete="off" maxLength={254} defaultValue={v.email ?? ''} />
        </Campo>
      </Seccion>

      {local ? (
        // El encargado no ve datos de técnico (vehículo, talles, sector): se guardan como estaban (ADR 181).
        <>
          {(['sector', 'vehiculo', 'talleRemera', 'tallePantalon', 'talleCalzado', 'talleCampera'] as const).map((c) => (
            <input key={c} type="hidden" name={c} value={v[c] ?? ''} />
          ))}
        </>
      ) : (
      <>
      <Seccion titulo={textos.titulos.trabajo}>
        {extraTrabajo}
        {modo === 'propio' ? (
          <Campo etiqueta={textos.etiquetas.rol} ayuda={textos.ayudas.loCambiaElAdmin}>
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
        {(v.especialidades?.length ?? 0) > 0 ? (
          <Campo etiqueta={textos.etiquetas.especialidades} ayuda={textos.ayudas.especialidadesLegajo}>
            <Entrada value={v.especialidades!.map((x) => x.nombre).join(', ')} readOnly disabled />
          </Campo>
        ) : null}
        <Campo etiqueta={textos.etiquetas.vehiculoACargo} opcional ayuda={textos.ayudas.vehiculo} error={e.vehiculo}>
          <Entrada name="vehiculo" maxLength={80} defaultValue={v.vehiculo ?? ''} />
        </Campo>
      </Seccion>

      <Seccion titulo={textos.titulos.ropaDeTrabajo}>
        <Campo etiqueta={textos.etiquetas.talleRemera} opcional error={e.talleRemera}>
          <Talle name="talleRemera" valor={v.talleRemera ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.tallePantalon} opcional error={e.tallePantalon}>
          <Talle name="tallePantalon" valor={v.tallePantalon ?? ''} lista={TALLES_PANTALON} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.talleCalzado} opcional error={e.talleCalzado}>
          <Entrada name="talleCalzado" inputMode="numeric" maxLength={10} defaultValue={v.talleCalzado ?? ''} />
        </Campo>
        <Campo etiqueta={textos.etiquetas.talleCampera} opcional error={e.talleCampera}>
          <Talle name="talleCampera" valor={v.talleCampera ?? ''} />
        </Campo>
      </Seccion>
      </>
      )}

      {acceso}
    </div>
  );
}
