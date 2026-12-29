import {
  esNoConforme, evaluarCondiciones, fechaHoraLatina, fechaProgramadaLatina, todosLosCampos, validarRespuesta,
  type ResultadoRespuesta, type Valores,
} from '@gior/shared';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View, type ScrollView } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { PedidoLocal } from '@/components/pedido-local';
import { ArchivosOt, ComentariosOt, DatosOt, HistorialOt, TecnicosOt } from '@/components/ficha-ot';
import { Bloque, Comentarios, FirmaLocal, FirmaTecnico, MaterialesUsados, PedidoMateriales } from '@/components/cierre-ot';
import { VistaFormulario } from '@/components/formulario';
import type { DatosRelevamiento } from '@/components/formulario/relevamiento';
import { MensajesLocal } from '@/components/mensajes-local';
import { fichaOtGuardada, type FichaOt } from '@/lib/ficha';
import { pedidoDeOt, type PedidoDeOt } from '@/lib/pedido';
import { miPerfil } from '@/lib/perfil';
import { posicionActual } from '@/lib/ubicacion';
import { guardar, leer } from '@/lib/almacen';
import { EstadoCola } from '@/components/estado-cola';
import { encolar, enviarCola, leerCola, useCola } from '@/lib/cola';
import {
  cambiarEstado,
  datosRelevamiento,
  detalleOrdenGuardado,
  formulariosOrdenGuardados,
  materialesEntregadosGuardados,
  type DetalleOrden,
  type FormularioDeOrden,
} from '@/lib/datos';
import { useSesion } from '@/lib/sesion';
import { estadoConCola, pendientesDeOrden, respuestaConCola } from '@/utils/cola';
import { borradorVacio, datosCierre, faltantesCierre, type BorradorCierre, type MaterialEntregado } from '@/utils/cierre';
import { colores, espacio, letra, type Tono } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { urlComoLlegar } from '@/utils/materiales';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN, accionesDisponibles, codigoOrden, textoAccion, type AccionOrden } from '@/utils/ordenes';

const ESTADO_RESPUESTA: Record<'sin' | 'borrador' | 'enviada', { tono: Tono; texto: string }> = {
  sin: { tono: 'neutro', texto: textos.estados.sinEmpezar },
  borrador: { tono: 'alerta', texto: textos.estados.borrador },
  enviada: { tono: 'exito', texto: textos.estados.enviado },
};

const MENSAJE_OK: Record<AccionOrden, string> = {
  en_curso: textos.mensajes.otIniciada,
  pausada: textos.mensajes.otPausada,
  finalizada: textos.mensajes.otFinalizada,
};

/** Lo que el técnico va completando, guardado en el celular hasta finalizar (ADR 149). */
interface Guardado {
  valores: Record<string, Valores>;
  cierre: BorradorCierre;
}
const claveBorrador = (otId: string) => `borrador.ot.${otId}`;

/**
 * La OT en una sola pantalla (ADR 149): se lee todo; con Iniciar se completan los formularios (cada uno en su
 * tarjeta), los comentarios, los materiales usados, el pedido de materiales, la firma del local y la del técnico,
 * y Finalizar manda todo junto. Si falta algo, lo dice y lleva a esa parte.
 */
export default function DetalleOt() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [orden, setOrden] = useState<DetalleOrden | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<AccionOrden | null>(null);
  const [pausando, setPausando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [formularios, setFormularios] = useState<FormularioDeOrden[]>([]);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [pedido, setPedido] = useState<PedidoDeOt | null>(null);
  const [ficha, setFicha] = useState<FichaOt | null>(null);
  const [valores, setValores] = useState<Record<string, Valores>>({});
  const [errores, setErrores] = useState<Record<string, Record<string, string>>>({});
  const [cierre, setCierre] = useState<BorradorCierre>(borradorVacio);
  const [entregados, setEntregados] = useState<MaterialEntregado[]>([]);
  const [relevamiento, setRelevamiento] = useState<DatosRelevamiento | undefined>(undefined);
  const [faltan, setFaltan] = useState<{ clave: string; texto: string }[] | null>(null);
  const [miNombre, setMiNombre] = useState('');
  const { sesion, empresa } = useSesion();
  const usuarioId = sesion?.user.id ?? '';
  const { cola, pendientes } = useCola(usuarioId || null);
  const refScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const posiciones = useRef<Record<string, number>>({});
  const borradorLeido = useRef(false);

  const cargar = useCallback(async () => {
    try {
      const [o, f] = await Promise.all([detalleOrdenGuardado(id), formulariosOrdenGuardados(id)]);
      setOrden(o.datos);
      setFormularios(f.datos);
      setGuardadoEn(o.guardadoEn ?? f.guardadoEn);
      // Lo que ya venía completando en este celular; si no hay, lo guardado en la base.
      if (!borradorLeido.current) {
        borradorLeido.current = true;
        const g = leer<Guardado | null>(claveBorrador(id))?.datos ?? null;
        setValores(Object.fromEntries(f.datos.map((x) => [x.id, g?.valores[x.id] ?? x.respuesta?.valores ?? {}])));
        if (g?.cierre) setCierre({ ...borradorVacio(), ...g.cierre });
      }
      if (f.datos.some((x) => todosLosCampos(x.definicion).some((c) => c.tipo === 'tareas' || c.tipo === 'equipos_local'))) {
        datosRelevamiento(id).then(setRelevamiento, () => undefined);
      }
      // Lo que mandó el local (ADR 137): sin conexión no se muestra, y la OT sigue andando igual.
      pedidoDeOt(id).then(setPedido, () => undefined);
      // Lo mismo que muestra el panel (ADR 138); sin señal, lo último guardado.
      fichaOtGuardada(id).then((r) => setFicha(r.datos), () => undefined);
      materialesEntregadosGuardados(id).then((r) => setEntregados(r.datos), () => undefined);
    } catch (e) {
      setError(mensajeError(e));
      setOrden((o) => o ?? null);
    }
  }, [id]);

  useEffect(() => {
    if (empresa) miPerfil(empresa.id).then((r) => setMiNombre(`${r.datos.nombre} ${r.datos.apellido}`.trim()), () => undefined);
  }, [empresa]);

  // Cada cambio queda en el celular: si se cierra la app o se va sin señal, no se pierde nada.
  useEffect(() => {
    if (borradorLeido.current) guardar<Guardado>(claveBorrador(id), { valores, cierre });
  }, [id, valores, cierre]);

  // Cuando termina de mandarse lo hecho sin señal, se vuelve a pedir (versión y estado nuevos).
  const hayPendientes = pendientes.length > 0;
  const habia = useRef(hayPendientes);
  useEffect(() => {
    if (habia.current && !hayPendientes) void cargar();
    habia.current = hayPendientes;
  }, [hayPendientes, cargar]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  /** Los formularios a medio completar se guardan como borrador (al pausar). */
  function guardarBorradores() {
    for (const f of formularios) {
      const v = valores[f.id] ?? {};
      if (respuestaConCola(f.id, f.respuesta, cola)?.estado === 'enviada' || Object.keys(v).length === 0) continue;
      const r = validarRespuesta(f.definicion, v, 'borrador');
      if (!r.ok) continue;
      encolar(usuarioId, {
        tipo: 'respuesta', otId: id, otFormularioId: f.id, nombre: f.nombre,
        valores: r.valores, noConforme: r.noConforme, camposNoConformes: r.camposNoConformes, enviar: false,
      });
    }
  }

  async function hacer(accion: AccionOrden) {
    if (!orden) return;
    if (accion === 'pausada' && motivo.trim().length < 3) {
      setError(textos.ayudas.motivoPausa);
      return;
    }
    setEnviando(accion);
    setError(null);
    setOk(null);
    try {
      // Sello de ubicación (ADR 060): sin la posición del momento no se cambia el estado.
      const posicion = await posicionActual();
      const m = accion === 'pausada' ? motivo.trim() : undefined;
      if (accion === 'pausada') guardarBorradores();
      // Sin señal (ADR 062): se guarda en el celular y se manda después, en orden, con la hora y el lugar de ahora.
      const guardarEnCola = () => {
        encolar(usuarioId, {
          tipo: 'estado',
          otId: orden.id,
          codigo: codigoOrden(orden.numero),
          estado: accion,
          estadoAnterior: estadoConCola(orden.id, orden.estado, cola),
          motivo: m,
          posicion,
        });
        if (empresa) void enviarCola(empresa.id, usuarioId);
      };
      let enCola = leerCola(usuarioId).some((i) => !i.rechazo);
      if (enCola) guardarEnCola();
      else {
        try {
          await cambiarEstado(orden.id, accion, orden.version, posicion, m);
        } catch (e) {
          if (!esSinConexion(e)) throw e;
          guardarEnCola();
          enCola = true;
        }
      }
      setOk(enCola ? textos.mensajes.guardadoSinSenal : MENSAJE_OK[accion]);
      setPausando(false);
      setMotivo('');
      if (!enCola) await cargar();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setEnviando(null);
    }
  }

  /** Revisa todo, y si está completo manda los formularios y el cierre en orden (con señal o por la cola). */
  async function finalizar() {
    if (!orden || !empresa) return;
    setError(null);
    setOk(null);
    const falta: { clave: string; texto: string }[] = [];
    const nuevosErrores: Record<string, Record<string, string>> = {};
    const listos: { f: FormularioDeOrden; r: ResultadoRespuesta }[] = [];
    for (const f of formularios) {
      if (respuestaConCola(f.id, f.respuesta, cola)?.estado === 'enviada') continue;
      const r = validarRespuesta(f.definicion, valores[f.id] ?? {}, 'enviar');
      if (r.ok) listos.push({ f, r });
      else {
        nuevosErrores[f.id] = r.errores;
        falta.push({ clave: `f:${f.id}`, texto: textos.mensajes.faltaFormulario.replace('{nombre}', f.nombre) });
      }
    }
    for (const x of faltantesCierre(cierre, entregados)) falta.push({ clave: x.parte, texto: x.texto });
    setErrores(nuevosErrores);
    if (falta.length) {
      setFaltan(falta);
      return;
    }
    setFaltan(null);
    setEnviando('finalizada');
    try {
      const posicion = await posicionActual();
      for (const { f, r } of listos) {
        encolar(usuarioId, {
          tipo: 'respuesta', otId: orden.id, otFormularioId: f.id, nombre: f.nombre,
          valores: r.valores, noConforme: r.noConforme, camposNoConformes: r.camposNoConformes, enviar: true,
        });
      }
      encolar(usuarioId, {
        tipo: 'estado',
        otId: orden.id,
        codigo: codigoOrden(orden.numero),
        estado: 'finalizada',
        estadoAnterior: estadoConCola(orden.id, orden.estado, cola),
        posicion,
        cierre: datosCierre(cierre, entregados),
      });
      const mio = leerCola(usuarioId).at(-1)?.id;
      await enviarCola(empresa.id, usuarioId);
      const quedo = leerCola(usuarioId).find((i) => i.id === mio);
      if (quedo?.rechazo) setError(quedo.rechazo);
      else if (quedo) setOk(textos.mensajes.guardadoSinSenal);
      else {
        guardar<Guardado | null>(claveBorrador(orden.id), null);
        setOk(textos.mensajes.otFinalizada);
      }
      await cargar();
      refScroll.current?.scrollTo({ y: 0 });
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setEnviando(null);
    }
  }

  const irA = (clave: string) => refScroll.current?.scrollTo({ y: Math.max(0, (posiciones.current[clave] ?? 0) - 8) });
  const marcar = (clave: string) => (e: { nativeEvent: { layout: { y: number } } }) => {
    posiciones.current[clave] = e.nativeEvent.layout.y;
  };
  const cambiarCierre = (c: Partial<BorradorCierre>) => setCierre((b) => ({ ...b, ...c }));

  if (orden === undefined) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator size="large" color={colores.marca} />
      </View>
    );
  }
  if (orden === null) {
    return (
      <Pantalla>
        <Aviso tono="peligro">{error ?? textos.mensajes.sinConexion}</Aviso>
        <Boton variante="secundario" onPress={cargar}>
          {textos.botones.reintentar}
        </Boton>
      </Pantalla>
    );
  }

  // Lo hecho sin señal se ve ya (ADR 062).
  const estadoVisto = estadoConCola(orden.id, orden.estado, cola);
  const sinEnviar = pendientesDeOrden(orden.id, cola) > 0;
  const formulariosVistos = formularios.map((f) => ({ ...f, respuesta: respuestaConCola(f.id, f.respuesta, cola) }));
  const estado = ESTADO_ORDEN[estadoVisto];
  const prioridad = PRIORIDAD_ORDEN[orden.prioridad];
  const acciones = accionesDisponibles(estadoVisto);
  const enCurso = estadoVisto === 'en_curso';
  const abierta = estadoVisto !== 'validada' && estadoVisto !== 'cancelada';
  const empezar = acciones.find((a) => a === 'en_curso');
  const errorDe = (clave: string) => faltan?.find((f) => f.clave === clave)?.texto;
  const avisar = (o: string | null, e: string | null) => {
    setOk(o);
    setError(e);
  };
  const pedir = () => router.push({ pathname: '/pedir', params: { ot: orden.id, otCodigo: codigoOrden(orden.numero) } });
  const parte = (clave: string, hijo: ReactNode) => (
    <View key={clave} onLayout={marcar(clave)}>
      {hijo}
    </View>
  );

  return (
    <Pantalla refScroll={refScroll}>
      <Stack.Screen options={{ title: codigoOrden(orden.numero) }} />
      <Text accessibilityRole="header" style={estilos.titulo}>
        {orden.titulo}
      </Text>
      <View style={estilos.fila}>
        <Insignia tono={estado.tono} texto={estado.texto} />
        <Insignia tono={prioridad.tono} texto={prioridad.texto} />
        {ficha?.atencion === 'inmediata' ? <Insignia tono="peligro" texto={textos.estados.inmediata} /> : null}
        {sinEnviar ? <Insignia tono="alerta" texto={textos.estados.sinEnviar} /> : null}
      </View>
      {usuarioId ? <EstadoCola usuarioId={usuarioId} guardadoEn={guardadoEn} /> : null}
      {ok ? <Aviso tono="exito">{ok}</Aviso> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}

      <Dato etiqueta={textos.etiquetas.local} valor={orden.local} />
      {orden.lugar?.direccion ? <Dato etiqueta={textos.etiquetas.direccion} valor={orden.lugar.direccion} /> : null}
      <View style={estilos.fila}>
        <View style={{ flex: 1 }}>
          <Boton
            variante="secundario"
            onPress={() => {
              const url = orden.lugar ? urlComoLlegar(orden.lugar) : null;
              if (url) void Linking.openURL(url);
              else setError(textos.mensajes.sinUbicacionLocal);
            }}
          >
            {textos.botones.comoLlegar}
          </Boton>
        </View>
        {enCurso ? null : (
          <View style={{ flex: 1 }}>
            <Boton variante="secundario" onPress={pedir}>
              {textos.botones.pedirMateriales}
            </Boton>
          </View>
        )}
      </View>
      {orden.programadaPara ? <Dato etiqueta={textos.etiquetas.programadaPara} valor={fechaProgramadaLatina(orden.programadaPara)} /> : null}
      {orden.venceEn ? <Dato etiqueta={textos.etiquetas.venceEn} valor={fechaHoraLatina(orden.venceEn)} /> : null}
      {orden.descripcion ? <Dato etiqueta={textos.etiquetas.descripcion} valor={orden.descripcion} /> : null}
      {orden.equipos.length ? (
        <Dato etiqueta={textos.etiquetas.equipos} valor={orden.equipos.map((e) => `${e.codigo} · ${e.nombre}`).join('\n')} />
      ) : null}
      {pedido ? <PedidoLocal pedido={pedido} alFallar={setError} /> : null}

      {empezar ? (
        <View style={estilos.dato}>
          <Text style={estilos.ayuda}>{textos.ayudas.antesDeIniciar}</Text>
          <Boton cargando={enviando === 'en_curso'} deshabilitado={enviando !== null} onPress={() => hacer('en_curso')}>
            {textoAccion('en_curso', estadoVisto)}
          </Boton>
        </View>
      ) : null}

      {formulariosVistos.map((f) => {
        const enviada = f.respuesta?.estado === 'enviada';
        const vals = enviada ? (f.respuesta?.valores ?? {}) : (valores[f.id] ?? f.respuesta?.valores ?? {});
        const e = ESTADO_RESPUESTA[enviada ? 'enviada' : Object.keys(valores[f.id] ?? {}).length ? 'borrador' : 'sin'];
        const editable = enCurso && !enviada;
        const visibles = evaluarCondiciones(f.definicion, vals);
        const noConforme = todosLosCampos(f.definicion).some((c) => visibles.get(c.id)?.visible && esNoConforme(c, vals[c.id]));
        return parte(
          `f:${f.id}`,
          <Bloque titulo={f.nombre} derecha={<Insignia tono={e.tono} texto={e.texto} />}>
            <View pointerEvents={editable ? 'auto' : 'none'} style={editable || enviada ? null : estilos.apagado}>
              <VistaFormulario
                definicion={f.definicion}
                valores={vals}
                errores={errores[f.id] ?? {}}
                contexto={{ empresaId: empresa?.id ?? '', otId: orden.id, ...(relevamiento ? { relevamiento } : {}) }}
                alError={setError}
                alCambiar={(campo, v) => {
                  setValores((x) => ({ ...x, [f.id]: { ...(x[f.id] ?? {}), [campo]: v } as Valores }));
                  setErrores((x) => ({ ...x, [f.id]: Object.fromEntries(Object.entries(x[f.id] ?? {}).filter(([k]) => k !== campo)) }));
                }}
              />
            </View>
            {noConforme && editable ? <Aviso tono="alerta">{textos.mensajes.noConforme}</Aviso> : null}
          </Bloque>,
        );
      })}

      {enCurso ? (
        <>
          {parte('comentarios', <Comentarios b={cierre} cambiar={cambiarCierre} />)}
          {parte('materiales', <MaterialesUsados b={cierre} cambiar={cambiarCierre} entregados={entregados} />)}
          {parte('pedido', <PedidoMateriales alPedir={pedir} />)}
          {parte('firmaLocal', <FirmaLocal b={cierre} cambiar={cambiarCierre} error={errorDe('firmaLocal')} />)}
          {parte('firmaTecnico', <FirmaTecnico b={cierre} cambiar={cambiarCierre} nombre={miNombre} error={errorDe('firmaTecnico')} />)}
          <Text style={estilos.ayuda}>{textos.ayudas.seGuardaEnCelular}</Text>
        </>
      ) : null}

      {faltan?.length ? (
        <View style={estilos.faltan} accessibilityRole="alert">
          <Text style={estilos.faltanTitulo}>{textos.mensajes.faltaParaFinalizar}</Text>
          {faltan.map((f) => (
            <Boton key={f.clave} variante="secundario" onPress={() => irA(f.clave)}>
              {f.texto}
            </Boton>
          ))}
        </View>
      ) : null}

      {pausando ? (
        <View style={estilos.dato}>
          <Campo
            etiqueta={textos.etiquetas.motivoPausa}
            ayuda={textos.ayudas.motivoPausa}
            value={motivo}
            onChangeText={setMotivo}
            maxLength={500}
            multiline
            autoFocus
          />
          <Boton onPress={() => hacer('pausada')} cargando={enviando === 'pausada'}>
            {textos.botones.confirmar}
          </Boton>
          <Boton variante="secundario" onPress={() => setPausando(false)}>
            {textos.botones.volver}
          </Boton>
        </View>
      ) : enCurso ? (
        <View style={estilos.dato}>
          <Boton cargando={enviando === 'finalizada'} deshabilitado={enviando !== null} onPress={() => void finalizar()}>
            {textoAccion('finalizada', estadoVisto)}
          </Boton>
          <Boton variante="secundario" deshabilitado={enviando !== null} onPress={() => setPausando(true)}>
            {textoAccion('pausada', estadoVisto)}
          </Boton>
        </View>
      ) : null}

      {ficha?.ticketId && empresa ? (
        <MensajesLocal ficha={{ ...ficha, ticketId: ficha.ticketId }} empresaId={empresa.id} alCambiar={() => void cargar()} avisar={avisar} />
      ) : null}
      {ficha && empresa ? (
        <>
          <DatosOt ficha={ficha} />
          <TecnicosOt ficha={ficha} otId={orden.id} />
          <ArchivosOt ficha={ficha} empresaId={empresa.id} otId={orden.id} puedeSubir={abierta} alCambiar={() => void cargar()} avisar={avisar} />
          <ComentariosOt ficha={ficha} empresaId={empresa.id} otId={orden.id} puedeComentar={abierta} alCambiar={() => void cargar()} avisar={avisar} />
          <HistorialOt ficha={ficha} />
        </>
      ) : null}
    </Pantalla>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={estilos.dato}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <Text style={estilos.valor}>{valor}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.fondo },
  titulo: { fontSize: letra.titulo, fontWeight: '700', color: colores.texto },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
  dato: { gap: espacio.s },
  etiqueta: { fontSize: letra.chica, fontWeight: '600', color: colores.texto2 },
  valor: { fontSize: letra.base, color: colores.texto, lineHeight: 24 },
  ayuda: { fontSize: letra.chica, color: colores.texto2 },
  apagado: { opacity: 0.55 },
  faltan: { gap: espacio.s, borderWidth: 2, borderColor: colores.peligro, borderRadius: 8, padding: espacio.m, backgroundColor: '#fff5f5' },
  faltanTitulo: { fontSize: letra.base, fontWeight: '700', color: colores.peligro },
});
