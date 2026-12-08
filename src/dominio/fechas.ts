/** Fechas como texto 'YYYY-MM-DD' en hora local: se comparan como cadenas y no dependen de la zona horaria. */
export type FechaISO = string;

const DIA_MS = 86_400_000;

export function aISO(d: Date): FechaISO {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dia}`;
}

export function hoyLocal(ahora: Date = new Date()): FechaISO {
  return aISO(ahora);
}

export function esFechaValida(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return aISO(aFecha(s)) === s;
}

/** Medianoche local del día indicado. */
export function aFecha(s: FechaISO): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function sumarDias(s: FechaISO, dias: number): FechaISO {
  const f = aFecha(s);
  return aISO(new Date(f.getFullYear(), f.getMonth(), f.getDate() + dias));
}

export function sumarAnios(s: FechaISO, anios: number): FechaISO {
  const f = aFecha(s);
  return aISO(new Date(f.getFullYear() + anios, f.getMonth(), f.getDate()));
}

/** Días completos de `desde` a `hasta`. Negativo si `hasta` ya pasó. */
export function diasEntre(desde: FechaISO, hasta: FechaISO): number {
  return Math.round((aFecha(hasta).getTime() - aFecha(desde).getTime()) / DIA_MS);
}
