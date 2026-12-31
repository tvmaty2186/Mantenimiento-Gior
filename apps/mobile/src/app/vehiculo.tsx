import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { cuandoFue, faltaEvento, leerKilometros, miles, type MiVehiculo } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { ChipsControl, DibujoVehiculo, DosBotones, FRANJA, TarjetaVehiculo } from '@/components/vehiculo';
import { useSesion } from '@/lib/sesion';
import { cancelarEntrega, cargarKilometros, eventoHecho, miVehiculo, responderEntrega, responderMulta } from '@/lib/vehiculos';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { mensajeError } from '@/utils/errores';
import { hoyArgentina } from '@/utils/materiales';
import { paraTomar, textoMulta } from '@/utils/vehiculos';

const t = textos.vehiculos;
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Vehículo asignado (ADR 156): el que lleva, lo que hay que hacerle, entregarlo o tomar otro. Arriba va lo que espera
 * respuesta: una multa, uno que le entregan o cómo recibió otro el que él tenía.
 */
export default function VehiculoAsignado() {
  const { sesion, empresa } = useSesion();
  const [d, setD] = useState<MiVehiculo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [tomando, setTomando] = useState(false);
  const [km, setKm] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    try {
      setD((await miVehiculo(empresa.id, sesion.user.id)).datos);
    } catch (e) {
      setError(mensajeError(e));
    }
  }, [empresa, sesion]);
  useFocusEffect(
    useCallback(() => {
      setTomando(false);
      void cargar();
      // Mientras está a la vista, se fija si el otro ya lo recibió.
      const reloj = setInterval(() => void cargar(), 30_000);
      return () => clearInterval(reloj);
    }, [cargar]),
  );

  async function hacer(clave: string, accion: () => Promise<void>) {
    setOcupado(clave);
    try {
      await accion();
      setError(null);
      if (clave === 'km') setKm(null);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      await cargar();
      setOcupado(null);
    }
  }
  const boton = (clave: string, texto: string, accion: () => Promise<void>, variante: 'principal' | 'secundario' = 'secundario') => (
    <Boton key={clave} variante={variante} cargando={ocupado === clave} deshabilitado={ocupado !== null} onPress={() => void hacer(clave, accion)}>
      {texto}
    </Boton>
  );
  const recibir = (id: string) => router.push({ pathname: '/recibir-vehiculo', params: { id } });

  if (!d) return <Pantalla>{error ? <Aviso tono="peligro">{error}</Aviso> : null}</Pantalla>;
  if (!d.puede) return <Pantalla><Text style={estilos.ayuda}>{t.noPodes}</Text></Pantalla>;
  const a = d.actual;
  const lista = paraTomar(d);
  return (
    <Pantalla>
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}

      {d.multas.filter((m) => m.eraYo === null).map((m) => {
        const x = textoMulta(m);
        return (
          <TarjetaVehiculo key={m.id} tono="peligro" llena icono="description" titulo={t.llegoMulta.replace('{vehiculo}', m.vehiculo)} detalle={x.cuando}>
            <Text style={estilos.texto}>{x.detalle}</Text>
            <DosBotones>
              {boton(`si-${m.id}`, t.enteradoBoton, () => responderMulta(m.id, true), 'principal')}
              {boton(`no-${m.id}`, t.noEraYoBoton, () => responderMulta(m.id, false))}
            </DosBotones>
          </TarjetaVehiculo>
        );
      })}

      {d.recibir.map((r) => (
        <TarjetaVehiculo
          key={r.id}
          tono="info"
          icono="login"
          titulo={r.desdePanel ? t.teToca.replace('{vehiculo}', r.vehiculo.nombre) : t.teEntrega.replace('{quien}', r.pidio).replace('{vehiculo}', r.vehiculo.nombre)}
          detalle={t.completaControl}
        >
          <DosBotones>
            <Boton key="recibir" deshabilitado={ocupado !== null} onPress={() => recibir(r.vehiculo.id)}>{t.recibir}</Boton>
            {boton(`no-${r.id}`, t.noLoRecibo, () => cancelarEntrega(r.id))}
          </DosBotones>
        </TarjetaVehiculo>
      ))}

      {d.contestar.map((c) => (
        <TarjetaVehiculo
          key={c.id}
          tono="info"
          icono="login"
          titulo={t.recibio.replace('{quien}', c.quien).replace('{vehiculo}', c.vehiculo)}
          detalle={[c.desde ? mayuscula(cuandoFue(c.desde)) : null, c.kilometros !== null ? t.km.replace('{n}', miles(c.kilometros)) : null].filter(Boolean).join(' · ')}
        >
          <ChipsControl control={c.control} />
          {c.nota ? <Text style={estilos.texto}>{`“${c.nota}”`}</Text> : null}
          <DosBotones>
            {boton(`si-${c.id}`, t.estaBien, () => responderEntrega(c.id, true), 'principal')}
            {boton(`no-${c.id}`, t.noFueAsi, () => responderEntrega(c.id, false))}
          </DosBotones>
        </TarjetaVehiculo>
      ))}

      {a ? (
        <>
          <View style={estilos.mio}>
            <DibujoVehiculo color={FRANJA.mio} ancho={200} />
            <Text accessibilityRole="header" style={estilos.nombre}>{a.vehiculo.nombre}</Text>
            <Text style={estilos.ayuda}>{[a.vehiculo.patente, t.loTenes.replace('{cuando}', cuandoFue(a.desde))].filter(Boolean).join(' · ')}</Text>
            {a.vehiculo.kilometros !== null ? <Text style={estilos.km}>{t.km.replace('{n}', miles(a.vehiculo.kilometros))}</Text> : null}
          </View>
          {a.entregando ? (
            <TarjetaVehiculo tono="alerta" icono="hourglass-top" titulo={t.esperandoA.replace('{quien}', a.entregando.a)} detalle={t.esperandoAyuda}>
              {boton('cancelar', t.cancelarEntrega, () => cancelarEntrega(a.entregando!.id))}
            </TarjetaVehiculo>
          ) : null}
          {d.eventos.length > 0 ? <Text accessibilityRole="header" style={estilos.grupo}>{t.cosasPendientes.replace('{n}', String(d.eventos.length))}</Text> : null}
          {d.eventos.map((e) => {
            const f = faltaEvento(e, a.vehiculo.kilometros, hoyArgentina());
            return (
              <TarjetaVehiculo
                key={e.id}
                tono={f.pasado ? 'peligro' : 'alerta'}
                icono="build"
                titulo={e.titulo}
                detalle={[f.texto, e.pidio ? t.loPidio.replace('{quien}', e.pidio) : null, e.detalle].filter(Boolean).join(' · ')}
              >
                {boton(e.id, t.yaLoHice, () => eventoHecho(e.id))}
              </TarjetaVehiculo>
            );
          })}
          {!a.entregando ? <Boton deshabilitado={ocupado !== null} onPress={() => router.push('/entregar-vehiculo')}>{t.entregar}</Boton> : null}
          {km === null ? (
            <Boton variante="secundario" onPress={() => setKm('')}>{t.cargarKm}</Boton>
          ) : (
            <View style={{ gap: espacio.m }}>
              <Campo
                etiqueta={t.kilometros}
                keyboardType="number-pad"
                maxLength={9}
                value={km}
                onChangeText={setKm}
                {...(a.vehiculo.kilometros !== null ? { ayuda: t.laUltimaVez.replace('{n}', miles(a.vehiculo.kilometros)) } : {})}
              />
              {boton('km', t.guardarKm, async () => {
                const n = leerKilometros(km);
                if (n === null) throw new Error(t.faltanKm);
                await cargarKilometros(empresa!.id, a.vehiculo.id, n);
              }, 'principal')}
            </View>
          )}
          {!tomando && lista.length > 0 ? <Boton variante="secundario" onPress={() => setTomando(true)}>{t.tomarOtro}</Boton> : null}
          <Boton variante="secundario" onPress={() => router.push('/documentos-vehiculo')}>{t.verDocumentacion}</Boton>
        </>
      ) : (
        <View style={estilos.mio}>
          <Text accessibilityRole="header" style={estilos.nombre}>{t.sinVehiculo}</Text>
          <Text style={estilos.ayuda}>{lista.length > 0 ? t.tocaElQueUsas : textos.mensajes.sinVehiculos}</Text>
        </View>
      )}

      {!a || tomando
        ? lista.map((v) => (
            <Pressable
              key={v.id}
              accessibilityRole="button"
              accessibilityLabel={`${v.nombre}. ${v.loTiene ? textos.etiquetas.loTiene.replace('{quien}', v.loTiene) : t.libre}`}
              onPress={() => recibir(v.id)}
              style={({ pressed }) => [estilos.opcion, pressed && { backgroundColor: colores.marcaSuave }]}
            >
              <DibujoVehiculo color={v.loTieneId ? FRANJA.deOtro : FRANJA.libre} ancho={92} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={estilos.nombreOpcion}>{v.nombre}</Text>
                <Text style={estilos.ayuda}>{v.patente ?? v.modelo ?? ''}</Text>
                <Insignia tono={v.loTieneId ? 'neutro' : 'exito'} texto={v.loTiene ? textos.etiquetas.loTiene.replace('{quien}', v.loTiene) : t.libre} />
              </View>
            </Pressable>
          ))
        : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  mio: { alignItems: 'center', gap: espacio.s, backgroundColor: colores.superficie, borderRadius: 16, padding: espacio.l },
  nombre: { fontSize: letra.titulo, fontWeight: '800', color: colores.texto, textAlign: 'center' },
  km: { fontSize: letra.grande, fontWeight: '700', color: colores.texto },
  ayuda: { fontSize: letra.base, color: colores.texto2, lineHeight: 22 },
  texto: { fontSize: letra.base, color: colores.texto, lineHeight: 22 },
  grupo: { fontSize: letra.base, fontWeight: '700', color: colores.texto2 },
  opcion: {
    flexDirection: 'row', alignItems: 'center', gap: espacio.m + 4, minHeight: ALTO_TACTIL + 24, padding: espacio.m + 4, borderWidth: 1, borderColor: colores.borde,
    borderRadius: 12, backgroundColor: colores.fondo,
  },
  nombreOpcion: { fontSize: letra.base + 1, fontWeight: '700', color: colores.texto },
});
