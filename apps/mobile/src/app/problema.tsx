import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { tituloDelReporte, type HaceFalta } from '@gior/shared';
import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { Grupo, Opcion } from '@/components/formulario/grupo';
import { Pantalla } from '@/components/pantalla';
import { Resultado } from '@/components/resultado';
import { SelectorLista } from '@/components/selector-lista';
import { useDeshacer } from '@/components/deshacer';
import { achicarFoto, subirArchivo } from '@/lib/archivos';
import { encolar, guardarAdjuntoLocal } from '@/lib/cola';
import { misLocales } from '@/lib/inicio';
import { equiposDelLocal, reportarProblema, ticketsAbiertosDelLocal, type EquipoDeLocal, type TicketAbierto } from '@/lib/problemas';
import { useSesion } from '@/lib/sesion';
import { localesParaVisita, miVisitaAbierta } from '@/lib/visitas';
import { ALTO_TACTIL, SEPARACION_BOTONES, colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { intentoDePedido, type IntentoPedido } from '@/utils/materiales';
import { PRIORIDAD_ORDEN, type PrioridadOrden } from '@/utils/ordenes';
import { OPCIONES_HACE_FALTA, codigoTicket, faltaEnProblema } from '@/utils/problemas';
import { localesParaElegir, type LocalParaVisita } from '@/utils/visitas';

const T = textos.problemas;
const MAX_FOTOS = 4;
const PRIORIDADES: PrioridadOrden[] = ['baja', 'media', 'alta', 'urgente'];
/** "No es de un equipo": lo primero de la lista. */
const SIN_EQUIPO = '';

/**
 * Reportar un problema que el técnico encontró y no puede resolver (ADR 202): levanta un ticket técnico y le avisa al
 * coordinador. Desde una OT el local ya viene; si no, viene el de la visita abierta. Sin señal queda en la cola.
 */
export default function Problema() {
  const { empresa, sesion } = useSesion();
  const params = useLocalSearchParams<{ ot?: string; otCodigo?: string; localId?: string; localNombre?: string }>();
  const otId = params.ot ?? null;
  const [franjaDeshacer, ofrecerDeshacer] = useDeshacer();
  const [locales, setLocales] = useState<LocalParaVisita[]>([]);
  const [asignados, setAsignados] = useState<ReadonlySet<string>>(new Set());
  const [local, setLocal] = useState<{ id: string; nombre: string } | null>(params.localId ? { id: params.localId, nombre: params.localNombre ?? '' } : null);
  const [equipos, setEquipos] = useState<EquipoDeLocal[]>([]);
  const [abiertos, setAbiertos] = useState<TicketAbierto[]>([]);
  const [equipoId, setEquipoId] = useState<string>(SIN_EQUIPO);
  const [descripcion, setDescripcion] = useState('');
  const [haceFalta, setHaceFalta] = useState<HaceFalta | null>(null);
  const [urgencia, setUrgencia] = useState<PrioridadOrden>('media');
  const [fotos, setFotos] = useState<string[]>([]);
  const [revisado, setRevisado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const intento = useRef<IntentoPedido | null>(null);
  const eligioLocal = useRef(false);

  useEffect(() => {
    if (!empresa || !sesion || otId) return;
    localesParaVisita(empresa.id).then((l) => setLocales(l.datos), () => undefined);
    misLocales(empresa.id).then((l) => setAsignados(new Set(l.datos.map((x) => x.id))), () => undefined);
    // Si marcó Llegué, el local ya viene elegido.
    miVisitaAbierta(empresa.id, sesion.user.id).then((v) => {
      if (v.datos && !eligioLocal.current) setLocal({ id: v.datos.localId, nombre: v.datos.localNombre });
    }, () => undefined);
  }, [empresa, sesion, otId]);

  const localId = local?.id ?? null;
  useEffect(() => {
    setEquipos([]);
    setAbiertos([]);
    if (!empresa || !localId) return;
    let vivo = true;
    equiposDelLocal(localId).then((r) => vivo && setEquipos(r.datos), () => undefined);
    ticketsAbiertosDelLocal(empresa.id, localId).then((r) => vivo && setAbiertos(r), () => undefined);
    return () => {
      vivo = false;
    };
  }, [empresa, localId]);

  const equipo = equipos.find((e) => e.id === equipoId) ?? null;
  const repetido = equipo ? abiertos.find((t) => t.equipoId === equipo.id) : undefined;
  const opcionesEquipo = useMemo(() => [{ id: SIN_EQUIPO, texto: T.sinEquipo }, ...equipos.map((e) => ({ id: e.id, texto: `${e.nombre} · ${e.codigo}` }))], [equipos]);
  // Lo que falta se marca en cada campo y se dice abajo hasta que se completa.
  const falta = revisado ? faltaEnProblema({ localId, otId, descripcion, haceFalta }) : {};
  const primeraFalta = Object.values(falta)[0] ?? null;

  const terminar = (como: 'enviado' | 'cola' | 'sinFotos') => {
    if (otId) router.dismissTo({ pathname: '/ot/[id]', params: { id: otId, problema: como } });
    else router.dismissTo({ pathname: '/informe', params: { problema: como } });
  };

  const enviar = async () => {
    if (!empresa || !sesion) return;
    setRevisado(true);
    setError(null);
    if (Object.keys(faltaEnProblema({ localId, otId, descripcion, haceFalta })).length || !haceFalta) return;
    setEnviando(true);
    const texto = descripcion.trim();
    const datos = { localId, equipoId: equipo?.id ?? null, otId, titulo: tituloDelReporte(equipo?.nombre ?? '', texto), descripcion: texto, urgencia, haceFalta };
    intento.current = intentoDePedido(intento.current, datos, Crypto.randomUUID);
    const { operacion } = intento.current;
    try {
      let id: string;
      try {
        id = await reportarProblema(empresa.id, operacion, datos);
      } catch (e) {
        if (!esSinConexion(e)) throw e;
        const copias: { uri_local: string; nombre: string }[] = [];
        for (const [n, uri] of fotos.entries()) {
          try {
            copias.push({ uri_local: guardarAdjuntoLocal(uri, `foto-${n + 1}.jpg`).uri_local, nombre: `foto-${n + 1}.jpg` });
          } catch {
            // Si la foto no se puede copiar, el reporte igual se guarda.
          }
        }
        encolar(sesion.user.id, { tipo: 'problema', operacion, ...datos, localNombre: local?.nombre ?? '', fotos: copias });
        terminar('cola');
        return;
      }
      let fallo = false;
      for (const [n, uri] of fotos.entries()) {
        try {
          await subirArchivo(empresa.id, 'ticket', id, uri, `foto-${n + 1}.jpg`, ['jpg']);
        } catch {
          fallo = true;
        }
      }
      terminar(fallo ? 'sinFotos' : 'enviado');
    } catch (e) {
      setError(mensajeError(e));
      setEnviando(false);
    }
  };

  const sumarFoto = async (desde: 'camara' | 'galeria') => {
    const permiso = desde === 'camara' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      setError(textos.mensajes.sinPermisoCamara);
      return;
    }
    const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
    const r = desde === 'camara' ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
    const elegida = r.canceled ? null : r.assets[0];
    if (!elegida) return;
    const uri = await achicarFoto(elegida.uri, elegida.width, elegida.height);
    setFotos((fs) => [...fs, uri].slice(0, MAX_FOTOS));
  };

  return (
    <Pantalla
      abajo={
        <>
          {error ? <Resultado tono="peligro" texto={error} alCerrar={() => setError(null)} /> : primeraFalta ? <Resultado tono="peligro" texto={primeraFalta} alCerrar={() => setRevisado(false)} /> : null}
          <Boton grande onPress={enviar} cargando={enviando}>
            {T.enviar}
          </Boton>
        </>
      }
    >
      {otId ? (
        <Aviso tono="info">{[params.otCodigo, params.localNombre].filter(Boolean).join(' · ')}</Aviso>
      ) : (
        <SelectorLista
          etiqueta={T.dondeEs}
          textoElegido={local?.nombre ?? null}
          valor={localId}
          opciones={[]}
          visibles={(buscado) => localesParaElegir(locales, asignados, buscado, 30).lista.map((l) => ({ id: l.id, texto: l.nombre }))}
          alCambiar={(id) => {
            eligioLocal.current = true;
            setLocal({ id, nombre: locales.find((l) => l.id === id)?.nombre ?? '' });
            setEquipoId(SIN_EQUIPO);
          }}
          {...(falta.local ? { error: falta.local } : {})}
        />
      )}
      {localId && equipos.length ? (
        <SelectorLista
          etiqueta={T.equipo}
          textoElegido={equipo ? equipo.nombre : T.sinEquipo}
          valor={equipoId}
          opciones={opcionesEquipo}
          alCambiar={setEquipoId}
        />
      ) : null}
      {repetido ? (
        <Aviso tono="alerta">{`${T.yaHay}. ${T.yaHayDetalle.replace('{ticket}', codigoTicket(repetido.numero)).replace('{titulo}', repetido.titulo)}`}</Aviso>
      ) : null}
      <Campo
        etiqueta={T.quePasa}
        value={descripcion}
        onChangeText={setDescripcion}
        multiline
        maxLength={2000}
        {...(falta.descripcion ? { error: falta.descripcion } : {})}
      />
      <Grupo etiqueta={T.haceFalta} opcional={false} error={falta.haceFalta}>
        {OPCIONES_HACE_FALTA.map((o) => (
          <Opcion key={o.id} tipo="radio" marcada={haceFalta === o.id} onPress={() => setHaceFalta(o.id)}>
            {o.texto}
          </Opcion>
        ))}
      </Grupo>
      <Grupo etiqueta={T.prioridad} opcional={false} ayuda={T.urgenteEs}>
        <View style={estilos.grilla}>
          {PRIORIDADES.map((p) => {
            const elegida = p === urgencia;
            return (
              <Pressable
                key={p}
                accessibilityRole="radio"
                accessibilityState={{ checked: elegida }}
                accessibilityLabel={PRIORIDAD_ORDEN[p].texto}
                onPress={() => setUrgencia(p)}
                style={[estilos.opcion, elegida && estilos.opcionElegida, elegida && p === 'urgente' && estilos.opcionUrgente]}
              >
                <Text style={[estilos.textoOpcion, elegida && { fontWeight: '700', color: p === 'urgente' ? colores.peligro : colores.marca }]}>
                  {elegida ? `✓ ${PRIORIDAD_ORDEN[p].texto}` : PRIORIDAD_ORDEN[p].texto}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Grupo>
      <Grupo etiqueta={T.fotos} opcional>
        {fotos.map((uri, n) => (
          <View key={uri} style={estilos.foto}>
            <Image source={{ uri }} style={estilos.miniatura} accessibilityLabel={`${T.fotos} ${n + 1}`} />
            <View style={{ flex: 1 }}>
              <Boton
                variante="secundario"
                onPress={() => {
                  const antes = fotos;
                  setFotos((fs) => fs.filter((_, j) => j !== n));
                  ofrecerDeshacer(textos.tecnicos.fotoQuitada, () => setFotos(antes));
                }}
              >
                {T.quitarFoto.replace('{n}', String(n + 1))}
              </Boton>
            </View>
          </View>
        ))}
        {franjaDeshacer}
        {fotos.length < MAX_FOTOS ? (
          <View style={estilos.dosBotones}>
            <View style={{ flex: 1 }}>
              <Boton variante="secundario" onPress={() => void sumarFoto('camara')}>{T.sacarFoto}</Boton>
            </View>
            <View style={{ flex: 1 }}>
              <Boton variante="secundario" onPress={() => void sumarFoto('galeria')}>{textos.tecnicos.galeria}</Boton>
            </View>
          </View>
        ) : null}
      </Grupo>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  grilla: { flexDirection: 'row', flexWrap: 'wrap', gap: SEPARACION_BOTONES },
  dosBotones: { flexDirection: 'row', gap: SEPARACION_BOTONES },
  foto: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  miniatura: { width: 96, height: 96, borderRadius: 6, backgroundColor: colores.borde },
  opcion: {
    minHeight: ALTO_TACTIL,
    justifyContent: 'center',
    paddingHorizontal: espacio.l,
    borderWidth: 1,
    borderColor: colores.bordeCampo,
    borderRadius: 8,
    backgroundColor: colores.fondo,
  },
  opcionElegida: { borderColor: colores.marca, backgroundColor: colores.marcaSuave },
  opcionUrgente: { borderColor: colores.peligro, backgroundColor: colores.peligroSuave },
  textoOpcion: { fontSize: letra.base, color: colores.texto },
});
