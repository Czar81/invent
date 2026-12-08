/**
 * Pruebas de integración de la migración y los repositorios contra SQLite real
 * (node:sqlite, Node 22.5 o superior), con un adaptador mínimo de la API de expo-sqlite.
 */
import type { SQLiteDatabase } from 'expo-sqlite';

import { borrarAdjunto, crearAdjunto, listarAdjuntos } from '../adjuntosRepo';
import { enTransaccion, prepararBD } from '../db';
import { borrarObjeto, espacioUsado, guardarObjeto, listarObjetos, rutasReferenciadas, type DatosObjeto } from '../objetosRepo';
import { borrarUbicacion, crearUbicacion, editarUbicacion, listarUbicaciones } from '../ubicacionesRepo';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite');

function abrir(): SQLiteDatabase {
  const nativa = new DatabaseSync(':memory:');
  const adaptador = {
    execAsync: async (sql: string) => void nativa.exec(sql),
    runAsync: async (sql: string, params: unknown[] = []) => nativa.prepare(sql).run(...params),
    getAllAsync: async (sql: string, params: unknown[] = []) => nativa.prepare(sql).all(...params).map((f: object) => ({ ...f })),
    getFirstAsync: async (sql: string, params: unknown[] = []) => {
      const f = nativa.prepare(sql).get(...params);
      return f ? { ...f } : null;
    },
  };
  return adaptador as unknown as SQLiteDatabase;
}

const HOY = '2026-11-12';
const obj = (id: string, nombre: string, extra: Partial<DatosObjeto> = {}): DatosObjeto => ({
  id, nombre, categoria: null, ubicacion_id: null, fecha_compra: null, precio_centavos: null,
  garantia_vence: null, foto_ruta: null, foto_bytes: 0, notas: null, ...extra,
});

let db: SQLiteDatabase;
beforeEach(async () => {
  db = abrir();
  await prepararBD(db);
  await crearUbicacion(db, { id: 'cocina', nombre: 'Cocina', tipo: 'cuarto', padre_id: null });
  await crearUbicacion(db, { id: 'alacena', nombre: 'Alacena', tipo: 'mueble', padre_id: 'cocina' });
  await crearUbicacion(db, { id: 'caja', nombre: 'Caja 2', tipo: 'caja', padre_id: 'alacena' });
  await crearUbicacion(db, { id: 'sala', nombre: 'Sala', tipo: 'cuarto', padre_id: null });
  await guardarObjeto(db, obj('caf', 'Cafetera de goteo', { ubicacion_id: 'alacena', categoria: 'Electrodomésticos', garantia_vence: '2027-06-01' }));
  await guardarObjeto(db, obj('lic', 'Licuadora Óster', { ubicacion_id: 'caja', categoria: 'Electrodomésticos', garantia_vence: '2026-10-01', foto_ruta: 'fotos/lic.jpg', foto_bytes: 1000 }));
  await guardarObjeto(db, obj('tele', 'Televisor LG', { ubicacion_id: 'sala', categoria: 'Electrónica', garantia_vence: '2026-11-24' }));
  await guardarObjeto(db, obj('bici', 'Bicicleta'));
  await crearAdjunto(db, { id: 'a1', objeto_id: 'lic', tipo: 'archivo', categoria: 'manual', titulo: 'Manual', ruta_archivo: 'adjuntos/a1.pdf', url: null, mime: 'application/pdf', tamano_bytes: 5000 });
  await crearAdjunto(db, { id: 'a2', objeto_id: 'lic', tipo: 'enlace', categoria: 'enlace', titulo: 'Soporte', ruta_archivo: null, url: 'https://oster.com', mime: null, tamano_bytes: null });
});

const nombres = async (f: Parameters<typeof listarObjetos>[1]) => (await listarObjetos(db, f, HOY)).map((o) => o.id);

describe('migraciones', () => {
  it('son idempotentes: volver a preparar la base no falla ni duplica', async () => {
    await prepararBD(db);
    expect(await nombres({})).toHaveLength(4);
  });
});

describe('búsqueda y filtros', () => {
  it('sin filtros ordena por nombre', async () => {
    expect(await nombres({})).toEqual(['bici', 'caf', 'lic', 'tele']);
  });
  it('busca por prefijo, sin acentos ni mayúsculas', async () => {
    expect(await nombres({ texto: 'cafe' })).toEqual(['caf']);
    expect(await nombres({ texto: 'OSTER' })).toEqual(['lic']);
    expect(await nombres({ texto: 'go caf' })).toEqual(['caf']);
    expect(await nombres({ texto: 'xyz' })).toEqual([]);
  });
  it('el texto raro no rompe la consulta', async () => {
    expect(await nombres({ texto: '" OR *' })).toEqual([]);
    expect(await nombres({ texto: '"' })).toHaveLength(4);
  });
  it('la búsqueda sigue al renombrar y al borrar', async () => {
    await guardarObjeto(db, obj('caf', 'Prensa francesa', { ubicacion_id: 'alacena' }));
    expect(await nombres({ texto: 'cafe' })).toEqual([]);
    expect(await nombres({ texto: 'prensa' })).toEqual(['caf']);
    await borrarObjeto(db, 'caf');
    expect(await nombres({ texto: 'prensa' })).toEqual([]);
  });
  it('filtra por ubicación con y sin subniveles', async () => {
    expect(await nombres({ ubicacionId: 'cocina' })).toEqual(['caf', 'lic']);
    expect(await nombres({ ubicacionId: 'alacena', incluirSubniveles: false })).toEqual(['caf']);
    expect(await nombres({ ubicacionId: 'cocina', incluirSubniveles: false })).toEqual([]);
  });
  it('filtra por estado de garantía', async () => {
    expect(await nombres({ garantia: 'vigente' })).toEqual(['caf']);
    expect(await nombres({ garantia: 'por_vencer' })).toEqual(['tele']);
    expect(await nombres({ garantia: 'vencida' })).toEqual(['lic']);
    expect(await nombres({ garantia: 'sin_garantia' })).toEqual(['bici']);
  });
  it('combina texto, ubicación, categoría y garantía', async () => {
    expect(await nombres({ texto: 'lic', ubicacionId: 'cocina', categoria: 'Electrodomésticos', garantia: 'vencida' })).toEqual(['lic']);
    expect(await nombres({ texto: 'lic', ubicacionId: 'sala' })).toEqual([]);
    expect(await nombres({ texto: 'caf', ubicacionId: 'alacena', incluirSubniveles: false, categoria: 'Electrodomésticos' })).toEqual(['caf']);
  });
});

describe('borrado de objetos y adjuntos', () => {
  it('borrar un objeto borra sus adjuntos y devuelve los archivos a eliminar', async () => {
    const rutas = await borrarObjeto(db, 'lic');
    expect(rutas.sort()).toEqual(['adjuntos/a1.pdf', 'fotos/lic.jpg']);
    expect(await listarAdjuntos(db, 'lic')).toEqual([]);
    expect(await rutasReferenciadas(db)).toEqual(new Set());
  });
  it('borrar un adjunto devuelve su archivo; un enlace no tiene', async () => {
    expect(await borrarAdjunto(db, 'a2')).toBeNull();
    expect(await borrarAdjunto(db, 'a1')).toBe('adjuntos/a1.pdf');
  });
  it('suma el espacio de adjuntos y fotos', async () => {
    expect(await espacioUsado(db)).toBe(6000);
  });
  it('rechaza un adjunto que mezcla archivo y enlace', async () => {
    await expect(
      crearAdjunto(db, { id: 'x', objeto_id: 'lic', tipo: 'enlace', categoria: 'otro', titulo: 'x', ruta_archivo: 'a', url: 'https://a.com', mime: null, tamano_bytes: null }),
    ).rejects.toThrow();
  });
});

describe('ubicaciones', () => {
  it('la base impide borrar a mano una ubicación con contenido', async () => {
    await expect(db.runAsync('DELETE FROM ubicaciones WHERE id = ?', ['alacena'])).rejects.toThrow();
  });
  it('impide crear un ciclo al editar', async () => {
    await expect(editarUbicacion(db, 'cocina', { nombre: 'Cocina', tipo: 'cuarto', padre_id: 'caja' })).rejects.toThrow();
  });
  it('eliminar moviendo al padre conserva objetos y sublugares', async () => {
    const rutas = await borrarUbicacion(db, 'alacena', { tipo: 'mover_al_padre' });
    expect(rutas).toEqual([]);
    const us = await listarUbicaciones(db);
    expect(us.map((u) => u.id).sort()).toEqual(['caja', 'cocina', 'sala']);
    expect(us.find((u) => u.id === 'caja')!.padre_id).toBe('cocina');
    expect(await nombres({ ubicacionId: 'cocina', incluirSubniveles: false })).toEqual(['caf']);
  });
  it('eliminar todo borra la rama, sus objetos y devuelve los archivos', async () => {
    const rutas = await borrarUbicacion(db, 'cocina', { tipo: 'eliminar_todo' });
    expect(rutas.sort()).toEqual(['adjuntos/a1.pdf', 'fotos/lic.jpg']);
    expect((await listarUbicaciones(db)).map((u) => u.id)).toEqual(['sala']);
    expect(await nombres({})).toEqual(['bici', 'tele']);
  });
  it('si algo falla a mitad, no cambia nada', async () => {
    await expect(
      enTransaccion(db, async () => {
        await db.runAsync('DELETE FROM objetos WHERE id = ?', ['bici']);
        throw new Error('falla');
      }),
    ).rejects.toThrow('falla');
    expect(await nombres({})).toHaveLength(4);
  });
});
