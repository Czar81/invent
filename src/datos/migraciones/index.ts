import { M001_FTS, M001_INICIAL } from './001_inicial';

export interface Migracion {
  sql: string;
  /** Parte que solo se aplica si SQLite trae FTS5. */
  fts?: string;
}

/** En orden. Nunca se edita una migración ya publicada: se agrega otra al final. */
export const MIGRACIONES: readonly Migracion[] = [{ sql: M001_INICIAL, fts: M001_FTS }];
