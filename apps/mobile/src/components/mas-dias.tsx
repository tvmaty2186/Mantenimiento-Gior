import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { textos } from '@gior/ui/textos';
import { Text } from '@/components/texto';
import { Aviso } from '@/components/aviso';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { HojaInferior } from '@/components/hoja-inferior';
import { pedirMasDias, type HerramientaACargo } from '@/lib/materiales';
import { ALTO_PRINCIPAL, colores, espacio, letra } from '@/theme';
import { esSinConexion, mensajeError } from '@/utils/errores';
import { DIAS_DE_MAS, diaConAnio, sumarPlazo } from '@/utils/materiales';

/** Pedirle al pañol más días para una herramienta prestada (ADR 193): se elige cuántos y queda dicho hasta qué día. */
export function MasDias({ herramienta: h, alCerrar, alPedir }: { herramienta: HerramientaACargo; alCerrar: () => void; alPedir: () => void }) {
  const [dias, setDias] = useState<number | null>(null);
  const [motivo, setMotivo] = useState(h.pideMotivo ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pedir() {
    if (dias === null) {
      setError(textos.tecnicos.masDiasElegi);
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await pedirMasDias(h.id, sumarPlazo(h.devolverAntes!, dias), motivo);
      alPedir();
    } catch (e) {
      setError(esSinConexion(e) ? textos.tecnicos.masDiasSinSenal : mensajeError(e));
      setEnviando(false);
    }
  }

  return (
    <HojaInferior
      visible
      titulo={h.nombre}
      alCerrar={alCerrar}
      abajo={
        <>
          {error ? <Aviso tono="peligro">{error}</Aviso> : null}
          <Boton grande cargando={enviando} onPress={() => void pedir()}>{textos.tecnicos.pedirMasDias}</Boton>
        </>
      }
    >
      <Text style={estilos.pregunta}>{textos.tecnicos.masDiasTitulo}</Text>
      <View accessibilityRole="radiogroup" style={estilos.opciones}>
        {DIAS_DE_MAS.map((n) => {
          const elegida = dias === n;
          const cuantos = n === 1 ? textos.tecnicos.masDiasDia : textos.tecnicos.masDiasDias.replace('{n}', String(n));
          const dia = diaConAnio(sumarPlazo(h.devolverAntes!, n));
          return (
            <Pressable
              key={n}
              accessibilityRole="radio"
              accessibilityState={{ checked: elegida }}
              accessibilityLabel={`${cuantos}, ${dia}`}
              onPress={() => {
                setDias(n);
                setError(null);
              }}
              style={[estilos.opcion, elegida && estilos.elegida]}
            >
              <MaterialIcons name={elegida ? 'radio-button-checked' : 'radio-button-unchecked'} size={24} color={elegida ? colores.marca : colores.bordeCampo} />
              <Text style={estilos.cuantos}>{cuantos}</Text>
              <Text style={estilos.dia}>{dia}</Text>
            </Pressable>
          );
        })}
      </View>
      <Campo etiqueta={textos.tecnicos.masDiasMotivo} opcional value={motivo} onChangeText={setMotivo} maxLength={200} />
    </HojaInferior>
  );
}

const estilos = StyleSheet.create({
  pregunta: { fontSize: letra.base, fontWeight: '700', color: colores.texto },
  opciones: { gap: espacio.m },
  opcion: { minHeight: ALTO_PRINCIPAL, flexDirection: 'row', alignItems: 'center', gap: espacio.m, borderWidth: 2, borderColor: colores.borde, borderRadius: 8, paddingHorizontal: espacio.l },
  elegida: { borderColor: colores.marca, backgroundColor: colores.marcaSuave },
  cuantos: { flex: 1, fontSize: letra.base, fontWeight: '600', color: colores.texto },
  dia: { fontSize: letra.base, color: colores.texto },
});
