import {
  esNoConforme, evaluarCondiciones, fechaHoraLatina, fechaProgramadaLatina, todosLosCampos, validarRespuesta,
  type ResultadoRespuesta, type Valores,
} from '@gior/shared';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View, type ScrollView } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { PedidoLocal } from '@/components/pedido-local';
import { ArchivosOt, HistorialOt } from '@/components/ficha-ot';
import { Bloque, FirmaLocal, FirmaTecnico, MaterialesUsados, PedidoMateriales } from '@/components/cierre-ot';
import { VistaFormulario } from '@/components/formulario';
import type { DatosRelevamiento } from '@/components/formulario/relevamiento';
import { MensajesLocal, RespuestasRapidas } from '@/components/mensajes-local';
import { Resultado } from '@/components/resultado';
import { EtiquetaAtraso } from '@/components/tarjeta-orden';
import { enlaceTelefono } from '@/utils/pedido';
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
import { solicitudesDeOt, type SolicitudApp } from '@/lib/materiales';
import { useSesion } from '@/lib/sesion';
import { mensajeProblema } from '@/utils/problemas';
import { estadoConCola, pedidosEnColaDeOt, pendientesDeOrden, respuestaConCola } from '@/utils/cola';
import { borradorVacio, datosCierre, faltantesCierre, type BorradorCierre, type MaterialEntregado } from '@/utils/cierre';
import { ALTO_TACTIL, SEPARACION_BOTONES, colores, espacio, letra, type Tono } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { urlComoLlegar } from '@/utils/materiales';
import { ESTADO_ORDEN, PRIORIDAD_ORDEN, accionesDisponibles, atrasoOrden, codigoOrden, textoAccion, textoAtraso, type AccionOrden } from '@/utils/ordenes';

// "Completo" cuando ya no falta nada obligatorio; "A medias" si falta algo (antes decía "Borrador" en los dos casos).
const ESTADO_RESPUESTA: Record<'sin' | 'borrador' | 'completo' | 'enviada', { tono: Tono; texto: string }> = {
  sin: { tono: 'neutro', texto: textos.estados.sinEmpezar },
  borrador: { tono: 'alerta', texto: textos.estados.aMedias },
  completo: { tono: 'exito', texto: textos.estados.completo },
  enviada: { tono: 'exito', texto: textos.estados.enviado },
};

const MENSAJE_OK: Record<AccionOrden, string> = {
  en_curso: textos.mensajes.otIniciada,
  pausada: textos.mensajes.otPausada,
  finalizada: textos.mensajes.otFinalizada,
};

/** Resultados que salen en amarillo: quedó guardado, pero falta algo. */
const EN_ALERTA: string[] = [textos.mensajes.guardadoSinSenal, textos.tecnicos.pedidoEnCola, textos.mensajes.fotoSolicitudNoSubio];

/** Lo que el técnico va completando, guardado en el celular hasta finalizar (ADR 149). */
interface Guardado {
  valores: Record<string, Valores>;
  cierre: BorradorCierre;
}
const claveBorrador = (otId: string) => `borrador.ot.${otId}`;

/**
 * La OT en una sola pantalla (ADR 149): se lee todo; con Iniciar se completan los formularios (cada uno en su
 * tarjeta), los materiales usados (sin comentarios del trabajo, ADR 193), el pedido de materiales, la firma del local y la del técnico,
 * y Finalizar manda todo junto. Si falta algo, lo dice y lleva a esa parte.
 *
 * ADR 180: arriba, una tarjeta con el local, la hora, Cómo llegar, Llamar y los mensajes rápidos al local; abajo,
 * una barra fija con la acción que sigue (Iniciar, Finalizar) y el resultado de lo último que se hizo, siempre a
 * la vista. La lista de lo que falta se actualiza sola mientras se completa.
 */
export default function DetalleOt() {
  const { id, pedido: pedidoHecho, enCola, fotoFallo, problema } = useLocalSearchParams<{ id: string; pedido?: string; enCola?: string; fotoFallo?: string; problema?: string }>();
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
  const [pedidos, setPedidos] = useState<SolicitudApp[]>([]);
  const [relevamiento, setRelevamiento] = useState<DatosRelevamiento | undefined>(undefined);
  const [faltan, setFaltan] = useState<{ clave: string; texto: string }[] | null>(null);
  /** El aviso de lo que falta, en la barra de abajo; la cuenta se actualiza sola (ADR 180). */
  const [avisoFaltan, setAvisoFaltan] = useState(false);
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
      solicitudesDeOt(id).then((r) => setPedidos(r.datos), () => undefined);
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

  // Al volver de Pedir materiales (ADR 200): lo dice abajo; el pedido ya está en la lista.
  useEffect(() => {
    if (!pedidoHecho) return;
    setError(null);
    setOk(enCola ? textos.tecnicos.pedidoEnCola : fotoFallo ? textos.mensajes.fotoSolicitudNoSubio : textos.mensajes.solicitudCreada);
  }, [pedidoHecho, enCola, fotoFallo]);

  // Al volver de Reportar un problema (ADR 202).
  useEffect(() => {
    if (!problema) return;
    setError(null);
    setOk(mensajeProblema(problema));
  }, [problema]);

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

  /** Qué falta para finalizar, con los errores de cada formulario y lo que ya está listo para mandar. */
  function revisar() {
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
    return { falta, nuevosErrores, listos };
  }

  /** Revisa todo, y si está completo manda los formularios y el cierre en orden (con señal o por la cola). */
  async function finalizar() {
    if (!orden || !empresa) return;
    setError(null);
    setOk(null);
    const { falta, nuevosErrores, listos } = revisar();
    setErrores(nuevosErrores);
    if (falta.length) {
      setFaltan(falta);
      // El aviso queda en la barra de abajo y la pantalla va a la lista de lo que falta (ADR 180).
      setAvisoFaltan(true);
      setTimeout(() => irA('faltan'), 50);
      return;
    }
    setFaltan(null);
    setAvisoFaltan(false);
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
  const pedidosSinEnviar = pedidosEnColaDeOt(orden.id, cola);
  const formulariosVistos = formularios.map((f) => ({ ...f, respuesta: respuestaConCola(f.id, f.respuesta, cola) }));
  const estado = ESTADO_ORDEN[estadoVisto];
  const prioridad = PRIORIDAD_ORDEN[orden.prioridad];
  const acciones = accionesDisponibles(estadoVisto);
  const enCurso = estadoVisto === 'en_curso';
  const abierta = estadoVisto !== 'validada' && estadoVisto !== 'cancelada';
  const empezar = acciones.find((a) => a === 'en_curso');
  const avisar = (o: string | null, e: string | null) => {
    setOk(o);
    setError(e);
  };
  const pedir = () => router.push({ pathname: '/pedir', params: { ot: orden.id, otCodigo: codigoOrden(orden.numero) } });
  const reportar = () =>
    router.push({ pathname: '/problema', params: { ot: orden.id, otCodigo: codigoOrden(orden.numero), localId: orden.localId ?? undefined, localNombre: orden.local } });
  const botonProblema = (
    <Boton variante="secundario" onPress={reportar}>
      {textos.problemas.reportar}
    </Boton>
  );
  // Un ticket técnico no tiene a nadie del local del otro lado: no se ofrece escribirle (ADR 202).
  const ticketDelLocal = pedido?.deTecnico ? null : (ficha?.ticketId ?? null);
  const parte = (clave: string, hijo: ReactNode) => (
    <View key={clave} onLayout={marcar(clave)}>
      {hijo}
    </View>
  );

  // Lo que falta, recalculado en cada cambio (ADR 180): lo resuelto queda tachado en verde.
  const faltanAhora = faltan ? new Set(revisar().falta.map((f) => f.clave)) : null;
  const errorFirma = (clave: 'firmaLocal' | 'firmaTecnico') =>
    faltanAhora?.has(clave) ? (clave === 'firmaLocal' ? textos.tecnicos.errorFirmaLocal : textos.tecnicos.errorFirmaTecnico) : undefined;
  const atraso = atrasoOrden({ ...orden, estado: estadoVisto });
  const telefono = pedido?.contactoTelefono ?? null;
  const ultimoDelLocal = ficha?.mensajes.filter((m) => !m.mio && !m.sistema).at(-1) ?? null;
  const cuandoVa = orden.programadaPara ? fechaProgramadaLatina(orden.programadaPara) : null;

  // La barra de abajo: el resultado de lo último y la acción que sigue (ADR 180).
  const resultado = error ? (
    <Resultado tono="peligro" texto={error} alCerrar={() => setError(null)} />
  ) : avisoFaltan && faltanAhora && enCurso ? (
    faltanAhora.size === 0 ? (
      <Resultado tono="exito" texto={textos.tecnicos.yaPodesFinalizar} alCerrar={() => setAvisoFaltan(false)} />
    ) : (
      <Resultado
        tono="peligro"
        texto={faltanAhora.size === 1 ? textos.tecnicos.faltaUnaCosa : textos.tecnicos.faltanCosas.replace('{n}', String(faltanAhora.size))}
        alCerrar={() => setAvisoFaltan(false)}
      />
    )
  ) : ok ? (
    <Resultado tono={EN_ALERTA.includes(ok) ? 'alerta' : 'exito'} texto={ok} alCerrar={() => setOk(null)} />
  ) : null;
  const accionAbajo = pausando ? (
    <View style={estilos.pausa}>
      <Campo
        etiqueta={textos.etiquetas.motivoPausa}
        ayuda={textos.ayudas.motivoPausa}
        value={motivo}
        onChangeText={setMotivo}
        maxLength={500}
        multiline
        autoFocus
      />
      <View style={estilos.filaBotones}>
        <View style={estilos.chico}>
          <Boton variante="secundario" onPress={() => setPausando(false)}>
            {textos.botones.volver}
          </Boton>
        </View>
        <View style={estilos.crece}>
          <Boton grande onPress={() => hacer('pausada')} cargando={enviando === 'pausada'}>
            {textos.tecnicos.confirmarPausa}
          </Boton>
        </View>
      </View>
    </View>
  ) : enCurso ? (
    <View style={estilos.filaBotones}>
      <View style={estilos.chico}>
        <Boton
          variante="secundario"
          deshabilitado={enviando !== null}
          onPress={() => {
            setOk(null);
            setPausando(true);
          }}
        >
          {textoAccion('pausada', estadoVisto)}
        </Boton>
      </View>
      <View style={estilos.doble}>
        <Boton grande cargando={enviando === 'finalizada'} deshabilitado={enviando !== null} onPress={() => void finalizar()}>
          {textoAccion('finalizada', estadoVisto)}
        </Boton>
      </View>
    </View>
  ) : empezar ? (
    <Boton grande cargando={enviando === 'en_curso'} deshabilitado={enviando !== null} onPress={() => hacer('en_curso')}>
      {textoAccion('en_curso', estadoVisto)}
    </Boton>
  ) : null;
  const abajo = resultado || accionAbajo ? (
    <>
      {resultado}
      {accionAbajo}
    </>
  ) : undefined;

  return (
    <Pantalla refScroll={refScroll} abajo={abajo}>
      <Stack.Screen options={{ title: codigoOrden(orden.numero) }} />
      {usuarioId ? <EstadoCola usuarioId={usuarioId} guardadoEn={guardadoEn} /> : null}

      {/* Tarjeta de arriba: qué, dónde, cuándo, cómo llegar, llamar y avisarle al local (ADR 180) */}
      <View style={[estilos.cabecera, atraso && estilos.cabeceraAtrasada]}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          {orden.titulo}
        </Text>
        <View style={estilos.fila}>
          {atraso ? <EtiquetaAtraso texto={textoAtraso(atraso)} /> : null}
          <Insignia tono={estado.tono} texto={estado.texto} />
          <Insignia tono={prioridad.tono} texto={prioridad.texto} />
          {ficha?.atencion === 'inmediata' ? <Insignia tono="peligro" texto={textos.estados.inmediata} /> : null}
          {sinEnviar ? <Insignia tono="alerta" texto={textos.estados.sinEnviar} /> : null}
        </View>
        <Linea icono="storefront" texto={[orden.local, orden.lugar?.direccion].filter(Boolean).join(' · ')} />
        {cuandoVa ? <Linea icono="schedule" texto={`${textos.etiquetas.programadaPara}: ${cuandoVa}`} /> : null}
        {orden.venceEn ? <Linea icono="alarm" texto={`${textos.etiquetas.venceEn}: ${fechaHoraLatina(orden.venceEn)}`} peligro={atraso?.tipo === 'vencida'} /> : null}
        <View style={estilos.filaBotones}>
          <View style={estilos.crece}>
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
          {telefono ? (
            <View style={estilos.crece}>
              <Boton variante="secundario" onPress={() => void Linking.openURL(enlaceTelefono(telefono))}>
                {textos.inicio.llamar}
              </Boton>
            </View>
          ) : null}
        </View>
        {ticketDelLocal && empresa && abierta ? (
          <View style={estilos.dato}>
            {ultimoDelLocal ? (
              <View style={estilos.ultimo}>
                <Text style={estilos.ultimoMeta}>{`${ultimoDelLocal.por ?? textos.etiquetas.local} · ${fechaHoraLatina(ultimoDelLocal.fecha)}`}</Text>
                <Text style={estilos.valor}>{ultimoDelLocal.texto}</Text>
              </View>
            ) : null}
            <Text style={estilos.etiqueta}>{textos.tecnicos.avisarAlLocal}</Text>
            <RespuestasRapidas empresaId={empresa.id} ticketId={ticketDelLocal} alCambiar={() => void cargar()} avisar={avisar} />
          </View>
        ) : null}
      </View>

      {empezar ? (
        <Text style={estilos.ayuda}>{estadoVisto === 'asignada' ? textos.ayudas.antesDeIniciar : textos.ayudas.antesDeSeguir}</Text>
      ) : null}
      {orden.descripcion ? <Dato etiqueta={textos.etiquetas.descripcion} valor={orden.descripcion} /> : null}
      {orden.equipos.length ? (
        <Dato etiqueta={textos.etiquetas.equipos} valor={orden.equipos.map((e) => `${e.codigo} · ${e.nombre}`).join('\n')} />
      ) : null}
      {pedido ? <PedidoLocal pedido={pedido} alFallar={setError} /> : null}
      {enCurso ? null : pedidos.length + pedidosSinEnviar.length > 0 ? (
        <PedidoMateriales pedidos={pedidos} sinEnviar={pedidosSinEnviar} alPedir={pedir} />
      ) : (
        <Boton variante="secundario" onPress={pedir}>
          {textos.botones.pedirMateriales}
        </Boton>
      )}
      {abierta && !enCurso ? botonProblema : null}

      {formulariosVistos.map((f) => {
        const enviada = f.respuesta?.estado === 'enviada';
        const vals = enviada ? (f.respuesta?.valores ?? {}) : (valores[f.id] ?? f.respuesta?.valores ?? {});
        const empezado = Object.keys(valores[f.id] ?? {}).length > 0;
        const e = ESTADO_RESPUESTA[
          enviada ? 'enviada' : !empezado ? 'sin' : validarRespuesta(f.definicion, valores[f.id] ?? {}, 'enviar').ok ? 'completo' : 'borrador'
        ];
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
          {parte('materiales', <MaterialesUsados b={cierre} cambiar={cambiarCierre} entregados={entregados} />)}
          {parte('pedido', <PedidoMateriales pedidos={pedidos} sinEnviar={pedidosSinEnviar} alPedir={pedir} />)}
          {botonProblema}
          {parte('firmaLocal', <FirmaLocal b={cierre} cambiar={cambiarCierre} error={errorFirma('firmaLocal')} />)}
          {parte('firmaTecnico', <FirmaTecnico b={cierre} cambiar={cambiarCierre} nombre={miNombre} error={errorFirma('firmaTecnico')} />)}
          <Text style={estilos.ayuda}>{textos.ayudas.seGuardaEnCelular}</Text>
        </>
      ) : null}

      {faltan?.length && enCurso ? (
        parte(
          'faltan',
          <View style={[estilos.faltan, faltanAhora?.size === 0 && estilos.faltanListo]} accessibilityRole="alert">
            <Text style={[estilos.faltanTitulo, faltanAhora?.size === 0 && { color: colores.exito }]}>
              {faltanAhora?.size === 0 ? textos.tecnicos.yaPodesFinalizar : textos.mensajes.faltaParaFinalizar}
            </Text>
            {faltan.map((f) =>
              faltanAhora?.has(f.clave) ? (
                <Boton key={f.clave} variante="secundario" onPress={() => irA(f.clave)}>
                  {f.texto}
                </Boton>
              ) : (
                <View key={f.clave} style={estilos.resuelto} accessibilityLabel={`${f.texto}: ${textos.tecnicos.listo}`}>
                  <MaterialIcons name="check-circle" size={24} color={colores.exito} />
                  <Text style={estilos.textoResuelto}>{f.texto}</Text>
                </View>
              ),
            )}
          </View>,
        )
      ) : null}

      {ficha && ticketDelLocal && empresa ? (
        <MensajesLocal ficha={{ ...ficha, ticketId: ticketDelLocal }} empresaId={empresa.id} alCambiar={() => void cargar()} avisar={avisar} conRapidas={false} />
      ) : null}
      {ficha && empresa ? (
        <>
          {/* ADR 191: los datos de la OT, los asignados y los comentarios no se muestran en la app (los ve el panel);
              Fotos y archivos es solo para ver lo que mandó la oficina: el técnico suma fotos desde el formulario. */}
          <ArchivosOt ficha={ficha} alError={(m) => avisar(null, m)} />
          <HistorialOt ficha={ficha} />
        </>
      ) : null}
    </Pantalla>
  );
}

/** Un renglón de la tarjeta de arriba: ícono y texto. */
function Linea({ icono, texto, peligro = false }: { icono: keyof typeof MaterialIcons.glyphMap; texto: string; peligro?: boolean }) {
  return (
    <View style={estilos.linea}>
      <MaterialIcons name={icono} size={22} color={peligro ? colores.peligro : colores.texto} />
      <Text style={[estilos.valor, estilos.crece, peligro && { color: colores.peligro, fontWeight: '700' }]}>{texto}</Text>
    </View>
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
  cabecera: { gap: espacio.m, padding: espacio.l, borderRadius: 12, borderWidth: 1, borderColor: colores.borde, backgroundColor: colores.fondo },
  cabeceraAtrasada: { borderColor: colores.peligro, borderWidth: 2 },
  linea: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio.m },
  crece: { flex: 1 },
  chico: { flex: 1 },
  doble: { flex: 2 },
  filaBotones: { flexDirection: 'row', gap: SEPARACION_BOTONES, alignItems: 'center' },
  pausa: { gap: espacio.m },
  ultimo: { borderLeftWidth: 4, borderLeftColor: colores.marca, paddingLeft: espacio.m, gap: 2 },
  ultimoMeta: { fontSize: letra.chica, color: colores.texto, fontWeight: '600' },
  faltanListo: { borderColor: colores.exito, backgroundColor: colores.exitoSuave },
  resuelto: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, minHeight: ALTO_TACTIL, paddingHorizontal: espacio.m },
  textoResuelto: { flex: 1, fontSize: letra.base, color: colores.exito, textDecorationLine: 'line-through', fontWeight: '600' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.fondo },
  titulo: { fontSize: letra.titulo, fontWeight: '700', color: colores.texto },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
  dato: { gap: espacio.s },
  etiqueta: { fontSize: letra.chica, fontWeight: '700', color: colores.texto },
  valor: { fontSize: letra.base, color: colores.texto, lineHeight: 24 },
  ayuda: { fontSize: letra.base, color: colores.texto },
  apagado: { opacity: 0.55 },
  faltan: { gap: SEPARACION_BOTONES, borderWidth: 2, borderColor: colores.peligro, borderRadius: 8, padding: espacio.m, backgroundColor: colores.peligroSuave },
  faltanTitulo: { fontSize: letra.base, fontWeight: '700', color: colores.peligro },
});
