import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Pantalla } from '@/components/pantalla';
import { Seccion } from '@/components/seccion';
import { cambiarMiMail, guardarMiLegajo, miLegajo, type LegajoApp } from '@/lib/legajo';
import { useSesion } from '@/lib/sesion';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { erroresLegajo } from '@/utils/legajo';

/**
 * Mi legajo (ADR 139): cada persona cambia sus datos, también el mail, desde la app.
 * El rol, los locales y las especialidades los cambia quien la gestiona.
 */
export default function MiLegajo() {
  const { sesion, empresa } = useSesion();
  const [l, setL] = useState<LegajoApp | null>(null);
  const [mailAnterior, setMailAnterior] = useState('');
  const [errores, setErrores] = useState<Partial<Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    try {
      const r = await miLegajo(empresa.id, sesion.user.id);
      setL(r);
      setMailAnterior(r.email);
      setError(null);
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.sinConexion : mensajeError(e));
    }
  }, [empresa, sesion]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const cambiar = (campo: keyof LegajoApp) => (valor: string) => {
    setOk(false);
    setL((x) => (x ? { ...x, [campo]: valor } : x));
  };

  async function guardar() {
    if (!l || !empresa || !sesion) return;
    const e = erroresLegajo(l);
    setErrores(e);
    setOk(false);
    if (Object.keys(e).length > 0) return setError(textos.mensajes.revisaCampos);
    setGuardando(true);
    setError(null);
    const limpio: LegajoApp = { ...l, email: l.email.trim().toLowerCase(), nombreUsuario: l.nombreUsuario.trim().toLowerCase() };
    try {
      // Primero el mail: si otra cuenta lo usa, no se guarda nada y se corrige acá mismo.
      if (limpio.email !== mailAnterior) {
        try {
          await cambiarMiMail(empresa.id, sesion.user.id, limpio.email);
        } catch (m) {
          setErrores({ email: mensajeError(m) });
          throw m;
        }
      }
      await guardarMiLegajo(empresa.id, sesion.user.id, limpio);
      setOk(true);
      await cargar();
    } catch (x) {
      setError(esSinConexion(x) ? textos.mensajes.sinConexion : mensajeError(x));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Pantalla>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {ok ? <Aviso tono="exito">{textos.mensajes.legajoGuardado}</Aviso> : null}
      {l ? (
        <>
          <Seccion titulo={textos.titulos.datosPersonales}>
            <Campo etiqueta={textos.etiquetas.nombre} value={l.nombre} onChangeText={cambiar('nombre')} maxLength={80} error={errores.nombre} />
            <Campo etiqueta={textos.etiquetas.apellido} opcional value={l.apellido} onChangeText={cambiar('apellido')} maxLength={80} />
          </Seccion>
          <Seccion titulo={textos.titulos.contacto}>
            <Campo
              etiqueta={textos.etiquetas.telefonoWhatsapp}
              opcional
              value={l.telefono}
              onChangeText={cambiar('telefono')}
              keyboardType="phone-pad"
              maxLength={30}
              error={errores.telefono}
            />
            <Campo
              etiqueta={textos.etiquetas.emailOpcional}
              opcional
              ayuda={textos.ayudas.mailPropio}
              value={l.email}
              onChangeText={cambiar('email')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={254}
              error={errores.email}
            />
          </Seccion>
          <Seccion titulo={textos.titulos.trabajo}>
            <Campo etiqueta={textos.etiquetas.vehiculoACargo} opcional value={l.vehiculo} onChangeText={cambiar('vehiculo')} maxLength={80} />
          </Seccion>
          <Seccion titulo={textos.titulos.ropaDeTrabajo}>
            <Campo etiqueta={textos.etiquetas.talleRemera} opcional value={l.talleRemera} onChangeText={cambiar('talleRemera')} maxLength={10} />
            <Campo etiqueta={textos.etiquetas.tallePantalon} opcional value={l.tallePantalon} onChangeText={cambiar('tallePantalon')} maxLength={10} />
            <Campo etiqueta={textos.etiquetas.talleCalzado} opcional value={l.talleCalzado} onChangeText={cambiar('talleCalzado')} maxLength={10} />
            <Campo etiqueta={textos.etiquetas.talleCampera} opcional value={l.talleCampera} onChangeText={cambiar('talleCampera')} maxLength={10} />
          </Seccion>
          <Seccion titulo={textos.titulos.acceso}>
            <Campo
              etiqueta={textos.etiquetas.nombreUsuario}
              ayuda={textos.ayudas.nombreUsuario}
              value={l.nombreUsuario}
              onChangeText={cambiar('nombreUsuario')}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={30}
              error={errores.nombreUsuario}
            />
          </Seccion>
          <Boton onPress={guardar} cargando={guardando}>
            {textos.botones.guardarLegajo}
          </Boton>
        </>
      ) : error ? (
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      ) : null}
    </Pantalla>
  );
}
