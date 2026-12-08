/** Esquema inicial. Ver docs/adr/0001-arquitectura-v1.md. */
export const M001_INICIAL = `
CREATE TABLE ubicaciones (
  id        TEXT PRIMARY KEY NOT NULL,
  nombre    TEXT NOT NULL,
  tipo      TEXT NOT NULL CHECK (tipo IN ('cuarto','mueble','caja','otro')),
  padre_id  TEXT REFERENCES ubicaciones(id) ON DELETE RESTRICT
);
CREATE INDEX idx_ubicaciones_padre ON ubicaciones(padre_id);

CREATE TABLE objetos (
  id              TEXT PRIMARY KEY NOT NULL,
  nombre          TEXT NOT NULL,
  categoria       TEXT,
  ubicacion_id    TEXT REFERENCES ubicaciones(id) ON DELETE RESTRICT,
  fecha_compra    TEXT,
  precio_centavos INTEGER,
  garantia_vence  TEXT,
  foto_ruta       TEXT,
  foto_bytes      INTEGER NOT NULL DEFAULT 0,
  notas           TEXT,
  creado_en       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_objetos_ubicacion ON objetos(ubicacion_id);
CREATE INDEX idx_objetos_garantia  ON objetos(garantia_vence);
CREATE INDEX idx_objetos_nombre    ON objetos(nombre COLLATE NOCASE);

CREATE TABLE adjuntos (
  id           TEXT PRIMARY KEY NOT NULL,
  objeto_id    TEXT NOT NULL REFERENCES objetos(id) ON DELETE CASCADE,
  tipo         TEXT NOT NULL CHECK (tipo IN ('archivo','enlace')),
  categoria    TEXT NOT NULL CHECK (categoria IN ('manual','garantia','factura','enlace','otro')),
  titulo       TEXT NOT NULL,
  ruta_archivo TEXT,
  url          TEXT,
  mime         TEXT,
  tamano_bytes INTEGER,
  agregado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((tipo = 'archivo' AND ruta_archivo IS NOT NULL AND url IS NULL)
      OR (tipo = 'enlace'  AND url IS NOT NULL AND ruta_archivo IS NULL))
);
CREATE INDEX idx_adjuntos_objeto ON adjuntos(objeto_id);

-- Avisos que ya se mostraron, para no repetirlos cada vez que se abre la app.
CREATE TABLE avisos_enviados (
  objeto_id      TEXT PRIMARY KEY NOT NULL REFERENCES objetos(id) ON DELETE CASCADE,
  garantia_vence TEXT NOT NULL
);
`;

/**
 * Índice de búsqueda. Va aparte porque el SQLite de la vista previa web no trae FTS5;
 * ahí la búsqueda filtra en memoria (ver objetosRepo).
 */
export const M001_FTS = `
CREATE VIRTUAL TABLE objetos_fts USING fts5(
  nombre,
  content='objetos',
  content_rowid='rowid',
  tokenize='unicode61 remove_diacritics 2'
);
CREATE TRIGGER objetos_fts_ai AFTER INSERT ON objetos BEGIN
  INSERT INTO objetos_fts(rowid, nombre) VALUES (new.rowid, new.nombre);
END;
CREATE TRIGGER objetos_fts_ad AFTER DELETE ON objetos BEGIN
  INSERT INTO objetos_fts(objetos_fts, rowid, nombre) VALUES ('delete', old.rowid, old.nombre);
END;
CREATE TRIGGER objetos_fts_au AFTER UPDATE OF nombre ON objetos BEGIN
  INSERT INTO objetos_fts(objetos_fts, rowid, nombre) VALUES ('delete', old.rowid, old.nombre);
  INSERT INTO objetos_fts(rowid, nombre) VALUES (new.rowid, new.nombre);
END;
`;
