import { useColorScheme } from 'react-native';

const claro = {
  fondo: '#E9ECE5', tarjeta: '#F9FAF6', tarjeta2: '#EFF1E9', tinta: '#15202B', tinta2: '#47535F', linea: '#D3D9CD',
  acento: '#F4C20D', sobreAcento: '#15202B', cinta: '#15202B', sobreCinta: '#F6F7F1',
  ok: '#1B6B47', okFondo: '#DAEEE1', aviso: '#7A4E00', avisoFondo: '#FAE7AE', mal: '#A12119', malFondo: '#F7D9D4',
  peligro: '#A12119', velo: 'rgba(8,12,16,0.55)',
  categorias: ['#8A6A00', '#1E4C86', '#8A3516', '#2B6030', '#58327E', '#46515D'],
};
const oscuro: typeof claro = {
  fondo: '#10161C', tarjeta: '#1A222B', tarjeta2: '#222C37', tinta: '#EEF0EA', tinta2: '#A9B4BE', linea: '#2E3946',
  acento: '#F4C20D', sobreAcento: '#15202B', cinta: '#06090C', sobreCinta: '#F1F3EC',
  ok: '#6FD39D', okFondo: '#16382A', aviso: '#F2C45A', avisoFondo: '#3D2F0B', mal: '#FF9B90', malFondo: '#4A1D19',
  peligro: '#C4382E', velo: 'rgba(0,0,0,0.65)',
  categorias: ['#F2C45A', '#8DB6F2', '#F2A184', '#8FD494', '#C7A2EE', '#B3BEC9'],
};

export type Tema = typeof claro;

export function useTema(): Tema {
  return useColorScheme() === 'dark' ? oscuro : claro;
}

/** Mezcla un color con transparencia para fondos suaves: '#RRGGBB' + alfa 0 a 1. */
export function conAlfa(hex: string, alfa: number): string {
  return hex + Math.round(alfa * 255).toString(16).padStart(2, '0');
}
