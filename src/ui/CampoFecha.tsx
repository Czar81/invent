import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { aFecha, aISO, hoyLocal, type FechaISO } from '@/dominio/fechas';

import { Boton, Campo, EntradaSelector, Hoja } from './componentes';
import { fechaCorta } from './textos';

/** Campo de fecha con el selector nativo de cada plataforma. */
export function CampoFecha({ etiqueta, valor, onCambiar, error }: { etiqueta: string; valor: FechaISO | null; onCambiar: (v: FechaISO | null) => void; error?: string | null }) {
  const [abierto, setAbierto] = useState(false);
  const fecha = aFecha(valor ?? hoyLocal());

  const abrir = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: fecha, mode: 'date', onChange: (ev, d) => ev.type === 'set' && d && onCambiar(aISO(d)) });
    } else {
      if (!valor) onCambiar(hoyLocal());
      setAbierto(true);
    }
  };

  return (
    <Campo etiqueta={etiqueta} error={error}>
      <EntradaSelector etiqueta={etiqueta} texto={valor ? fechaCorta(valor) : 'Sin fecha'} vacio={!valor} onPress={abrir} />
      {Platform.OS === 'android' && valor ? <Boton titulo="Quitar fecha" variante="texto" style={{ alignSelf: 'flex-start' }} onPress={() => onCambiar(null)} /> : null}
      {Platform.OS === 'ios' ? (
        <Hoja visible={abierto} onCerrar={() => setAbierto(false)} titulo={etiqueta}>
          <DateTimePicker value={fecha} mode="date" display="inline" locale="es-MX" onChange={(_, d) => d && onCambiar(aISO(d))} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Boton titulo="Quitar fecha" variante="contorno" style={{ flex: 1 }} onPress={() => { onCambiar(null); setAbierto(false); }} />
            <Boton titulo="Listo" style={{ flex: 1 }} onPress={() => setAbierto(false)} />
          </View>
        </Hoja>
      ) : null}
    </Campo>
  );
}
