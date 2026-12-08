import type { SQLiteDatabase } from 'expo-sqlite';

import type { Adjunto } from '@/dominio/tipos';

const COLUMNAS = 'id, objeto_id, tipo, categoria, titulo, ruta_archivo, url, mime, tamano_bytes, agregado_en';

export function listarAdjuntos(db: SQLiteDatabase, objetoId: string): Promise<Adjunto[]> {
  return db.getAllAsync<Adjunto>(`SELECT ${COLUMNAS} FROM adjuntos WHERE objeto_id = ? ORDER BY agregado_en`, [objetoId]);
}

export async function crearAdjunto(db: SQLiteDatabase, a: Omit<Adjunto, 'agregado_en'>): Promise<void> {
  await db.runAsync(
    `INSERT INTO adjuntos (id, objeto_id, tipo, categoria, titulo, ruta_archivo, url, mime, tamano_bytes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [a.id, a.objeto_id, a.tipo, a.categoria, a.titulo, a.ruta_archivo, a.url, a.mime, a.tamano_bytes],
  );
}

/** Devuelve la ruta del archivo a borrar del disco, si el adjunto tenía uno. */
export async function borrarAdjunto(db: SQLiteDatabase, id: string): Promise<string | null> {
  const fila = await db.getFirstAsync<{ ruta_archivo: string | null }>('SELECT ruta_archivo FROM adjuntos WHERE id = ?', [id]);
  await db.runAsync('DELETE FROM adjuntos WHERE id = ?', [id]);
  return fila?.ruta_archivo ?? null;
}
