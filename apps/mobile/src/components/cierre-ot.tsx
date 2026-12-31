import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { SelectorUnidad } from '@/components/selector-unidad';
import { ICONO_PEDIDO, PieRenglonAbierto, RenglonConfirmado, RenglonPedidoOt, useRenglones } from './renglon-material';
import { lineaMaterial, problemaMaterial } from '@/utils/renglones';
import { FirmaTrazos } from '@/components/firma-trazos';
import { Grupo, Opcion } from '@/components/formulario/grupo';
import { useDeshacer } from '@/components/deshacer';
import { SEPARACION_BOTONES, colores, espacio, letra } from '@/theme';
import type { BorradorCierre, MaterialEntregado } from '@/utils/cierre';
import type { SolicitudApp } from '@/lib/materiales';
import type { PedidoGuardado } from '@/utils/cola';
import { ESTADO_SOLICITUD, codigoSolicitud, progresoRenglon, textoRenglon } from '@/utils/materiales';

type Cambiar = (cambio: Partial<BorradorCierre>) => void;

/**
 * Cada parte de la OT (formulario, materiales, firmas) en su propia tarjeta con título y una
 * línea de color a la izquierda: se ve dónde empieza y termina cada una (ADR 149).
 */
export function Bloque({ titulo, ayuda, derecha, children }: { titulo: string; ayuda?: string; derecha?: ReactNode; children: ReactNode }) {
  return (
    <View style={estilos.bloque} accessibilityLabel={titulo}>
      <View style={estilos.cabeza}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          {titulo}
        </Text>
        {derecha}
      </View>
      {ayuda ? <Text style={estilos.ayuda}>{ayuda}</Text> : null}
      {children}
    </View>
  );
}

export function MaterialesUsados({ b, cambiar, entregados }: { b: BorradorCierre; cambiar: Cambiar; entregados: MaterialEntregado[] }) {
  const manuales = b.manuales;
  const [franja, ofrecer] = useDeshacer();
  const ponerManual = (i: number, c: Partial<BorradorCierre['manuales'][number]>) =>
    cambiar({ manuales: manuales.map((m, j) => (j === i ? { ...m, ...c } : m)) });
  // Cada material se confirma y queda como renglón (ADR 196).
  const r = useRenglones({
    lista: manuales,
    poner: (l) => cambiar({ manuales: l }),
    nuevo: () => ({ descripcion: '', cantidad: '', unidad: 'u' }),
    vacio: (m) => !m.descripcion.trim() && !m.cantidad.trim(),
    problema: problemaMaterial,
  });
  const quitar = (i: number) => {
    r.quitar(i);
    ofrecer(textos.tecnicos.materialQuitado, () => cambiar({ manuales }));
  };
  return (
    <Bloque titulo={textos.titulos.materialesUsados} ayuda={textos.ayudas.materialesUsadosOt}>
      {entregados.length === 0 ? <Text style={estilos.ayuda}>{textos.mensajes.sinMaterialesEntregados}</Text> : null}
      {entregados.map((m) => (
        <View key={m.solicitudItemId} style={estilos.renglon}>
          <Text style={estilos.texto}>{m.descripcion}</Text>
          <Text style={estilos.ayuda}>
            {textos.etiquetas.entregadoN.replace('{n}', `${String(m.entregado).replace('.', ',')} ${m.unidad}`)}
          </Text>
          <Campo
            etiqueta={`${textos.etiquetas.usado} (${m.unidad})`}
            opcional
            keyboardType="decimal-pad"
            value={b.usados[m.solicitudItemId] ?? ''}
            onChangeText={(t) => cambiar({ usados: { ...b.usados, [m.solicitudItemId]: t } })}
            maxLength={12}
          />
        </View>
      ))}
      {manuales.map((m, i) =>
        i === r.abierto ? (
          <View key={i} style={estilos.renglon}>
            <Campo etiqueta={textos.etiquetas.descripcion} value={m.descripcion} onChangeText={(t) => ponerManual(i, { descripcion: t })} maxLength={120} />
            <View style={estilos.fila}>
              <View style={{ flex: 1 }}>
                <Campo
                  etiqueta={textos.etiquetas.cantidad}
                  keyboardType="decimal-pad"
                  value={m.cantidad}
                  onChangeText={(t) => ponerManual(i, { cantidad: t })}
                  maxLength={12}
                />
              </View>
              <View style={{ flex: 1.4 }}>
                <SelectorUnidad valor={m.unidad} alCambiar={(unidad) => ponerManual(i, { unidad })} />
              </View>
            </View>
            <PieRenglonAbierto error={r.error} alConfirmar={r.confirmar} alQuitar={() => quitar(i)} />
          </View>
        ) : (
          <RenglonConfirmado key={i} linea={lineaMaterial(m.cantidad, m.unidad, m.descripcion)} alEditar={() => r.abrir(i)} alQuitar={() => quitar(i)} />
        ),
      )}
      {franja}
      {manuales.length < 50 && r.abierto === null ? (
        <Boton variante="secundario" onPress={r.agregar}>
          {manuales.length ? textos.botones.agregarOtroMaterial : textos.botones.agregarMaterial}
        </Boton>
      ) : null}
    </Bloque>
  );
}

/** Lo pedido para la OT, un renglón por material con cómo va (ADR 199), y el botón para pedir. */
export function PedidoMateriales({ pedidos, sinEnviar, alPedir }: { pedidos: SolicitudApp[]; sinEnviar: PedidoGuardado[]; alPedir: () => void }) {
  const hay = pedidos.length + sinEnviar.length > 0;
  return (
    <Bloque titulo={textos.titulos.pedidoMaterialesOt} ayuda={hay ? undefined : textos.ayudas.pedidoMaterialesOt}>
      {pedidos.flatMap((s) =>
        s.items.map((i, n) => {
          const e = ESTADO_SOLICITUD[s.estado];
          return (
            <RenglonPedidoOt
              key={`${s.id}-${n}`}
              linea={textoRenglon(i)}
              detalle={i.observaciones?.trim() || null}
              tono={e.tono}
              icono={ICONO_PEDIDO[s.estado]}
              estado={[e.texto, codigoSolicitud(s.numero)].join(' · ')}
              progreso={progresoRenglon(i)}
            />
          );
        }),
      )}
      {sinEnviar.flatMap((p) =>
        (p.renglones ?? [textos.tecnicos.pedidoMateriales]).map((linea, n) => (
          <RenglonPedidoOt key={`${p.id}-${n}`} linea={linea} tono="alerta" icono="cloud-offline-outline" estado={textos.estados.sinEnviar} />
        )),
      )}
      <Boton variante="secundario" onPress={alPedir}>
        {textos.botones.pedirMateriales}
      </Boton>
    </Bloque>
  );
}

export function FirmaLocal({ b, cambiar, error }: { b: BorradorCierre; cambiar: Cambiar; error?: string }) {
  return (
    <Bloque titulo={textos.titulos.firmaLocal} ayuda={b.sinFirmaLocal ? undefined : textos.ayudas.firmaLocalOt}>
      {b.sinFirmaLocal ? (
        <>
          <Campo
            etiqueta={textos.etiquetas.motivoSinFirma}
            value={b.motivoSinFirma}
            onChangeText={(t) => cambiar({ motivoSinFirma: t })}
            maxLength={500}
            multiline
          />
          <Boton variante="secundario" onPress={() => cambiar({ sinFirmaLocal: false })}>
            {textos.botones.hayQuienFirme}
          </Boton>
        </>
      ) : (
        <>
          <Campo etiqueta={textos.etiquetas.nombreFirmante} value={b.nombreLocal} onChangeText={(t) => cambiar({ nombreLocal: t })} maxLength={120} />
          <Grupo etiqueta={textos.etiquetas.quedoConforme} opcional={false}>
            <View style={estilos.fila}>
              <Opcion tipo="radio" marcada={b.conforme} onPress={() => cambiar({ conforme: true })} enLinea>
                {textos.botones.quedoConforme}
              </Opcion>
              <Opcion tipo="radio" marcada={!b.conforme} onPress={() => cambiar({ conforme: false })} peligro enLinea>
                {textos.botones.quedoNoConforme}
              </Opcion>
            </View>
          </Grupo>
          {/* Comentario de quien firma (ADR 191): siempre a la vista; si no quedó conforme, hace falta. */}
          <Campo
            etiqueta={textos.etiquetas.comentario}
            opcional={b.conforme}
            ayuda={b.conforme ? undefined : textos.tecnicos.comentarioNoConforme}
            value={b.queQuedoMal}
            onChangeText={(t) => cambiar({ queQuedoMal: t })}
            maxLength={1000}
            multiline
          />
          <FirmaTrazos inicial={b.firmaLocal} alCambiar={(t) => cambiar({ firmaLocal: t })} />
          <View style={estilos.aparte}>
            <Boton variante="secundario" onPress={() => cambiar({ sinFirmaLocal: true })}>
              {textos.botones.noHayQuienFirme}
            </Boton>
          </View>
        </>
      )}
      {error ? (
        <Text accessibilityRole="alert" style={estilos.error}>
          {error}
        </Text>
      ) : null}
    </Bloque>
  );
}

export function FirmaTecnico({ b, cambiar, nombre, error }: { b: BorradorCierre; cambiar: Cambiar; nombre: string; error?: string }) {
  return (
    <Bloque titulo={textos.titulos.firmaTecnico} ayuda={textos.ayudas.firmaTecnicoOt}>
      {nombre ? <Text style={estilos.texto}>{nombre}</Text> : null}
      <FirmaTrazos inicial={b.firmaTecnico} alCambiar={(t) => cambiar({ firmaTecnico: t })} />
      {error ? (
        <Text accessibilityRole="alert" style={estilos.error}>
          {error}
        </Text>
      ) : null}
    </Bloque>
  );
}

const estilos = StyleSheet.create({
  bloque: {
    gap: SEPARACION_BOTONES,
    backgroundColor: colores.fondo,
    borderWidth: 1,
    borderColor: colores.borde,
    borderLeftWidth: 4,
    borderLeftColor: colores.marca,
    borderRadius: 8,
    padding: espacio.l,
  },
  cabeza: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: espacio.s },
  titulo: { fontSize: letra.titulo - 2, fontWeight: '700', color: colores.texto, flexShrink: 1 },
  ayuda: { fontSize: letra.chica, color: colores.texto },
  texto: { fontSize: letra.base, color: colores.texto, fontWeight: '600' },
  renglon: { gap: espacio.s, borderTopWidth: 1, borderTopColor: colores.borde, paddingTop: espacio.m },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
  error: { fontSize: letra.base, color: colores.peligro, fontWeight: '700' },
  // Separado de "Borrar firma": no se tocan uno por otro (ADR 180).
  aparte: { marginTop: SEPARACION_BOTONES, paddingTop: SEPARACION_BOTONES, borderTopWidth: 1, borderTopColor: colores.borde },
});
