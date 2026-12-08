# ADR-0001: Arquitectura v1 de Inventario del hogar

**Estado:** Propuesto
**Fecha:** 2026-11-12
**Decisores:** Responsable del producto y desarrollador principal

## Contexto

Es una app móvil de un solo usuario, que funciona sin conexión y no tiene backend. Sirve para registrar objetos del hogar, saber dónde están (cuarto > mueble > espacio), guardar garantías y manuales (PDF, imágenes o enlaces) y avisar cuando una garantía está por vencer.

Lo que limita el diseño:

- **Todo es local.** No hay sincronización ni servidor en v1. Los datos tienen que seguir ahí al cerrar la app y al actualizarla.
- **El volumen es pequeño.** Un hogar tiene entre cientos y unos pocos miles de objetos. El rendimiento de la base de datos no es el problema. Lo difícil es que los datos sean correctos: archivos huérfanos, ciclos en el árbol, fechas y avisos.
- **El equipo es de una o dos personas.** Conviene usar menos dependencias y dejar la lógica de negocio en código puro que se pueda probar.
- **Criterios de aceptación:** encontrar un objeto anidado buscando su nombre, abrir un PDF sin conexión, marcar la garantía y avisar, y que los datos persistan.

## Decisión

Se confirma el stack propuesto (Expo + React Native + TypeScript + expo-sqlite), con **SQL directo detrás de repositorios tipados**, sin ORM. Se agregan tres paquetes y se fijan las reglas de abajo.

### Stack final

| Necesidad | Paquete | Nota |
|---|---|---|
| Base de datos | `expo-sqlite` (API async moderna, `SQLiteProvider`) | Activar FTS5 en el plugin de `app.json` |
| Archivos | `expo-file-system` (API `File`/`Directory`/`Paths`) | |
| Selección de archivos | `expo-document-picker` | `copyToCacheDirectory: true` y después mover a la carpeta interna |
| Fotos | `expo-image-picker` | |
| **Compresión de imágenes** | **`expo-image-manipulator`** (nuevo) | `image-picker` solo baja la calidad, no redimensiona |
| Avisos | `expo-notifications` (solo locales) | |
| Abrir PDF | `File.preview()` de `expo-file-system`, con `expo-sharing` como alternativa | Ver la decisión 5 |
| Enlaces | `expo-web-browser` | |
| **IDs y nombres de archivo** | **`expo-crypto`** (`randomUUID`) (nuevo) | |
| Navegación | `expo-router` | |
| Fechas en formularios | `@react-native-community/datetimepicker` | |
| Pruebas | `jest-expo` + Jest | |

Se recomienda trabajar con un **development build** (`expo run:ios` / `expo run:android`) desde el inicio, no con Expo Go. Los avisos, los intents de Android y la configuración de FTS5 se prueban mejor así.

### Capas

```
app/                    pantallas (expo-router)
  (tabs)/index.tsx      lista + buscador + filtros
  objeto/[id].tsx       detalle
  objeto/editar.tsx     alta / edición
  ubicaciones/          árbol
  adjunto/nuevo.tsx     agregar adjunto
src/
  dominio/              TypeScript puro, sin imports de Expo → 100% probable con Jest
    garantia.ts         estadoGarantia(fechaVence, hoy) → 'vigente' | 'por_vencer' | 'vencida' | 'sin_garantia'
    ubicaciones.ts      construirArbol, ruta, descendientes, puedeMoverA (detecta ciclos), planBorrado
    url.ts              validarUrl
    fechas.ts           hoyLocal(), sumarDias() sobre 'YYYY-MM-DD'
  datos/
    db.ts               apertura, PRAGMAs, migraciones
    migraciones/        001_inicial.sql, ...
    objetosRepo.ts, ubicacionesRepo.ts, adjuntosRepo.ts
  servicios/            orquestan BD + archivos + sistema (efectos secundarios)
    archivos.ts         importar, borrar, tamaño total, limpiar huérfanos
    avisos.ts           sincronizarAvisos()
    abrirAdjunto.ts
  hooks/                useObjetos(filtros), useObjeto(id), useArbolUbicaciones()
```

Regla de dependencia: `app → hooks → servicios → datos/dominio`. `dominio` no importa nada. Así las pruebas unitarias que pide la especificación (ubicaciones y garantía) corren en Node, sin emular módulos nativos.

No se usa un estado global (Redux/Zustand). La fuente de verdad es SQLite. Los hooks vuelven a consultar cuando la base cambia, con `addDatabaseChangeListener` (`enableChangeListener: true`) o con un pequeño emisor de eventos propio después de cada escritura.

## Opciones consideradas (capa de datos)

### Opción A: expo-sqlite + SQL directo + repositorios (elegida)

| Dimensión | Evaluación |
|---|---|
| Complejidad | Baja. Unas 3 tablas y 10 consultas |
| Costo | Ninguno |
| Escalabilidad | Sobrada para miles de filas |
| Familiaridad | Alta (SQL estándar) |

**Pros:** cero capas extra. Los CTE recursivos (árbol) y FTS5 (búsqueda) se escriben de forma natural. Las migraciones se manejan con `PRAGMA user_version`.
**Contras:** los tipos de las filas se mantienen a mano y no hay verificación de las consultas al compilar.

### Opción B: Drizzle ORM sobre expo-sqlite

| Dimensión | Evaluación |
|---|---|
| Complejidad | Media |
| Costo | Ninguno |
| Escalabilidad | Igual que A |
| Familiaridad | Media |

**Pros:** esquema tipado, migraciones generadas, `useLiveQuery`.
**Contras:** las dos consultas más importantes (CTE recursivo y FTS5) igual se escriben con `sql` crudo. Agrega herramientas (drizzle-kit y el plugin de Babel para los archivos de migración).

### Opción C: WatermelonDB / Realm

| Dimensión | Evaluación |
|---|---|
| Complejidad | Alta |
| Costo | Ninguno |
| Escalabilidad | Pensada para decenas de miles de registros y sincronización |
| Familiaridad | Baja |

**Pros:** modelos reactivos y un camino hacia la sincronización.
**Contras:** es exagerado para v1, sale del stack confirmado, Realm está en modo de mantenimiento y la sincronización está fuera de alcance.

## Análisis de trade-offs

Con este volumen, ninguna opción gana por rendimiento. La decisión depende de **cuánta maquinaria agrega cada una frente a cuánto SQL crudo hay que escribir de todos modos**. Como las consultas que distinguen a esta app (árbol y búsqueda) son crudas en cualquier caso, A es la más simple. Si el esquema crece mucho en v2 (sincronización, más entidades), migrar a Drizzle es barato porque no cambia el motor.

## Decisiones de diseño concretas

### 1. Esquema (cambios sobre la especificación)

```sql
PRAGMA foreign_keys = ON;      -- en cada conexión; SQLite lo trae apagado
PRAGMA journal_mode = WAL;

CREATE TABLE ubicaciones (
  id        TEXT PRIMARY KEY,                    -- UUID
  nombre    TEXT NOT NULL,
  tipo      TEXT NOT NULL CHECK (tipo IN ('cuarto','mueble','caja','otro')),
  padre_id  TEXT REFERENCES ubicaciones(id) ON DELETE RESTRICT
);
CREATE INDEX idx_ubicaciones_padre ON ubicaciones(padre_id);

CREATE TABLE objetos (
  id              TEXT PRIMARY KEY,
  nombre          TEXT NOT NULL,
  categoria       TEXT,
  ubicacion_id    TEXT REFERENCES ubicaciones(id) ON DELETE RESTRICT,
  fecha_compra    TEXT,            -- 'YYYY-MM-DD' (fecha local, sin hora)
  precio_centavos INTEGER,         -- nunca REAL para dinero
  garantia_vence  TEXT,            -- 'YYYY-MM-DD'
  foto_ruta       TEXT,            -- RELATIVA a Paths.document
  notas           TEXT,
  creado_en       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_objetos_ubicacion ON objetos(ubicacion_id);
CREATE INDEX idx_objetos_garantia  ON objetos(garantia_vence);
CREATE INDEX idx_objetos_nombre    ON objetos(nombre COLLATE NOCASE);

CREATE TABLE adjuntos (
  id           TEXT PRIMARY KEY,
  objeto_id    TEXT NOT NULL REFERENCES objetos(id) ON DELETE CASCADE,
  tipo         TEXT NOT NULL CHECK (tipo IN ('archivo','enlace')),
  categoria    TEXT NOT NULL CHECK (categoria IN ('manual','garantia','factura','enlace','otro')),
  titulo       TEXT NOT NULL,
  ruta_archivo TEXT,               -- RELATIVA
  url          TEXT,
  mime         TEXT,
  tamano_bytes INTEGER,            -- nuevo: para mostrar el espacio usado sin leer cada archivo
  agregado_en  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK ((tipo = 'archivo' AND ruta_archivo IS NOT NULL AND url IS NULL)
      OR (tipo = 'enlace'  AND url IS NOT NULL AND ruta_archivo IS NULL))
);
CREATE INDEX idx_adjuntos_objeto ON adjuntos(objeto_id);
```

Puntos clave:
- **Las rutas de archivo se guardan como relativas** (`adjuntos/3f2a….pdf`) y se resuelven contra `Paths.document` al usarlas. En iOS, la ruta absoluta del contenedor de la app cambia entre actualizaciones y restauraciones. Guardar la ruta absoluta rompe todos los adjuntos tarde o temprano.
- `ON DELETE RESTRICT` en las ubicaciones obliga a que borrar una ubicación pase por la lógica de la app (mover o eliminar), como pide la especificación.
- `ON DELETE CASCADE` en los adjuntos borra las filas. Los **archivos** los borra el servicio (decisión 4).
- Las fechas son texto `YYYY-MM-DD`, así que se comparan como cadenas y no tienen problemas de zona horaria.

### 2. Búsqueda mientras se escribe

`LIKE '%texto%'` **no usa índices**, así que el índice B-tree sobre `nombre` solo sirve para buscar por prefijo. Además, buscar "cafe" debería encontrar "Café".

**Decisión:** una tabla FTS5 de contenido externo, sincronizada con triggers.

```sql
CREATE VIRTUAL TABLE objetos_fts USING fts5(
  nombre, notas, content='objetos', content_rowid='rowid',
  tokenize='unicode61 remove_diacritics 2'
);
-- triggers AFTER INSERT / UPDATE / DELETE en objetos que mantienen objetos_fts
```

Consulta: `WHERE objetos_fts MATCH ?` con el término convertido a `"palabra"*` por cada palabra (búsqueda por prefijo, sin importar mayúsculas ni acentos). Se aplica un *debounce* de unos 150 ms al escribir. Antes de pasar el texto a MATCH hay que quitarle las comillas y los operadores de FTS.

*Alternativa si FTS5 da problemas en alguna plataforma:* usar una columna `nombre_norm` (minúsculas y sin acentos, calculada en JS) con índice y búsqueda por prefijo. Se pierde la búsqueda a mitad de palabra.

### 3. Ubicaciones jerárquicas

Se usa una lista de adyacencia (`padre_id`) con CTE recursivos para obtener rutas ("Cocina › Alacena › Caja 2") y descendientes. Al cargar la pantalla del árbol se lee la tabla completa (son pocas filas) y el árbol se arma en memoria con funciones puras de `dominio/ubicaciones.ts`:

- `puedeMoverA(arbol, id, nuevoPadreId)`: impide los ciclos (mover una caja dentro de su propia subcaja).
- `planBorrado(arbol, objetosPorUbicacion, id, modo)`: devuelve qué se mueve y qué se borra. Los modos son: `'mover_al_padre'`, `'mover_a'(destino)` o `'eliminar_todo'`. El plan se ejecuta en **una sola transacción** sobre la conexión principal (`enTransaccion` en `datos/db.ts`). No se usa `withExclusiveTransactionAsync` porque abre otra conexión, y `PRAGMA foreign_keys` vale solo por conexión: ahí RESTRICT y CASCADE estarían apagados.
- La vista por ubicación muestra los objetos de la ubicación elegida **y de sus descendientes** (CTE recursivo), con un selector "solo aquí / incluir subniveles".

Estas funciones son las principales candidatas para las pruebas unitarias que pide la especificación.

### 4. Archivos y adjuntos

Al importar un archivo:
1. El selector devuelve un URI de caché.
2. El archivo se copia a `Paths.document/adjuntos/<uuid>.<ext>`.
3. Se lee su tamaño.
4. Se inserta la fila.
5. Si el INSERT falla, se borra el archivo copiado.

Las imágenes, tanto las fotos como los adjuntos de imagen, pasan por `expo-image-manipulator`: se redimensionan a un lado máximo de 1600 px y se guardan como JPEG con calidad 0.7. Las fotos de objetos van a `fotos/<uuid>.jpg`.

Al borrar un objeto:
1. Se leen las rutas de su foto y de sus adjuntos.
2. Se borra la fila en una transacción (los adjuntos caen por CASCADE).
3. Se borran los archivos *después* del commit, sin detener el flujo si alguno falla.

El orden importa: si el borrado del archivo falla, queda un archivo huérfano (recuperable). Si fallara la BD después de borrar el archivo, quedaría una fila rota (no recuperable).

**Limpieza de huérfanos** al iniciar la app (o desde Ajustes): se listan `adjuntos/` y `fotos/` y se borra lo que ninguna fila referencia. Así se cubren fallas a mitad de operación.

**Espacio usado:** `SUM(tamano_bytes)` de adjuntos más el tamaño de las fotos (o una columna `foto_bytes`).

### 5. Abrir PDF sin conexión

**Actualizado al implementar (SDK 58):** `expo-file-system` ya trae `File.preview()` y `File.canPreview()`, que abren el visor del sistema sobre el archivo local: Quick Look en iOS y la app de PDF o imágenes en Android. `servicios/abrirAdjunto.ts` usa eso y cae en `expo-sharing` si ninguna app puede abrir el archivo. Por eso `expo-intent-launcher` ya no se usa y se quitó.

Sigue pendiente validarlo en un dispositivo físico de cada plataforma, en modo avión.

### 6. Estado de garantía y avisos

- El **estado se calcula, no se guarda**: `estadoGarantia(vence, hoy)`. `hoy` siempre se inyecta, es la fecha **local** y se compara contra `vence`. Por vencer significa que faltan entre 0 y 29 días. Si vence hoy, todavía está vigente y por vencer. Hay que definir y probar los bordes: día 30, día 0 y ayer.
- En SQL, el filtro por estado usa rangos calculados en JS: `garantia_vence BETWEEN :hoy AND :hoyMas29`. El índice `idx_objetos_garantia` cubre estas consultas.
- **Avisos: reconciliación idempotente, sin guardar los IDs de notificación.** `sincronizarAvisos()`:
  1. Cancela todas las notificaciones programadas.
  2. Consulta las garantías con `vence >= hoy`.
  3. Programa un aviso para cada una en `max(vence − 30 días, ahora + 1 min)` a las 9:00 locales.
  4. **Programa como máximo las 50 más próximas**, porque iOS solo conserva 64 notificaciones locales pendientes.

  Se llama al iniciar la app, al volver a primer plano y después de crear, editar o borrar un objeto. Es más simple y más robusto que mantener una columna `aviso_id` sincronizada.

  **Actualizado al implementar:** los avisos cuya hora ya pasó se muestran de inmediato y una sola vez. La tabla `avisos_enviados` (objeto y fecha de vencimiento) evita repetirlos en cada reconciliación; si la fecha de garantía cambia, se vuelve a avisar.
- Se pide el permiso de notificaciones la primera vez que el usuario guarda una garantía, no al abrir la app. En Android se crea un canal "Garantías". Los disparadores por fecha pueden llegar con unos minutos de retraso, y eso es aceptable.

### 7. Validación de URL

`validarUrl` en `dominio/url.ts` acepta solo `http:` o `https:` y exige un host con un punto (o `localhost`). Si falta el esquema, agrega `https://`. Se valida con una expresión propia y casos de prueba, sin depender de `new URL()`, porque la implementación de `URL` en React Native/Hermes es incompleta.

### 8. Migraciones y persistencia

`db.ts` lee `PRAGMA user_version`, aplica en orden las migraciones pendientes dentro de una transacción y actualiza la versión. La base vive en el directorio por defecto de expo-sqlite (dentro de los documentos de la app), así que persiste al cerrar y al actualizar la app. iOS (iCloud) y Android (Auto Backup, que tiene un límite de 25 MB) la incluyen en sus respaldos. Los adjuntos que pasen ese límite no se respaldan en Android. Esto se documenta y se resuelve con la exportación de v1.1.

### 9. Vista previa web

La app es para iOS y Android. Web existe solo como vista previa para revisar pantallas y navegación en el navegador (`npm run web`), con estas diferencias:

- **Sin FTS5:** el SQLite para web de Expo no lo trae. La migración omite el índice y la búsqueda aplica la misma regla en memoria (`coincide` en `dominio/busqueda.ts`).
- **Sin fotos ni archivos adjuntos:** `expo-file-system` no funciona en web. Solo se guardan enlaces.
- **Sin avisos locales.**
- Fechas con el selector del navegador y confirmaciones con sus diálogos.

`metro.config.js` existe por esto: sirve el `.wasm` de SQLite y pone las cabeceras que necesita. Los criterios de aceptación no se validan en web.

## Consecuencias

**Qué se vuelve más fácil:**
- Probar toda la lógica de negocio en Node, sin mocks nativos.
- Agregar la exportación a CSV/ZIP en v1.1, porque las rutas relativas y los tamaños ya están en la BD.
- Recuperarse de fallas a mitad de operación (limpieza de huérfanos y reconciliación de avisos).

**Qué se vuelve más difícil:**
- Mantener los tipos de las filas y los triggers de FTS a mano.
- Abrir PDF requiere código específico para cada plataforma.

**Qué hay que revisar más adelante:**
- Si llega la sincronización (v2), los UUID ya están listos. Habría que agregar `actualizado_en`, borrados lógicos y quizá Drizzle.
- Si un hogar supera los 64 avisos relevantes, la ventana de 50 sigue funcionando porque la reconciliación se repite al abrir la app. Hay que vigilarlo si no se abre la app en meses.

## Acciones

1. [ ] Crear el proyecto (`create-expo-app` con TypeScript y expo-router) y un development build. Activar FTS5 en el plugin de `expo-sqlite`.
2. [ ] Escribir `dominio/` (garantía, ubicaciones, url, fechas) con pruebas Jest primero, incluidos los bordes de 0, 29, 30 y −1 días y los ciclos en el árbol.
3. [ ] Crear `db.ts` con los PRAGMAs, la migración 001 (esquema, FTS5 y triggers) y los repositorios.
4. [ ] Crear el servicio de archivos (importar, comprimir, borrar, limpiar huérfanos y calcular espacio usado).
5. [ ] **Prueba técnica temprana:** abrir un PDF importado en modo avión en iOS y en Android.
6. [ ] Crear las pantallas: lista y búsqueda, formulario, detalle, árbol y nuevo adjunto.
7. [ ] Escribir `sincronizarAvisos()` y probarla con una garantía que vence en 10 días. Para acelerar la prueba, usar un modo de depuración que adelante el disparo.
8. [ ] Recorrer los 4 criterios de aceptación en un dispositivo físico, cerrando la app a la fuerza entre pasos.
