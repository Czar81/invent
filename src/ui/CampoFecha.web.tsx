import { createElement } from 'react';

import type { FechaISO } from '@/dominio/fechas';

import { Campo } from './componentes';
import { useTema } from './tema';

/** Vista previa web: el selector nativo de fechas del navegador. */
export function CampoFecha({ etiqueta, valor, onCambiar, error }: { etiqueta: string; valor: FechaISO | null; onCambiar: (v: FechaISO | null) => void; error?: string | null }) {
  const t = useTema();
  return (
    <Campo etiqueta={etiqueta} error={error}>
      {createElement('input', {
        type: 'date',
        value: valor ?? '',
        'aria-label': etiqueta,
        onChange: (ev: { target: { value: string } }) => onCambiar(ev.target.value || null),
        style: {
          minHeight: 48, borderWidth: 1.5, borderStyle: 'solid', borderColor: error ? t.mal : t.linea, borderRadius: 12, padding: '0 14px',
          fontSize: 16, fontFamily: 'inherit', backgroundColor: t.tarjeta, color: t.tinta, boxSizing: 'border-box', width: '100%',
        },
      })}
    </Campo>
  );
}
