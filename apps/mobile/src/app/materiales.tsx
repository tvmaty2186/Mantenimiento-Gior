import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Insignia } from '@/components/insignia';
import { Pantalla } from '@/components/pantalla';
import { misSolicitudes, type SolicitudApp } from '@/lib/materiales';
import { entregasPorConfirmar, type EntregaPorConfirmar } from '@/lib/entregas';
import { useCola } from '@/lib/cola';
import { FranjaSinSenal, textoFranja } from '@/components/estado-cola';
import { horaLatina } from '@gior/shared';
import { pedidosEnCola } from '@/utils/cola';
import { useSesion } from '@/lib/sesion';
import { colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { fechaHora } from '@/utils/fechas';
import { CATEGORIAS, ESTADO_SOLICITUD, codigoSolicitud, progresoRenglon, textoRenglon } from '@/utils/materiales';

const CATEGORIA: Record<string, string> = Object.fromEntries(CATEGORIAS.map((c) => [c.id, c.texto]));

/** Mis pedidos de materiales con su estado, y el botón para pedir (ADR 069). */
export default function Materiales() {
  const { empresa, sesion } = useSesion();
  const { creada, fotoFallo, enCola } = useLocalSearchParams<{ creada?: string; fotoFallo?: string; enCola?: string }>();
  const { cola } = useCola(sesion?.user.id ?? null);
  const sinEnviar = pedidosEnCola(cola);
  const [paraRetirar, setParaRetirar] = useState<EntregaPorConfirmar[]>([]);
  const [lista, setLista] = useState<SolicitudApp[] | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    try {
      const r = await misSolicitudes(empresa.id, sesion.user.id);
      setLista(r.datos);
      setGuardadoEn(r.guardadoEn);
      setError(null);
      // Dónde se retira y el botón para firmar (ADR 180): la misma entrega que está en Herramientas y EPP.
      entregasPorConfirmar(empresa.id).then(setParaRetirar, () => undefined);
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.sinConexion : mensajeError(e));
    }
  }, [empresa, sesion]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  return (
    <Pantalla>
      <Boton onPress={() => router.push('/pedir')}>{textos.botones.pedirMateriales}</Boton>
      {creada ? <Aviso tono="exito">{textos.mensajes.solicitudCreada}</Aviso> : null}
      {enCola ? <Aviso tono="alerta">{textos.tecnicos.pedidoEnCola}</Aviso> : null}
      {fotoFallo ? <Aviso tono="alerta">{textos.mensajes.fotoSolicitudNoSubio}</Aviso> : null}
      {guardadoEn ? <FranjaSinSenal texto={textoFranja(guardadoEn, 0) ?? ''} /> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {sinEnviar.map((p) => (
        <View key={p.id} style={[estilos.tarjeta, estilos.sinEnviar]}>
          <View style={estilos.fila}>
            <Text style={estilos.codigo}>{textos.tecnicos.pedidoMateriales}</Text>
            <Insignia tono="alerta" texto={textos.estados.sinEnviar} />
          </View>
          <Text style={estilos.texto}>{`${CATEGORIA[p.categoria] ?? p.categoria} · ${p.items.length} ${p.items.length === 1 ? textos.tecnicos.renglon : textos.tecnicos.renglones}`}</Text>
          <Text style={estilos.fecha}>{textos.tecnicos.guardadoALas.replace('{hora}', horaLatina(p.hora))}</Text>
        </View>
      ))}
      {lista && lista.length === 0 && sinEnviar.length === 0 ? <Aviso tono="info">{textos.mensajes.sinPedidosMateriales}</Aviso> : null}
      {(lista ?? []).map((s) => {
        const e = ESTADO_SOLICITUD[s.estado];
        const retiro = s.estado === 'para_retirar' ? paraRetirar.find((x) => x.numero === s.numero) : undefined;
        return (
          <View key={s.id} style={[estilos.tarjeta, s.estado === 'para_retirar' && estilos.listo]} accessibilityLabel={`${codigoSolicitud(s.numero)}, ${e.texto}`}>
            <View style={estilos.fila}>
              <Text style={estilos.codigo}>{codigoSolicitud(s.numero)}</Text>
              <Insignia tono={e.tono} texto={e.texto} />
              {s.urgente ? <Insignia tono="peligro" texto={textos.estados.urgente} /> : null}
            </View>
            {retiro?.retiraEn ? <Text style={estilos.retirar}>{textos.pedidos.listoEn.replace('{lugar}', retiro.retiraEn)}</Text> : null}
            <Text style={estilos.texto}>{CATEGORIA[s.categoria] ?? s.categoria}</Text>
            {s.items.map((i, n) => {
              const progreso = progresoRenglon(i);
              const parte = (x: number) => `${Math.max(0, Math.min(100, (x / (i.cantidad || 1)) * 100))}%` as const;
              return (
                <View key={n} style={estilos.renglon}>
                  <Text style={estilos.texto}>{textoRenglon(i)}</Text>
                  {i.observaciones ? <Text style={estilos.texto}>{i.observaciones}</Text> : null}
                  {progreso ? (
                    <>
                      <View style={estilos.barra} accessibilityLabel={progreso}>
                        <View style={[estilos.barraDada, { width: parte(i.entregada) }]} />
                        <View style={[estilos.barraCamino, { width: parte(i.enCamino) }]} />
                      </View>
                      <Text style={estilos.progreso}>{progreso}</Text>
                    </>
                  ) : null}
                </View>
              );
            })}
            <Text style={estilos.fecha}>{fechaHora(s.creadoEn)}</Text>
            {retiro ? (
              <Boton onPress={() => router.push(`/entrega/${retiro.id}`)}>{textos.tecnicos.yaLoRetire}</Boton>
            ) : null}
          </View>
        );
      })}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.l, gap: espacio.s },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m },
  codigo: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  texto: { fontSize: letra.base, color: colores.texto },
  fecha: { fontSize: letra.chica, color: colores.texto },
  progreso: { fontSize: letra.base, color: colores.texto, fontWeight: '600' },
  sinEnviar: { borderColor: colores.alerta, backgroundColor: colores.alertaSuave },
  listo: { borderColor: colores.exito, borderWidth: 2 },
  retirar: { fontSize: letra.base, fontWeight: '700', color: colores.exito },
  renglon: { gap: espacio.s },
  barra: { height: 10, borderRadius: 5, backgroundColor: colores.neutroSuave, flexDirection: 'row', overflow: 'hidden', borderWidth: 1, borderColor: colores.borde },
  barraDada: { backgroundColor: colores.exito },
  barraCamino: { backgroundColor: colores.alerta },
});
