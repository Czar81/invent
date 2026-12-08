import type { SQLiteDatabase } from 'expo-sqlite';

import { coincide, consultaFts } from '@/dominio/busqueda';
import type { FechaISO } from '@/dominio/fechas';
import { rangoPorVencer, type EstadoGarantia } from '@/dominio/garantia';
import type { Objeto } from '@/dominio/tipos';

import { enTransaccion, hayIndiceBusqueda } from './db';

const COLUMNAS = 'o.id, o.nombre, o.categoria, o.ubicacion_id, o.fecha_compra, o.precio_centavos, o.garantia_vence, o.foto_ruta, o.foto_bytes, o.notas, o.creado_en';

export interface FiltrosObjetos {
  texto?: string;
  /** Incluye todo lo que cuelga de esta ubicación. */
  ubicacionId?: string;
  /** Con `ubicacionId`: si es false, solo lo que está directamente ahí. */
  incluirSubniveles?: boolean;
  categoria?: string;
  garantia?: EstadoGarantia;
}

export async function listarObjetos(db: SQLiteDatabase, filtros: FiltrosObjetos, hoy: FechaISO): Promise<Objeto[]> {
  const conIndice = await hayIndiceBusqueda(db);
  const donde: string[] = [];
  const params: (string | number)[] = [];
  let con = '';
  let desde = 'objetos o';

  const fts = filtros.texto && conIndice ? consultaFts(filtros.texto) : null;
  if (fts) {
    desde = 'objetos_fts f JOIN objetos o ON o.rowid = f.rowid';
    donde.push('objetos_fts MATCH ?');
    params.push(fts);
  }
  if (filtros.ubicacionId) {
    if (filtros.incluirSubniveles === false) {
      donde.push('o.ubicacion_id = ?');
    } else {
      con = `WITH RECURSIVE rama(id) AS (
        SELECT id FROM ubicaciones WHERE id = ?
        UNION ALL
        SELECT u.id FROM ubicaciones u JOIN rama r ON u.padre_id = r.id
      ) `;
      donde.push('o.ubicacion_id IN (SELECT id FROM rama)');
    }
  }
  // El parámetro del CTE va antes que el de MATCH en el texto de la consulta.
  const todos: (string | number)[] =
    filtros.ubicacionId && filtros.incluirSubniveles !== false ? [filtros.ubicacionId, ...params] : [...params];
  if (filtros.ubicacionId && filtros.incluirSubniveles === false) todos.push(filtros.ubicacionId);

  if (filtros.categoria) {
    donde.push('o.categoria = ?');
    todos.push(filtros.categoria);
  }
  if (filtros.garantia) {
    const { desde: d, hasta: h } = rangoPorVencer(hoy);
    if (filtros.garantia === 'sin_garantia') donde.push('o.garantia_vence IS NULL');
    if (filtros.garantia === 'vencida') { donde.push('o.garantia_vence < ?'); todos.push(d); }
    if (filtros.garantia === 'por_vencer') { donde.push('o.garantia_vence BETWEEN ? AND ?'); todos.push(d, h); }
    if (filtros.garantia === 'vigente') { donde.push('o.garantia_vence > ?'); todos.push(h); }
  }
  const orden = filtros.garantia === 'por_vencer' || filtros.garantia === 'vencida' ? 'o.garantia_vence' : 'o.nombre COLLATE NOCASE';
  const sql = `${con}SELECT ${COLUMNAS} FROM ${desde}${donde.length ? ` WHERE ${donde.join(' AND ')}` : ''} ORDER BY ${orden}`;
  const filas = await db.getAllAsync<Objeto>(sql, todos);
  // Sin índice FTS5 se aplica la misma regla (prefijo de palabra, sin acentos) en memoria.
  return filtros.texto && !conIndice ? filas.filter((o) => coincide(o.nombre, filtros.texto!)) : filas;
}

export function obtenerObjeto(db: SQLiteDatabase, id: string): Promise<Objeto | null> {
  return db.getFirstAsync<Objeto>(`SELECT ${COLUMNAS} FROM objetos o WHERE o.id = ?`, [id]);
}

/** Garantías que aún no vencen, para planear los avisos. */
export function listarGarantiasPendientes(db: SQLiteDatabase, hoy: FechaISO) {
  return db.getAllAsync<{ id: string; nombre: string; garantia_vence: FechaISO }>(
    'SELECT id, nombre, garantia_vence FROM objetos WHERE garantia_vence >= ? ORDER BY garantia_vence',
    [hoy],
  );
}

export type DatosObjeto = Omit<Objeto, 'creado_en'>;

export async function guardarObjeto(db: SQLiteDatabase, o: DatosObjeto): Promise<void> {
  await db.runAsync(
    `INSERT INTO objetos (id, nombre, categoria, ubicacion_id, fecha_compra, precio_centavos, garantia_vence, foto_ruta, foto_bytes, notas)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       nombre = excluded.nombre, categoria = excluded.categoria, ubicacion_id = excluded.ubicacion_id,
       fecha_compra = excluded.fecha_compra, precio_centavos = excluded.precio_centavos,
       garantia_vence = excluded.garantia_vence, foto_ruta = excluded.foto_ruta,
       foto_bytes = excluded.foto_bytes, notas = excluded.notas`,
    [o.id, o.nombre, o.categoria, o.ubicacion_id, o.fecha_compra, o.precio_centavos, o.garantia_vence, o.foto_ruta, o.foto_bytes, o.notas],
  );
}

/**
 * Borra objetos dentro de una transacción ya abierta (los adjuntos caen por CASCADE).
 * Devuelve las rutas relativas de fotos y archivos adjuntos que hay que borrar del disco.
 */
export async function borrarObjetosEnTransaccion(db: SQLiteDatabase, ids: readonly string[]): Promise<string[]> {
  const rutas: string[] = [];
  for (const id of ids) {
    const foto = await db.getFirstAsync<{ foto_ruta: string | null }>('SELECT foto_ruta FROM objetos WHERE id = ?', [id]);
    if (foto?.foto_ruta) rutas.push(foto.foto_ruta);
    const archivos = await db.getAllAsync<{ ruta_archivo: string }>(
      'SELECT ruta_archivo FROM adjuntos WHERE objeto_id = ? AND ruta_archivo IS NOT NULL',
      [id],
    );
    rutas.push(...archivos.map((a) => a.ruta_archivo));
    await db.runAsync('DELETE FROM objetos WHERE id = ?', [id]);
  }
  return rutas;
}

/** Devuelve las rutas de los archivos a borrar del disco después del commit. */
export function borrarObjeto(db: SQLiteDatabase, id: string): Promise<string[]> {
  return enTransaccion(db, () => borrarObjetosEnTransaccion(db, [id]));
}

/** Bytes que ocupan fotos y adjuntos. */
export async function espacioUsado(db: SQLiteDatabase): Promise<number> {
  const fila = await db.getFirstAsync<{ total: number }>(
    `SELECT (SELECT COALESCE(SUM(tamano_bytes), 0) FROM adjuntos) + (SELECT COALESCE(SUM(foto_bytes), 0) FROM objetos) AS total`,
  );
  return fila?.total ?? 0;
}

/** Todas las rutas relativas que la base referencia. Lo que no esté aquí es un archivo huérfano. */
export async function rutasReferenciadas(db: SQLiteDatabase): Promise<Set<string>> {
  const filas = await db.getAllAsync<{ ruta: string }>(
    `SELECT foto_ruta AS ruta FROM objetos WHERE foto_ruta IS NOT NULL
     UNION SELECT ruta_archivo FROM adjuntos WHERE ruta_archivo IS NOT NULL`,
  );
  return new Set(filas.map((f) => f.ruta));
}

export interface ResumenInventario {
  objetos: number;
  ubicaciones: number;
  porVencer: number;
  bytes: number;
}

export async function resumenInventario(db: SQLiteDatabase, hoy: FechaISO): Promise<ResumenInventario> {
  const { desde, hasta } = rangoPorVencer(hoy);
  const fila = await db.getFirstAsync<{ objetos: number; ubicaciones: number; porVencer: number }>(
    `SELECT (SELECT COUNT(*) FROM objetos) AS objetos,
            (SELECT COUNT(*) FROM ubicaciones) AS ubicaciones,
            (SELECT COUNT(*) FROM objetos WHERE garantia_vence BETWEEN ? AND ?) AS porVencer`,
    [desde, hasta],
  );
  return { objetos: fila?.objetos ?? 0, ubicaciones: fila?.ubicaciones ?? 0, porVencer: fila?.porVencer ?? 0, bytes: await espacioUsado(db) };
}
