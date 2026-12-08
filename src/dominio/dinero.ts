/** Convierte "1,299.50" o "1299.5" a centavos enteros. Devuelve null si no es un número válido. */
export function aCentavos(entrada: string): number | null {
  const limpio = entrada.replace(/[$\s,]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(limpio)) return null;
  const [entero, dec = ''] = limpio.split('.');
  return Number(entero) * 100 + Number(dec.padEnd(2, '0'));
}

export function formatoPrecio(centavos: number): string {
  const entero = Math.trunc(centavos / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const dec = centavos % 100;
  return dec ? `$${entero}.${String(dec).padStart(2, '0')}` : `$${entero}`;
}
