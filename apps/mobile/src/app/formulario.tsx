import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { esNoConforme, evaluarCondiciones, todosLosCampos, validarRespuesta, type Valores } from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { VistaFormulario } from '@/components/formulario';
import { Pantalla } from '@/components/pantalla';
import { encolar, enviarCola, leerCola, olvidarRechazadas } from '@/lib/cola';
import { datosRelevamiento, formulariosOrdenGuardados, guardarRespuesta, type FormularioDeOrden } from '@/lib/datos';
import type { DatosRelevamiento } from '@/components/formulario/relevamiento';
import { useSesion } from '@/lib/sesion';
import { colores, letra } from '@/theme';
import { esAdjuntoLocal, pendientes, respuestaConCola } from '@/utils/cola';
import { esSinConexion, mensajeError } from '@/utils/errores';

const tieneLocales = (v: Valores) => Object.values(v).some((x) => esAdjuntoLocal(x) || (Array.isArray(x) && x.some(esAdjuntoLocal)));

/** Completar un formulario de la OT: guardar borrador (seguir después) o enviar (ya no se cambia). */
export default function CompletarFormulario() {
  const { ot, vinculo } = useLocalSearchParams<{ ot: string; vinculo: string }>();
  const { empresa, sesion } = useSesion();
  const usuarioId = sesion?.user.id ?? '';
  const [formulario, setFormulario] = useState<FormularioDeOrden | null | undefined>(undefined);
  const [valores, setValores] = useState<Valores>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<'borrador' | 'enviar' | null>(null);
  const [relevamiento, setRelevamiento] = useState<DatosRelevamiento | undefined>(undefined);

  const cargar = useCallback(async () => {
    try {
      const encontrado = (await formulariosOrdenGuardados(ot)).datos.find((x) => x.id === vinculo) ?? null;
      // Con lo guardado sin señal que todavía no se mandó (ADR 062).
      const f = encontrado ? { ...encontrado, respuesta: respuestaConCola(encontrado.id, encontrado.respuesta, leerCola(usuarioId)) } : null;
      setFormulario(f);
      setValores(f?.respuesta?.valores ?? {});
      // Recorrida (ADR 114): equipos del local y especialidades. Sin señal, las listas quedan vacías.
      if (f && todosLosCampos(f.definicion).some((c) => c.tipo === 'tareas' || c.tipo === 'equipos_local')) {
        datosRelevamiento(ot).then(setRelevamiento, () => setRelevamiento(undefined));
      }
    } catch (e) {
      setError(mensajeError(e));
      setFormulario((x) => x ?? null);
    }
  }, [ot, vinculo, usuarioId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  if (formulario === undefined) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={colores.marca} />
      </View>
    );
  }
  if (!formulario || !empresa) {
    return (
      <Pantalla>
        <Aviso tono="peligro">{error ?? textos.mensajes.sinConexion}</Aviso>
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      </Pantalla>
    );
  }

  const enviada = formulario.respuesta?.estado === 'enviada';
  const visibles = evaluarCondiciones(formulario.definicion, valores);
  const noConforme = todosLosCampos(formulario.definicion).some((c) => visibles.get(c.id)?.visible && esNoConforme(c, valores[c.id]));

  async function guardar(enviar: boolean) {
    if (!formulario) return;
    setError(null);
    setOk(null);
    const r = validarRespuesta(formulario.definicion, valores, enviar ? 'enviar' : 'borrador');
    setErrores(r.errores);
    if (!r.ok) {
      setError(textos.mensajes.corregirRespuesta);
      return;
    }
    setEnviando(enviar ? 'enviar' : 'borrador');
    try {
      // Sin señal, con fotos sin subir o con cosas pendientes antes: se guarda en el celular y se manda después.
      const guardarEnCola = () => {
        encolar(usuarioId, {
          tipo: 'respuesta',
          otId: ot,
          otFormularioId: formulario.id,
          nombre: formulario.nombre,
          valores: r.valores,
          noConforme: r.noConforme,
          camposNoConformes: r.camposNoConformes,
          enviar,
        });
        if (empresa) void enviarCola(empresa.id, usuarioId);
      };
      let enCola = pendientes(leerCola(usuarioId)).length > 0 || tieneLocales(r.valores);
      if (enCola) guardarEnCola();
      else {
        try {
          await guardarRespuesta(formulario.id, r, enviar, formulario.respuesta?.version ?? null);
          olvidarRechazadas(usuarioId, formulario.id);
        } catch (e) {
          if (!esSinConexion(e)) throw e;
          guardarEnCola();
          enCola = true;
        }
      }
      if (enCola && !enviar) {
        setOk(textos.mensajes.guardadoSinSenal);
        await cargar();
        return;
      }
      if (enviar) {
        router.back();
        return;
      }
      setOk(textos.mensajes.borradorRespuestaGuardado);
      await cargar();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setEnviando(null);
    }
  }

  return (
    <Pantalla>
      <Stack.Screen options={{ title: formulario.nombre }} />
      {enviada ? <Aviso tono="exito">{textos.mensajes.formularioEnviado}</Aviso> : null}
      {ok ? <Aviso tono="exito">{ok}</Aviso> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {enviada ? null : (
        <>
          <Text style={estilos.nota}>{textos.ayudas.completarFormulario}</Text>
          <VistaFormulario
            definicion={formulario.definicion}
            valores={valores}
            errores={errores}
            contexto={{ empresaId: empresa.id, otId: ot, ...(relevamiento ? { relevamiento } : {}) }}
            alError={setError}
            alCambiar={(id, v) => {
              setValores((x) => ({ ...x, [id]: v }));
              setErrores((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== id)));
            }}
          />
          {noConforme ? <Aviso tono="alerta">{textos.mensajes.noConforme}</Aviso> : null}
          <Boton onPress={() => guardar(true)} cargando={enviando === 'enviar'} deshabilitado={enviando !== null}>
            {textos.botones.enviarFormulario}
          </Boton>
          <Boton variante="secundario" onPress={() => guardar(false)} cargando={enviando === 'borrador'} deshabilitado={enviando !== null}>
            {textos.botones.guardarBorrador}
          </Boton>
        </>
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.fondo },
  nota: { fontSize: letra.base, color: colores.texto2 },
});
