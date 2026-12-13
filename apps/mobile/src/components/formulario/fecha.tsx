import { useState } from 'react';
import { Platform } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { textos } from '@gior/ui/textos';
import { Boton } from '@/components/boton';
import { Campo } from '@/components/campo';
import { FORMATO_FECHA, latinoAValor, mascaraFecha, valorALatino } from '@gior/shared';
import { aValor, desdeValor, mostrarValor, type TipoFecha } from '@/utils/fechas';

/** Fecha, hora o fecha y hora con el selector del celular (24 h). En la web se escribe dd/mm/aaaa y hh:mm (ADR 082). */
export function EntradaFecha({
  tipo, valor, alCambiar, etiqueta, ayuda, error, opcional,
}: {
  tipo: TipoFecha;
  valor: unknown;
  alCambiar: (v: string | undefined) => void;
  etiqueta: string;
  ayuda?: string | undefined;
  error?: string | undefined;
  opcional: boolean;
}) {
  const [paso, setPaso] = useState<'date' | 'time' | null>(null);
  const [parcial, setParcial] = useState<Date | null>(null);
  const [escrito, setEscrito] = useState(() => valorALatino(typeof valor === 'string' ? valor : '', tipo));

  if (Platform.OS === 'web') {
    return (
      <Campo
        etiqueta={etiqueta}
        ayuda={ayuda}
        error={error}
        opcional={opcional}
        value={escrito}
        onChangeText={(t) => {
          const m = mascaraFecha(t, tipo);
          setEscrito(m);
          const v = latinoAValor(m, tipo);
          alCambiar(v === null ? undefined : (v ?? m));
        }}
        keyboardType="numeric"
        placeholder={FORMATO_FECHA[tipo]}
      />
    );
  }

  const alElegir = (e: DateTimePickerEvent, d?: Date) => {
    const modo = paso;
    setPaso(null);
    if (e.type !== 'set' || !d) return;
    if (tipo === 'fecha_hora' && modo === 'date') {
      // Android: primero el día, después la hora.
      setParcial(d);
      setPaso('time');
      return;
    }
    const final = new Date(parcial ?? d);
    if (tipo !== 'fecha') final.setHours(d.getHours(), d.getMinutes(), 0, 0);
    setParcial(null);
    alCambiar(aValor(final, tipo));
  };

  const texto = mostrarValor(valor, tipo);
  return (
    <>
      <Campo etiqueta={etiqueta} ayuda={ayuda} error={error} opcional={opcional} value={texto} editable={false} />
      <Boton variante="secundario" onPress={() => setPaso(tipo === 'hora' ? 'time' : 'date')}>
        {tipo === 'hora' ? textos.botones.elegirHora : textos.botones.elegirFecha}
      </Boton>
      {paso ? (
        <DateTimePicker
          value={parcial ?? desdeValor(valor, tipo)}
          mode={paso}
          is24Hour
          onChange={alElegir}
        />
      ) : null}
    </>
  );
}
