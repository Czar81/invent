import type { SQLiteDatabase } from 'expo-sqlite';

import type { TipoUbicacion, Ubicacion } from '@/dominio/tipos';
import { planBorrado, puedeMoverA, type ModoBorrado } from '@/dominio/ubicaciones';

import { borrarObjetosEnTransaccion } from './objetosRepo';
import { enTransaccion } from './db';

/** Son pocas filas: se leen todas y el árbol se arma en memoria con src/dominio/ubicaciones. */
export function listarUbicaciones(db: SQLiteDatabase): Promise<Ubicacion[]> {
  return db.getAllAsync<Ubicacion>('SELECT id, nombre, tipo, padre_id FROM ubicaciones ORDER BY nombre COLLATE NOCASE');
}

export async function crearUbicacion(db: SQLiteDatabase, u: Ubicacion): Promise<void> {
  await db.runAsync('INSERT INTO ubicaciones (id, nombre, tipo, padre_id) VALUES (?, ?, ?, ?)', [u.id, u.nombre, u.tipo, u.padre_id]);
}

export async function editarUbicacion(
  db: SQLiteDatabase,
  id: string,
  cambios: { nombre: string; tipo: TipoUbicacion; padre_id: string | null },
): Promise<void> {
  const todas = await listarUbicaciones(db);
  if (!puedeMoverA(todas, id, cambios.padre_id)) {
    throw new Error('Una ubicación no puede quedar dentro de sí misma');
  }
  await db.runAsync('UPDATE ubicaciones SET nombre = ?, tipo = ?, padre_id = ? WHERE id = ?', [cambios.nombre, cambios.tipo, cambios.padre_id, id]);
}

/**
 * Elimina una ubicación según el plan del dominio, en una sola transacción.
 * Devuelve las rutas de los archivos que quedaron sin dueño, para borrarlos después del commit.
 */
export async function borrarUbicacion(db: SQLiteDatabase, id: string, modo: ModoBorrado): Promise<string[]> {
  return enTransaccion(db, async () => {
    const ubicaciones = await listarUbicaciones(db);
    const objetos = await db.getAllAsync<{ id: string; ubicacion_id: string | null }>('SELECT id, ubicacion_id FROM objetos');
    const plan = planBorrado(ubicaciones, objetos, id, modo);

    const rutas = await borrarObjetosEnTransaccion(db, plan.objetosAEliminar);
    for (const m of plan.objetosAMover) {
      await db.runAsync('UPDATE objetos SET ubicacion_id = ? WHERE id = ?', [m.nuevaUbicacionId, m.id]);
    }
    for (const m of plan.ubicacionesAMover) {
      await db.runAsync('UPDATE ubicaciones SET padre_id = ? WHERE id = ?', [m.nuevoPadreId, m.id]);
    }
    // De las hojas hacia arriba, para no violar ON DELETE RESTRICT.
    const pendientes = new Set(plan.ubicacionesAEliminar);
    while (pendientes.size) {
      const hoja = [...pendientes].find((x) => !ubicaciones.some((u) => u.padre_id === x && pendientes.has(u.id)));
      if (!hoja) throw new Error('Las ubicaciones forman un ciclo');
      await db.runAsync('DELETE FROM ubicaciones WHERE id = ?', [hoja]);
      pendientes.delete(hoja);
    }
    return rutas;
  });
}
