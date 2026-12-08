import { diasEntre, sumarDias, type FechaISO } from './fechas';

export type EstadoGarantia = 'vigente' | 'por_vencer' | 'vencida' | 'sin_garantia';

/** Una garantía está "por vencer" cuando faltan menos de este número de días. */
export const DIAS_POR_VENCER = 30;
/** iOS conserva como máximo 64 notificaciones locales pendientes. */
export const MAX_AVISOS = 50;
export const HORA_AVISO = 9;

/**
 * El estado se calcula, nunca se guarda. `hoy` siempre se inyecta.
 * Si vence hoy sigue vigente (y por vencer); desde mañana está vencida.
 */
export function estadoGarantia(vence: FechaISO | null, hoy: FechaISO): EstadoGarantia {
  if (!vence) return 'sin_garantia';
  const dias = diasEntre(hoy, vence);
  if (dias < 0) return 'vencida';
  if (dias < DIAS_POR_VENCER) return 'por_vencer';
  return 'vigente';
}

export function diasRestantes(vence: FechaISO, hoy: FechaISO): number {
  return diasEntre(hoy, vence);
}

/** Rango [desde, hasta] de fechas de vencimiento que cuentan como "por vencer". Sirve para filtrar en SQL. */
export function rangoPorVencer(hoy: FechaISO): { desde: FechaISO; hasta: FechaISO } {
  return { desde: hoy, hasta: sumarDias(hoy, DIAS_POR_VENCER - 1) };
}

export interface AvisoPlaneado {
  objetoId: string;
  nombre: string;
  vence: FechaISO;
  /** Día en que debe dispararse el aviso. Si ya pasó, es hoy. */
  fechaAviso: FechaISO;
}

/**
 * Plan de avisos: uno por garantía no vencida, 30 días antes del vencimiento
 * (o hoy si ya está dentro de ese plazo), ordenados por cercanía y con tope.
 */
export function planAvisos(
  objetos: readonly { id: string; nombre: string; garantia_vence: FechaISO | null }[],
  hoy: FechaISO,
  max: number = MAX_AVISOS,
): AvisoPlaneado[] {
  return objetos
    .filter((o): o is { id: string; nombre: string; garantia_vence: FechaISO } =>
      !!o.garantia_vence && o.garantia_vence >= hoy)
    .sort((a, b) => a.garantia_vence.localeCompare(b.garantia_vence))
    .slice(0, max)
    .map((o) => {
      const ideal = sumarDias(o.garantia_vence, -DIAS_POR_VENCER);
      return { objetoId: o.id, nombre: o.nombre, vence: o.garantia_vence, fechaAviso: ideal < hoy ? hoy : ideal };
    });
}
