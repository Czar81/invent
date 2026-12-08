import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useState, useSyncExternalStore } from 'react';

/** La fuente de verdad es SQLite. Cada escritura avisa y las consultas visibles se repiten. */
let version = 0;
const oyentes = new Set<() => void>();

export function notificarCambio(): void {
  version++;
  oyentes.forEach((o) => o());
}

function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export function useVersionDatos(): number {
  return useSyncExternalStore(suscribir, () => version);
}

/**
 * Ejecuta una consulta y la repite cuando cambian los datos o `clave`.
 * `clave` debe resumir todos los parámetros que usa `consulta`.
 */
export function useConsulta<T>(consulta: (db: SQLiteDatabase) => Promise<T>, clave: string): { datos: T | undefined; error: Error | null } {
  const db = useSQLiteContext();
  const v = useVersionDatos();
  const [estado, setEstado] = useState<{ datos: T | undefined; error: Error | null }>({ datos: undefined, error: null });

  useEffect(() => {
    let vigente = true;
    consulta(db).then(
      (datos) => vigente && setEstado({ datos, error: null }),
      (error: Error) => vigente && setEstado((e) => ({ datos: e.datos, error })),
    );
    return () => {
      vigente = false;
    };
    // `consulta` se recrea en cada render; `clave` es la dependencia real.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, v, clave]);

  return estado;
}
