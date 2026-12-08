import type { ComponentProps } from 'react';
import type { Feather } from '@expo/vector-icons';

import { aFecha, type FechaISO } from '@/dominio/fechas';
import { diasRestantes, estadoGarantia, type EstadoGarantia } from '@/dominio/garantia';
import type { CategoriaAdjunto, TipoUbicacion } from '@/dominio/tipos';

export type NombreIcono = ComponentProps<typeof Feather>['name'];

export const CATEGORIAS: readonly { nombre: string; icono: NombreIcono }[] = [
  { nombre: 'Electrodomésticos', icono: 'zap' },
  { nombre: 'Electrónica', icono: 'monitor' },
  { nombre: 'Herramientas', icono: 'tool' },
  { nombre: 'Muebles', icono: 'layout' },
  { nombre: 'Deportes', icono: 'activity' },
  { nombre: 'Otro', icono: 'tag' },
];
export function indiceCategoria(nombre: string | null): number {
  const i = CATEGORIAS.findIndex((c) => c.nombre === nombre);
  return i < 0 ? CATEGORIAS.length - 1 : i;
}

export const TIPOS_UBICACION: Record<TipoUbicacion, { nombre: string; icono: NombreIcono }> = {
  cuarto: { nombre: 'Cuarto', icono: 'home' },
  mueble: { nombre: 'Mueble', icono: 'server' },
  caja: { nombre: 'Caja', icono: 'box' },
  otro: { nombre: 'Otro', icono: 'tag' },
};

export const CATEGORIAS_ADJUNTO: Record<CategoriaAdjunto, string> = {
  manual: 'Manual', garantia: 'Garantía', factura: 'Factura', enlace: 'Enlace', otro: 'Otro',
};

export const ESTADOS_GARANTIA: Record<EstadoGarantia, string> = {
  vigente: 'Vigente', por_vencer: 'Por vencer', vencida: 'Vencida', sin_garantia: 'Sin garantía',
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function fechaCorta(s: FechaISO): string {
  const d = aFecha(s);
  return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
}
export function fechaLarga(s: FechaISO): string {
  const d = aFecha(s);
  return `${d.getDate()} de ${MESES_LARGOS[d.getMonth()]} de ${d.getFullYear()}`;
}

export function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

export function tamano(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface InfoGarantia {
  estado: EstadoGarantia;
  dias: number | null;
  texto: string;
  icono: NombreIcono;
}

export function infoGarantia(vence: FechaISO | null, hoy: FechaISO): InfoGarantia {
  const estado = estadoGarantia(vence, hoy);
  if (!vence || estado === 'sin_garantia') return { estado, dias: null, texto: 'Sin garantía', icono: 'shield' };
  const dias = diasRestantes(vence, hoy);
  if (estado === 'vencida') return { estado, dias, icono: 'alert-triangle', texto: dias === -1 ? 'Venció ayer' : `Venció hace ${-dias} días` };
  if (estado === 'por_vencer') {
    return { estado, dias, icono: 'clock', texto: dias === 0 ? 'Vence hoy' : dias === 1 ? 'Vence mañana' : `Vence en ${dias} días` };
  }
  return { estado, dias, icono: 'shield', texto: 'Garantía vigente' };
}

export function tiempoRestante(dias: number): string {
  return dias >= 60 ? `Quedan ${Math.floor(dias / 30.4)} meses` : `Quedan ${dias} días`;
}
