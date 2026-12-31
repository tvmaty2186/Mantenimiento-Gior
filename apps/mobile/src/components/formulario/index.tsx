import { useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  esNoConforme, evaluarCondiciones,
  type Campo as CampoFormulario, type DefinicionFormulario, type EstadoItemChecklist, type ValorCampo, type Valores,
} from '@gior/shared';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Campo } from '@/components/campo';
import { Insignia } from '@/components/insignia';
import { HojaInferior } from '@/components/hoja-inferior';
import { ALTO_TACTIL, colores, espacio, letra } from '@/theme';
import { EntradaFecha } from './fecha';
import { Firma } from './firma';
import { Adjuntos } from './fotos';
import { Grupo, Opcion } from './grupo';
import { EscanearQr } from './qr';
import { Ubicacion } from './ubicacion';
import { EquiposLocal, Tareas, type DatosRelevamiento } from './relevamiento';
import { leerNumero } from '@/utils/numeros';
import { filtrarOpciones } from '@/utils/opciones';

/**
 * Dónde se suben las fotos, firmas y archivos: a la OT (ADR 043). Con `relevamiento`, los equipos del local y
 * las especialidades para las preguntas de recorrida (ADR 114).
 */
export interface ContextoAdjuntos { empresaId: string; otId: string; relevamiento?: DatosRelevamiento }

/**
 * Dibuja el formulario a partir de su definición con las MISMAS reglas que el panel (@gior/shared, ADR 013):
 * condiciones en cada cambio, los campos ocultos no se muestran.
 */
export function VistaFormulario({
  definicion, valores, errores, alCambiar, contexto, alError,
}: {
  definicion: DefinicionFormulario;
  valores: Valores;
  errores: Record<string, string>;
  alCambiar: (campoId: string, valor: ValorCampo | undefined) => void;
  contexto: ContextoAdjuntos;
  alError: (m: string | null) => void;
}) {
  const estado = evaluarCondiciones(definicion, valores);
  return (
    <View style={estilos.formulario}>
      {definicion.secciones.map((s) => {
        const visibles = s.campos.filter((c) => estado.get(c.id)?.visible);
        if (visibles.length === 0) return null;
        return (
          <View key={s.id} style={estilos.seccion}>
            <Text accessibilityRole="header" style={estilos.tituloSeccion}>{s.titulo}</Text>
            {visibles.map((c) => (
              <Pregunta
                key={c.id}
                campo={c}
                valor={valores[c.id] ?? undefined}
                error={errores[c.id]}
                obligatorio={estado.get(c.id)?.obligatorio ?? false}
                alCambiar={(v) => alCambiar(c.id, v)}
                contexto={contexto}
                alError={alError}
              />
            ))}
          </View>
        );
      })}
    </View>
  );
}

/** Número: se guarda el texto tal cual se escribe (con coma) y se pasa el número al formulario. */
function EntradaNumero({
  valor, alCambiar, ...comun
}: {
  valor: ValorCampo | undefined;
  alCambiar: (v: ValorCampo | undefined) => void;
  etiqueta: string;
  ayuda?: string | undefined;
  error?: string | undefined;
  opcional: boolean;
}) {
  const [texto, setTexto] = useState(typeof valor === 'number' ? String(valor).replace('.', ',') : '');
  return (
    <Campo
      {...comun}
      value={texto}
      keyboardType="decimal-pad"
      onChangeText={(t) => {
        setTexto(t);
        alCambiar(leerNumero(t));
      }}
    />
  );
}

/** Hasta esta cantidad de opciones, la lista va en fichas a la vista (ADR 180); con más, se abre con su buscador. */
const MAX_FICHAS = 5;

/** Ficha tocable de 48: elegida con fondo de color y ✓ (también el checklist: Bien en verde, Mal en rojo). */
function Ficha({ texto, elegida, color = colores.marca, onPress }: { texto: string; elegida: boolean; color?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: elegida }}
      accessibilityLabel={texto}
      onPress={onPress}
      style={[estilos.ficha, { borderColor: elegida ? color : colores.bordeCampo }, elegida && { backgroundColor: color }]}
    >
      {elegida ? <Ionicons name="checkmark" size={20} color={colores.sobreMarca} /> : null}
      <Text numberOfLines={1} style={[estilos.textoFicha, elegida && { color: colores.sobreMarca, fontWeight: '700' }]}>
        {texto}
      </Text>
    </Pressable>
  );
}

/**
 * "Lista desplegable" del formulario (ADR 171 y 180): con pocas opciones, fichas en una fila; con muchas, un campo
 * con la elegida que abre la lista en una hoja de abajo, con Buscar arriba (toda lista desplegable tiene buscador).
 */
function ListaConBuscar({
  etiqueta, opciones, valor, alCambiar,
}: { etiqueta: string; opciones: Array<{ id: string; texto: string }>; valor: ValorCampo | undefined; alCambiar: (v: ValorCampo | undefined) => void }) {
  const [buscado, setBuscado] = useState('');
  const [abierta, setAbierta] = useState(false);
  if (opciones.length <= MAX_FICHAS) {
    return (
      <View style={estilos.fichas}>
        {opciones.map((o) => (
          <Ficha key={o.id} texto={o.texto} elegida={valor === o.id} onPress={() => alCambiar(valor === o.id ? undefined : o.id)} />
        ))}
      </View>
    );
  }
  const elegida = opciones.find((o) => o.id === valor);
  const visibles = filtrarOpciones(opciones, buscado, typeof valor === 'string' ? valor : null);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${elegida?.texto ?? textos.tecnicos.elegir}`}
        onPress={() => setAbierta(true)}
        style={estilos.desplegable}
      >
        <Text numberOfLines={1} style={[estilos.textoDesplegable, !elegida && { color: colores.texto2 }]}>
          {elegida?.texto ?? textos.tecnicos.elegir}
        </Text>
        <Ionicons name="chevron-down" size={24} color={colores.texto} />
      </Pressable>
      <HojaInferior visible={abierta} titulo={etiqueta} alCerrar={() => setAbierta(false)}>
        <Campo etiqueta={textos.etiquetas.buscar} value={buscado} onChangeText={setBuscado} autoCorrect={false} />
        {visibles.map((o) => (
          <Opcion
            key={o.id}
            tipo="radio"
            marcada={valor === o.id}
            onPress={() => {
              alCambiar(o.id);
              setAbierta(false);
              setBuscado('');
            }}
          >
            {o.texto}
          </Opcion>
        ))}
        {visibles.length === 0 ? <Text style={estilos.nota}>{textos.mensajes.sinOpciones}</Text> : null}
      </HojaInferior>
    </>
  );
}

function Pregunta({
  campo: c, valor, error, obligatorio, alCambiar, contexto, alError,
}: {
  campo: CampoFormulario;
  valor: ValorCampo | undefined;
  error: string | undefined;
  obligatorio: boolean;
  alCambiar: (v: ValorCampo | undefined) => void;
  contexto: ContextoAdjuntos;
  alError: (m: string | null) => void;
}) {
  const comun = { etiqueta: c.etiqueta, error, opcional: !obligatorio, ayuda: c.ayuda };
  const texto = typeof valor === 'string' ? valor : typeof valor === 'number' ? String(valor).replace('.', ',') : '';

  switch (c.tipo) {
    case 'texto_corto':
    case 'texto_largo':
      return (
        <Campo
          {...comun}
          value={texto}
          maxLength={c.config.max_largo}
          multiline={c.tipo === 'texto_largo'}
          onChangeText={(t) => alCambiar(t || undefined)}
        />
      );
    case 'numero':
    case 'medicion': {
      const unidad = c.config.unidad;
      let ayuda = c.ayuda;
      if (c.tipo === 'medicion') {
        const { min_ok, max_ok } = c.config;
        const rango = min_ok !== undefined && max_ok !== undefined ? `Aceptable: de ${min_ok} a ${max_ok} ${unidad}.`
          : min_ok !== undefined ? `Aceptable: desde ${min_ok} ${unidad}.`
            : max_ok !== undefined ? `Aceptable: hasta ${max_ok} ${unidad}.` : undefined;
        ayuda = [c.ayuda, rango].filter(Boolean).join(' ') || undefined;
      }
      return (
        <View style={{ gap: espacio.s }}>
          <EntradaNumero
            {...comun}
            ayuda={ayuda}
            etiqueta={unidad ? `${c.etiqueta} (${unidad})` : c.etiqueta}
            valor={valor}
            alCambiar={alCambiar}
          />
          {esNoConforme(c, valor) ? <Insignia tono="alerta" texto={textos.estados.fueraDeRango} /> : null}
        </View>
      );
    }
    case 'escala':
      return (
        <Grupo {...comun}>
          <View style={estilos.escala}>
            {Array.from({ length: c.config.max }, (_, i) => i + 1).map((n) => (
              <Pressable
                key={n}
                accessibilityRole="radio"
                accessibilityState={{ checked: valor === n }}
                accessibilityLabel={String(n)}
                onPress={() => alCambiar(n)}
                style={[estilos.punto, valor === n && estilos.puntoElegido]}
              >
                <Text style={[estilos.textoPunto, valor === n && { color: colores.sobreMarca }]}>{n}</Text>
              </Pressable>
            ))}
          </View>
          {c.config.etiqueta_min || c.config.etiqueta_max ? (
            <Text style={estilos.nota}>{`1: ${c.config.etiqueta_min ?? '—'} · ${c.config.max}: ${c.config.etiqueta_max ?? '—'}`}</Text>
          ) : null}
        </Grupo>
      );
    case 'fecha':
    case 'hora':
    case 'fecha_hora':
      return <EntradaFecha tipo={c.tipo} valor={valor} alCambiar={alCambiar} {...comun} />;
    case 'lista':
      return (
        <Grupo {...comun}>
          <ListaConBuscar etiqueta={c.etiqueta} opciones={c.config.opciones} valor={valor} alCambiar={alCambiar} />
        </Grupo>
      );
    case 'opcion_unica':
      return (
        <Grupo {...comun}>
          {c.config.opciones.map((o) => (
            <Opcion key={o.id} tipo="radio" marcada={valor === o.id} onPress={() => alCambiar(o.id)}>{o.texto}</Opcion>
          ))}
        </Grupo>
      );
    case 'opcion_multiple': {
      const elegidas = Array.isArray(valor) ? (valor as string[]) : [];
      return (
        <Grupo {...comun}>
          {c.config.opciones.map((o) => {
            const m = elegidas.includes(o.id);
            return (
              <Opcion key={o.id} tipo="checkbox" marcada={m} onPress={() => alCambiar(m ? elegidas.filter((x) => x !== o.id) : [...elegidas, o.id])}>
                {o.texto}
              </Opcion>
            );
          })}
        </Grupo>
      );
    }
    case 'si_no':
      return (
        <Grupo {...comun}>
          <Opcion tipo="radio" marcada={valor === true} onPress={() => alCambiar(true)}>{textos.botones.si}</Opcion>
          <Opcion tipo="radio" marcada={valor === false} onPress={() => alCambiar(false)}>{textos.botones.no}</Opcion>
        </Grupo>
      );
    case 'checklist': {
      const resp = (valor && typeof valor === 'object' && !Array.isArray(valor) ? valor : {}) as Record<string, EstadoItemChecklist>;
      const estados: Array<[EstadoItemChecklist, string]> = [
        ['ok', textos.etiquetas.bien],
        ['no_ok', textos.etiquetas.mal],
        ...(c.config.permitir_na ? ([['na', textos.etiquetas.noAplica]] as Array<[EstadoItemChecklist, string]>) : []),
      ];
      return (
        <Grupo {...comun}>
          {c.config.items.map((i) => (
            <View key={i.id} style={estilos.item}>
              <Text style={estilos.textoItem}>{i.texto}</Text>
              {/* Fichas grandes: Bien en verde, Mal en rojo, No aplica en gris (ADR 180) */}
              <View style={estilos.estadosItem}>
                {estados.map(([e, t]) => (
                  <Ficha
                    key={e}
                    texto={t}
                    elegida={resp[i.id] === e}
                    color={e === 'ok' ? colores.exito : e === 'no_ok' ? colores.peligro : colores.neutro}
                    onPress={() => alCambiar({ ...resp, [i.id]: e })}
                  />
                ))}
              </View>
            </View>
          ))}
        </Grupo>
      );
    }
    case 'tareas_hechas': {
      const hechas = Array.isArray(valor) ? (valor as string[]) : [];
      const total = c.config.items.length;
      return (
        <Grupo {...comun}>
          <Text style={[estilos.cuenta, hechas.length === total && { color: colores.exito }]}>
            {textos.etiquetas.tareasHechas.replace('{n}', String(hechas.length)).replace('{total}', String(total))}
          </Text>
          <View style={estilos.tareas}>
            {c.config.items.map((i, n) => {
              const hecha = hechas.includes(i.id);
              return (
                <Pressable
                  key={i.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: hecha }}
                  accessibilityLabel={`${n + 1}. ${i.texto}`}
                  onPress={() => alCambiar(hecha ? hechas.filter((x) => x !== i.id) : [...hechas, i.id])}
                  style={[estilos.tarea, n > 0 && estilos.tareaSeparada, hecha && { backgroundColor: colores.exitoSuave }]}
                >
                  <Ionicons name={hecha ? 'checkbox' : 'square-outline'} size={28} color={hecha ? colores.exito : colores.bordeCampo} />
                  <Text style={[estilos.textoTarea, hecha && { fontWeight: '600' }]}>{`${n + 1}. ${i.texto}`}</Text>
                </Pressable>
              );
            })}
          </View>
        </Grupo>
      );
    }
    case 'imagen':
      return (
        <Grupo {...comun}>
          <Adjuntos tipo="imagen" valor={valor} alCambiar={alCambiar} max={c.config.max} origen={c.config.origen} contexto={contexto} alError={alError} />
        </Grupo>
      );
    case 'archivo':
      return (
        <Grupo {...comun}>
          <Adjuntos tipo="archivo" valor={valor} alCambiar={alCambiar} max={c.config.max} extensiones={c.config.extensiones} contexto={contexto} alError={alError} />
        </Grupo>
      );
    case 'firma':
      return (
        <Grupo {...comun}>
          <Firma valor={valor} alCambiar={alCambiar} contexto={contexto} alError={alError} />
        </Grupo>
      );
    case 'ubicacion':
      return (
        <Grupo {...comun}>
          <Ubicacion valor={valor} alCambiar={alCambiar} alError={alError} />
        </Grupo>
      );
    case 'qr_equipo':
      return (
        <Grupo {...comun}>
          <EscanearQr valor={valor} alCambiar={alCambiar} alError={alError} />
        </Grupo>
      );
    case 'tareas':
      return (
        <Grupo {...comun} ayuda={c.ayuda ?? textos.ayudas.tareasAlEnviar}>
          <Tareas valor={valor} max={c.config.max} especialidades={contexto.relevamiento?.especialidades ?? []} alCambiar={alCambiar} />
        </Grupo>
      );
    case 'equipos_local':
      return (
        <Grupo {...comun}>
          <EquiposLocal valor={valor} equipos={contexto.relevamiento?.equipos ?? []} alCambiar={alCambiar} />
        </Grupo>
      );
  }
}

const estilos = StyleSheet.create({
  formulario: { gap: espacio.xl },
  seccion: { gap: espacio.l },
  tituloSeccion: { fontSize: letra.grande, fontWeight: '700', color: colores.texto, borderBottomWidth: 1, borderColor: colores.borde, paddingBottom: espacio.s },
  escala: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
  punto: { width: ALTO_TACTIL, height: ALTO_TACTIL, borderRadius: 8, borderWidth: 1, borderColor: colores.bordeCampo, alignItems: 'center', justifyContent: 'center' },
  puntoElegido: { backgroundColor: colores.marca, borderColor: colores.marca },
  textoPunto: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  nota: { fontSize: letra.chica, color: colores.texto2 },
  item: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, paddingHorizontal: espacio.m, paddingTop: espacio.m, paddingBottom: espacio.s },
  textoItem: { fontSize: letra.base, color: colores.texto, fontWeight: '600' },
  cuenta: { fontSize: letra.chica, fontWeight: '600', color: colores.texto2 },
  tareas: { borderWidth: 1, borderColor: colores.borde, borderRadius: 8, overflow: 'hidden' },
  tarea: { minHeight: ALTO_TACTIL + 8, flexDirection: 'row', alignItems: 'center', gap: espacio.m, paddingHorizontal: espacio.m, paddingVertical: espacio.s },
  tareaSeparada: { borderTopWidth: 1, borderColor: colores.borde },
  textoTarea: { flex: 1, fontSize: letra.base, color: colores.texto },
  estadosItem: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m, marginTop: espacio.m, marginBottom: espacio.s },
  fichas: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio.m },
  ficha: { minHeight: ALTO_TACTIL, flexDirection: 'row', alignItems: 'center', gap: espacio.s, paddingHorizontal: espacio.l, borderRadius: 999, borderWidth: 2, backgroundColor: colores.fondo },
  textoFicha: { fontSize: letra.base, color: colores.texto, fontWeight: '600' },
  desplegable: { minHeight: ALTO_TACTIL, flexDirection: 'row', alignItems: 'center', gap: espacio.m, paddingHorizontal: espacio.m, borderWidth: 1, borderColor: colores.bordeCampo, borderRadius: 4 },
  textoDesplegable: { flex: 1, fontSize: letra.base, color: colores.texto },
});
