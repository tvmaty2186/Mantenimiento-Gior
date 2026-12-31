import { StyleSheet, View } from 'react-native';
import {
  LIMITES_FORMULARIO, TEXTO_URGENCIA_TAREA, URGENCIAS_TAREA, nuevoId,
  type EquipoRelevado, type TareaRelevada, type ValorCampo,
} from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { colores, espacio, letra } from '@/theme';
import { Opcion } from './grupo';

/** Equipos del local y especialidades, para las preguntas de recorrida (ADR 114). */
export interface DatosRelevamiento {
  equipos: Array<{ id: string; nombre: string; codigo: string }>;
  especialidades: Array<{ id: string; nombre: string }>;
}

const reemplazar = (t: string, n: number) => t.replaceAll('{n}', String(n));

/** Tareas a programar: cada una se vuelve un ticket del local al enviar. */
export function Tareas({
  valor, max, especialidades, alCambiar,
}: {
  valor: ValorCampo | undefined;
  max: number;
  especialidades: DatosRelevamiento['especialidades'];
  alCambiar: (v: ValorCampo | undefined) => void;
}) {
  const tareas = Array.isArray(valor) ? (valor as TareaRelevada[]) : [];
  const cambiar = (i: number, x: Partial<TareaRelevada>) => alCambiar(tareas.map((t, j) => (j === i ? { ...t, ...x } : t)));
  return (
    <View style={estilos.lista}>
      {tareas.length === 0 ? <Text style={estilos.nota}>{textos.mensajes.sinTareas}</Text> : null}
      {tareas.map((t, i) => (
        <View key={t.id} style={estilos.caja}>
          <Text style={estilos.titulo}>{reemplazar(textos.etiquetas.tareaN, i + 1)}</Text>
          <Campo
            etiqueta={textos.etiquetas.queHayQueHacer}
            value={t.descripcion}
            multiline
            maxLength={LIMITES_FORMULARIO.textoTarea}
            onChangeText={(d) => cambiar(i, { descripcion: d })}
          />
          <Text style={estilos.subtitulo}>{textos.etiquetas.especialidad}</Text>
          <View style={estilos.opciones}>
            <Opcion enLinea tipo="radio" marcada={t.especialidad_id === null} onPress={() => cambiar(i, { especialidad_id: null })}>
              {textos.etiquetas.sinEspecialidad}
            </Opcion>
            {especialidades.map((e) => (
              <Opcion key={e.id} enLinea tipo="radio" marcada={t.especialidad_id === e.id} onPress={() => cambiar(i, { especialidad_id: e.id })}>
                {e.nombre}
              </Opcion>
            ))}
          </View>
          <Text style={estilos.subtitulo}>{textos.etiquetas.urgenciaTarea}</Text>
          <View style={estilos.opciones}>
            {URGENCIAS_TAREA.map((u) => (
              <Opcion key={u} enLinea tipo="radio" marcada={t.urgencia === u} onPress={() => cambiar(i, { urgencia: u })}>
                {TEXTO_URGENCIA_TAREA[u]}
              </Opcion>
            ))}
          </View>
          <Boton variante="secundario" onPress={() => alCambiar(tareas.length > 1 ? tareas.filter((_, j) => j !== i) : undefined)}>
            {textos.botones.quitar}
          </Boton>
        </View>
      ))}
      {tareas.length < max ? (
        <Boton
          variante="secundario"
          onPress={() => alCambiar([...tareas, { id: nuevoId('t'), descripcion: '', especialidad_id: null, urgencia: 'media' }])}
        >
          {textos.botones.agregarTarea}
        </Boton>
      ) : (
        <Text style={estilos.nota}>{reemplazar(textos.mensajes.maxTareas, max)}</Text>
      )}
    </View>
  );
}

/** Equipos del local que no funcionan: se eligen de la lista y se cuenta qué les pasa. */
export function EquiposLocal({
  valor, equipos, alCambiar,
}: {
  valor: ValorCampo | undefined;
  equipos: DatosRelevamiento['equipos'];
  alCambiar: (v: ValorCampo | undefined) => void;
}) {
  const elegidos = Array.isArray(valor) ? (valor as EquipoRelevado[]) : [];
  return (
    <View style={estilos.lista}>
      {equipos.length === 0 ? <Text style={estilos.nota}>{textos.mensajes.localSinEquipos}</Text> : null}
      {equipos.map((e) => {
        const elegido = elegidos.find((x) => x.equipo_id === e.id);
        const nombre = `${e.nombre} (${e.codigo})`;
        return (
          <View key={e.id} style={elegido ? estilos.caja : null}>
            <Opcion
                tipo="checkbox"
                marcada={Boolean(elegido)}
                peligro
                onPress={() => {
                  const otros = elegidos.filter((x) => x.equipo_id !== e.id);
                  alCambiar(elegido ? (otros.length ? otros : undefined) : [...elegidos, { equipo_id: e.id, nombre: e.nombre }]);
                }}
              >
                {nombre}
              </Opcion>
            {elegido ? (
              <Campo
                etiqueta={textos.etiquetas.queLePasa}
                opcional
                value={elegido.detalle ?? ''}
                maxLength={LIMITES_FORMULARIO.detalleEquipo}
                onChangeText={(d) => alCambiar(elegidos.map((x) => (x.equipo_id === e.id ? { ...x, detalle: d } : x)))}
              />
            ) : null}
          </View>
        );
      })}
      <Text style={estilos.nota}>{textos.mensajes.cargarEquipoEnPanel}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  lista: { gap: espacio.m },
  caja: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, padding: espacio.m, gap: espacio.s },
  titulo: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  subtitulo: { fontSize: letra.base, fontWeight: '600', color: colores.texto },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: espacio.l },
  nota: { fontSize: letra.chica, color: colores.texto2 },
});
