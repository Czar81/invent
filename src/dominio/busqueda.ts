/** Minúsculas y sin acentos, igual que el tokenizador de FTS5 (unicode61 remove_diacritics 2). */
export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Convierte lo que escribe el usuario en una consulta MATCH de FTS5:
 * cada palabra se busca por prefijo y todas deben aparecer.
 * Quita comillas y operadores para que el texto nunca se interprete como sintaxis de FTS.
 * Devuelve null si no queda nada que buscar.
 */
function palabrasDe(texto: string): string[] {
  return normalizar(texto)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** La misma regla que la consulta FTS, en memoria: cada palabra buscada es prefijo de alguna palabra del nombre. */
export function coincide(nombre: string, texto: string): boolean {
  const palabras = palabrasDe(nombre);
  return palabrasDe(texto).every((b) => palabras.some((p) => p.startsWith(b)));
}

export function consultaFts(texto: string): string | null {
  const palabras = palabrasDe(texto);
  if (!palabras.length) return null;
  return palabras.map((p) => `"${p}"*`).join(' ');
}
