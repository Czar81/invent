const CON_ESQUEMA = /^[a-z][a-z0-9+.-]*:/i;
const HTTP_VALIDA = /^https?:\/\/(localhost|([a-z0-9-]+\.)+[a-z]{2,})(:\d{1,5})?([/?#]\S*)?$/i;

/**
 * Devuelve la URL lista para guardar, o null si no es válida.
 * Solo acepta http y https. Si falta el esquema agrega https://.
 * No usa `new URL()` porque su implementación en React Native es incompleta.
 */
export function validarUrl(entrada: string): string | null {
  let u = entrada.trim();
  if (!u || /\s/.test(u)) return null;
  if (!CON_ESQUEMA.test(u) || /^[^/:]+:\d/.test(u)) u = `https://${u}`;
  return HTTP_VALIDA.test(u) ? u : null;
}
