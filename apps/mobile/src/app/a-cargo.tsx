import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { FotoGuardada } from '@/components/foto-guardada';
import { Insignia } from '@/components/insignia';
import { MasDias } from '@/components/mas-dias';
import { Pantalla } from '@/components/pantalla';
import { Esqueleto } from '@/components/esqueleto';
import { FranjaSinSenal, textoFranja } from '@/components/estado-cola';
import { conCache } from '@/lib/almacen';
import { devolucionesPorFirmar, entregasPorConfirmar, type DevolucionPorFirmar, type EntregaPorConfirmar } from '@/lib/entregas';
import { aMiCargo, miEpp, type EppRecibido, type HerramientaACargo } from '@/lib/materiales';
import { useSesion } from '@/lib/sesion';
import { borde, colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { textoItem } from '@/utils/entregas';
import { fechaHora } from '@/utils/fechas';
import { diaConAnio, estadoReposicion, hoyArgentina } from '@/utils/materiales';

/** Las herramientas que el técnico tiene ahora (ADR 069) y la ropa y EPP recibidos con su fecha de reposición (ADR 072). */
export default function AMiCargo() {
  const { empresa, sesion } = useSesion();
  const [lista, setLista] = useState<HerramientaACargo[] | null>(null);
  const [epp, setEpp] = useState<EppRecibido[]>([]);
  const [porConfirmar, setPorConfirmar] = useState<EntregaPorConfirmar[]>([]);
  const [devoluciones, setDevoluciones] = useState<DevolucionPorFirmar[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [guardadoEn, setGuardadoEn] = useState<string | null>(null);
  const [pidiendo, setPidiendo] = useState<HerramientaACargo | null>(null);
  const [pedido, setPedido] = useState(false);

  const cargar = useCallback(async () => {
    if (!empresa || !sesion) return;
    try {
      const r = await aMiCargo(empresa.id, sesion.user.id);
      setLista(r.datos);
      setGuardadoEn(r.guardadoEn);
      setError(null);
      // La ropa y el EPP son un extra: si falla (por ejemplo, base sin actualizar), no tapa las herramientas.
      setEpp(await miEpp(empresa.id, sesion.user.id).then((x) => x.datos, () => []));
      // Sin señal, lo último guardado también de lo que falta firmar (ADR 180).
      const [porRecibir, devueltas] = await Promise.all([
        conCache(`entregas.${empresa.id}`, () => entregasPorConfirmar(empresa.id)).then((x) => x.datos, () => []),
        conCache(`devoluciones.${empresa.id}`, () => devolucionesPorFirmar(empresa.id)).then((x) => x.datos, () => []),
      ]);
      setPorConfirmar(porRecibir);
      setDevoluciones(devueltas);
    } catch (e) {
      setError(esSinConexion(e) ? textos.mensajes.sinConexion : mensajeError(e));
    }
  }, [empresa, sesion]);

  useFocusEffect(
    useCallback(() => {
      void cargar();
    }, [cargar]),
  );

  const ahora = Date.now();
  const hoy = hoyArgentina();
  const vencidas = (lista ?? []).filter((h) => h.devolverAntes && new Date(h.devolverAntes).getTime() < ahora);
  return (
    <Pantalla>
      {guardadoEn ? <FranjaSinSenal texto={textoFranja(guardadoEn, 0) ?? ''} /> : null}
      {error ? <Aviso tono="peligro">{error}</Aviso> : null}
      {error ? (
        <Boton variante="secundario" onPress={() => void cargar()}>
          {textos.botones.reintentar}
        </Boton>
      ) : null}
      {pedido ? <Aviso tono="exito">{textos.tecnicos.masDiasPedido}</Aviso> : null}
      {lista === null && !error ? <Esqueleto /> : null}
      {vencidas.length > 0 ? (
        <View accessibilityRole="alert" style={estilos.urgente}>
          <Text style={estilos.urgenteTitulo}>
            {vencidas.length === 1 ? textos.tecnicos.devolverUna : textos.tecnicos.devolverVarias.replace('{n}', String(vencidas.length))}
          </Text>
          <Text style={estilos.urgenteTexto}>{textos.tecnicos.comoDevolver}</Text>
        </View>
      ) : null}
      {porConfirmar.length > 0 ? <Text style={estilos.titulo}>{textos.titulos.entregasPorConfirmar}</Text> : null}
      {porConfirmar.map((e) => (
        <View key={e.id} style={estilos.tarjeta}>
          <Text style={estilos.nombre}>{e.items.map(textoItem).join(', ')}</Text>
          <View style={estilos.fila}>
            <Text style={estilos.codigo}>{e.retiraEn ? textos.pedidos.listoEn.replace('{lugar}', e.retiraEn) : `${textos.etiquetas.entregadaPor}: ${e.entrega} · ${fechaHora(e.creadoEn)}`}</Text>
            <Insignia tono="info" texto={textos.estados.porConfirmar} />
            {e.tipo !== 'articulos' ? <Insignia tono="neutro" texto={e.tipo === 'prestamo' ? textos.estados.prestada : textos.estados.asignada} /> : null}
          </View>
          <Boton onPress={() => router.push(`/entrega/${e.id}`)}>{textos.botones.confirmarYFirmar}</Boton>
        </View>
      ))}
      {devoluciones.length > 0 ? <Text style={estilos.titulo}>{textos.titulos.devolucionesPorFirmar}</Text> : null}
      {devoluciones.map((d) => (
        <View key={d.id} style={estilos.tarjeta}>
          <Text style={estilos.nombre}>{d.herramienta}</Text>
          <Text style={estilos.detalle}>{d.como}</Text>
          <View style={estilos.fila}>
            <Text style={estilos.codigo}>{`${textos.etiquetas.recibio}: ${d.recibio} · ${fechaHora(d.devueltaEn)}`}</Text>
            <Insignia tono="info" texto={textos.estados.faltaLaFirma} />
          </View>
          <Boton onPress={() => router.push(`/devolucion/${d.id}`)}>{textos.botones.firmarDevolucion}</Boton>
        </View>
      ))}
      {lista && lista.length === 0 && porConfirmar.length === 0 && devoluciones.length === 0 ? <Aviso tono="info">{textos.mensajes.nadaACargo}</Aviso> : null}
      {(lista ?? []).map((h) => {
        const vencida = h.devolverAntes ? new Date(h.devolverAntes).getTime() < ahora : false;
        return (
          <View key={h.id} style={[estilos.tarjeta, vencida && estilos.tarjetaVencida]}>
            <View style={estilos.cabecera}>
              <FotoGuardada id={h.fotoId} nombre={h.nombre} lado={72} />
              <Text style={[estilos.nombre, estilos.crece]}>{h.nombre}</Text>
            </View>
            <View style={estilos.fila}>
              <Text style={estilos.codigo}>{h.codigo}</Text>
              <Insignia tono="neutro" texto={h.modalidad === 'prestamo' ? textos.estados.prestada : textos.estados.asignada} />
              {vencida ? <Insignia tono="peligro" texto={textos.estados.vencida} /> : null}
            </View>
            {h.devolverAntes ? (
              <Text style={[estilos.fecha, vencida && { color: colores.peligro }]}>
                {textos.etiquetas.devolverAntes}: {fechaHora(h.devolverAntes)}
              </Text>
            ) : null}
            {h.pideHasta ? (
              <View style={estilos.espera}>
                <MaterialIcons name="hourglass-top" size={22} color={colores.alerta} />
                <Text style={[estilos.detalle, estilos.crece]}>{textos.tecnicos.masDiasEspera.replace('{dia}', diaConAnio(hoyArgentina(new Date(h.pideHasta))))}</Text>
              </View>
            ) : null}
            {h.modalidad === 'prestamo' && h.devolverAntes ? (
              <Boton variante="secundario" onPress={() => setPidiendo(h)}>
                {h.pideHasta ? textos.tecnicos.masDiasCambiar : textos.tecnicos.pedirMasDias}
              </Boton>
            ) : null}
          </View>
        );
      })}
      {epp.length > 0 ? <Text style={estilos.titulo}>{textos.etiquetas.eppRecibido}</Text> : null}
      {epp.map((r) => {
        const rep = estadoReposicion(r.reponerEl, hoy);
        return (
          <View key={r.clave} style={estilos.tarjeta}>
            <Text style={estilos.nombre}>{r.nombre}</Text>
            <View style={estilos.fila}>
              <Text style={estilos.codigo}>{fechaHora(r.entregadoEn)}</Text>
              {rep === 'vencido' ? <Insignia tono="peligro" texto={textos.tecnicos.reponerYa} /> : null}
              {rep === 'pronto' ? <Insignia tono="alerta" texto={textos.estados.reponerPronto} /> : null}
            </View>
            {r.reponerEl ? (
              <Text style={[estilos.fecha, rep === 'vencido' && { color: colores.peligro }]}>
                {textos.etiquetas.reponerEl}: {diaConAnio(r.reponerEl)}
              </Text>
            ) : null}
          </View>
        );
      })}
      {pidiendo ? (
        <MasDias
          herramienta={pidiendo}
          alCerrar={() => setPidiendo(null)}
          alPedir={() => {
            setPidiendo(null);
            setPedido(true);
            void cargar();
          }}
        />
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.l, gap: espacio.m },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  crece: { flex: 1 },
  fila: { marginBottom: espacio.s, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio.m },
  titulo: { fontSize: letra.base, fontWeight: '700', color: colores.texto, marginTop: espacio.m },
  nombre: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  detalle: { fontSize: letra.base, color: colores.texto },
  codigo: { fontSize: letra.chica, color: colores.texto },
  fecha: { fontSize: letra.base, color: colores.texto },
  espera: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, backgroundColor: colores.alertaSuave, borderColor: colores.alerta, borderWidth: borde, borderRadius: 8, padding: espacio.m },
  tarjetaVencida: { borderColor: colores.peligro, borderWidth: 2 },
  urgente: { backgroundColor: colores.peligroSuave, borderColor: colores.peligro, borderWidth: 2, borderRadius: 12, padding: espacio.l, gap: espacio.s },
  urgenteTitulo: { fontSize: letra.grande, fontWeight: '800', color: colores.peligro },
  urgenteTexto: { fontSize: letra.base, color: colores.texto },
});
