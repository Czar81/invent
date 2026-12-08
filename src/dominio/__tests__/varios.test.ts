import { coincide, consultaFts, normalizar } from '../busqueda';
import { aCentavos, formatoPrecio } from '../dinero';
import { diasEntre, esFechaValida, sumarAnios, sumarDias } from '../fechas';
import { validarUrl } from '../url';

describe('validarUrl', () => {
  it('acepta http y https', () => {
    expect(validarUrl('https://marca.com/manual.pdf')).toBe('https://marca.com/manual.pdf');
    expect(validarUrl('http://soporte.marca.com.mx/a?b=1#c')).toBe('http://soporte.marca.com.mx/a?b=1#c');
  });
  it('agrega https si falta el esquema', () => {
    expect(validarUrl('  marca.com/manual ')).toBe('https://marca.com/manual');
    expect(validarUrl('localhost:3000/x')).toBe('https://localhost:3000/x');
  });
  it('rechaza otros esquemas', () => {
    expect(validarUrl('ftp://marca.com')).toBeNull();
    expect(validarUrl('javascript:alert(1)')).toBeNull();
    expect(validarUrl('mailto:a@marca.com')).toBeNull();
    expect(validarUrl('file:///etc/passwd')).toBeNull();
  });
  it('rechaza texto que no es una dirección', () => {
    expect(validarUrl('')).toBeNull();
    expect(validarUrl('manual')).toBeNull();
    expect(validarUrl('mi manual.com')).toBeNull();
    expect(validarUrl('https://')).toBeNull();
  });
});

describe('búsqueda', () => {
  it('normaliza acentos y mayúsculas', () => {
    expect(normalizar('Café Ñandú')).toBe('cafe nandu');
  });
  it('arma una consulta por prefijo con todas las palabras', () => {
    expect(consultaFts('Lav bos')).toBe('"lav"* "bos"*');
    expect(consultaFts('café')).toBe('"cafe"*');
  });
  it('neutraliza comillas y operadores de FTS', () => {
    expect(consultaFts('tele" OR nombre:*')).toBe('"tele"* "or"* "nombre"*');
    expect(consultaFts('55"')).toBe('"55"*');
  });
  it('sin índice FTS aplica la misma regla en memoria', () => {
    expect(coincide('Cafetera de goteo', 'cafe')).toBe(true);
    expect(coincide('Licuadora Óster', 'OSTER lic')).toBe(true);
    expect(coincide('Cafetera de goteo', 'tera')).toBe(false);
    expect(coincide('Cafetera de goteo', 'cafe xyz')).toBe(false);
    expect(coincide('Cafetera', '  ')).toBe(true);
  });
  it('devuelve null si no hay nada que buscar', () => {
    expect(consultaFts('   ')).toBeNull();
    expect(consultaFts('"*-')).toBeNull();
  });
});

describe('dinero', () => {
  it('convierte a centavos sin errores de punto flotante', () => {
    expect(aCentavos('1299.50')).toBe(129950);
    expect(aCentavos('$12,490')).toBe(1249000);
    expect(aCentavos('0.1')).toBe(10);
    expect(aCentavos('19.99')).toBe(1999);
  });
  it('rechaza lo que no es un precio', () => {
    expect(aCentavos('abc')).toBeNull();
    expect(aCentavos('-5')).toBeNull();
    expect(aCentavos('1.234')).toBeNull();
    expect(aCentavos('')).toBeNull();
  });
  it('da formato con separador de miles', () => {
    expect(formatoPrecio(1249000)).toBe('$12,490');
    expect(formatoPrecio(129950)).toBe('$1,299.50');
    expect(formatoPrecio(5)).toBe('$0.05');
  });
});

describe('fechas', () => {
  it('suma días cruzando meses y años', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2028-03-01', -1)).toBe('2028-02-29');
  });
  it('suma años', () => {
    expect(sumarAnios('2026-11-12', 2)).toBe('2028-11-12');
  });
  it('cuenta días entre fechas', () => {
    expect(diasEntre('2026-11-12', '2026-11-24')).toBe(12);
    expect(diasEntre('2026-11-12', '2026-11-11')).toBe(-1);
  });
  it('valida el formato y que la fecha exista', () => {
    expect(esFechaValida('2026-02-28')).toBe(true);
    expect(esFechaValida('2026-02-30')).toBe(false);
    expect(esFechaValida('12/11/2026')).toBe(false);
  });
});
