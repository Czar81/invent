import type { SQLiteDatabase } from 'expo-sqlite';

import { MIGRACIONES } from './migraciones';

export const NOMBRE_BD = 'inventario.db';

/**
 * Se pasa a <SQLiteProvider onInit>. Activa las llaves foráneas (SQLite las trae
 * apagadas y el ajuste vale solo para esta conexión) y aplica las migraciones pendientes.
 */
export async function prepararBD(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = fila?.user_version ?? 0;
  const conFts = await tieneFts5(db);
  for (let i = version; i < MIGRACIONES.length; i++) {
    await enTransaccion(db, async () => {
      await db.execAsync(MIGRACIONES[i].sql);
      const fts = MIGRACIONES[i].fts;
      if (fts && conFts) await db.execAsync(fts);
      await db.execAsync(`PRAGMA user_version = ${i + 1}`);
    });
  }
}

async function tieneFts5(db: SQLiteDatabase): Promise<boolean> {
  const fila = await db.getFirstAsync<{ si: number }>("SELECT sqlite_compileoption_used('ENABLE_FTS5') AS si");
  return fila?.si === 1;
}

const indiceBusqueda = new WeakMap<SQLiteDatabase, Promise<boolean>>();

/** ¿Existe la tabla de búsqueda? Falta en la vista previa web. */
export function hayIndiceBusqueda(db: SQLiteDatabase): Promise<boolean> {
  let p = indiceBusqueda.get(db);
  if (!p) {
    p = db.getFirstAsync("SELECT 1 FROM sqlite_master WHERE name = 'objetos_fts'").then((f) => !!f);
    indiceBusqueda.set(db, p);
  }
  return p;
}

let cola: Promise<unknown> = Promise.resolve();

/**
 * Transacción sobre la conexión principal, una a la vez.
 * No se usa withExclusiveTransactionAsync porque abre otra conexión,
 * y ahí las llaves foráneas (RESTRICT y CASCADE) estarían apagadas.
 */
export function enTransaccion<T>(db: SQLiteDatabase, tarea: () => Promise<T>): Promise<T> {
  const turno = cola.then(async () => {
    await db.execAsync('BEGIN IMMEDIATE');
    try {
      const resultado = await tarea();
      await db.execAsync('COMMIT');
      return resultado;
    } catch (e) {
      try {
        await db.execAsync('ROLLBACK');
      } catch {
        // SQLite ya pudo haber revertido; se conserva el error original.
      }
      throw e;
    }
  });
  cola = turno.catch(() => undefined);
  return turno;
}
