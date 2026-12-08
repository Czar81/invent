import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Image, Platform } from 'react-native';

import { rutasReferenciadas } from '@/datos/objetosRepo';

/**
 * Los archivos viven en la carpeta de documentos de la app y en la base solo se guarda
 * la ruta relativa: en iOS la ruta absoluta cambia entre actualizaciones.
 */
const CARPETAS = ['adjuntos', 'fotos'] as const;
type Carpeta = (typeof CARPETAS)[number];

/** En la vista previa web no hay carpeta interna: no se guardan fotos ni archivos. */
export const HAY_ARCHIVOS = Platform.OS !== 'web';
const SIN_ARCHIVOS = 'La vista previa web no guarda fotos ni archivos.';

const LADO_MAXIMO = 1600;
const CALIDAD = 0.7;

export interface ArchivoGuardado {
  ruta: string;
  bytes: number;
  mime: string;
}

function carpeta(nombre: Carpeta): Directory {
  const dir = new Directory(Paths.document, nombre);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function archivoDe(ruta: string): File {
  return new File(Paths.document, ruta);
}

export function uriDe(ruta: string): string {
  return archivoDe(ruta).uri;
}

function extension(nombre: string | undefined, mime: string | undefined): string {
  const deNombre = nombre?.match(/\.([a-z0-9]{1,5})$/i)?.[1];
  if (deNombre) return deNombre.toLowerCase();
  if (mime === 'application/pdf') return 'pdf';
  return mime?.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'bin';
}

function medidas(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => Image.getSize(uri, (width, height) => resolve({ width, height }), reject));
}

/** Redimensiona a 1600 px de lado mayor, guarda como JPEG y lo deja en la carpeta interna. */
export async function importarImagen(uri: string, destino: Carpeta, dims?: { width: number; height: number }): Promise<ArchivoGuardado> {
  if (!HAY_ARCHIVOS) throw new Error(SIN_ARCHIVOS);
  const { width, height } = dims ?? (await medidas(uri));
  const mayor = Math.max(width, height);
  const acciones = mayor > LADO_MAXIMO ? [{ resize: width >= height ? { width: LADO_MAXIMO } : { height: LADO_MAXIMO } }] : [];
  const resultado = await manipulateAsync(uri, acciones, { compress: CALIDAD, format: SaveFormat.JPEG });
  const ruta = `${destino}/${randomUUID()}.jpg`;
  carpeta(destino);
  const final = archivoDe(ruta);
  await new File(resultado.uri).move(final);
  return { ruta, bytes: final.size, mime: 'image/jpeg' };
}

/** Copia un archivo del selector a la carpeta interna. Las imágenes se comprimen. */
export async function importarAdjunto(origen: { uri: string; name?: string; mimeType?: string }): Promise<ArchivoGuardado> {
  if (!HAY_ARCHIVOS) throw new Error(SIN_ARCHIVOS);
  if (origen.mimeType?.startsWith('image/')) return importarImagen(origen.uri, 'adjuntos');
  const ruta = `adjuntos/${randomUUID()}.${extension(origen.name, origen.mimeType)}`;
  carpeta('adjuntos');
  const final = archivoDe(ruta);
  await new File(origen.uri).copy(final);
  return { ruta, bytes: final.size, mime: origen.mimeType ?? 'application/octet-stream' };
}

/** Se llama después del commit. Un fallo deja un huérfano que la limpieza recoge después. */
export function borrarArchivos(rutas: readonly (string | null | undefined)[]): void {
  if (!HAY_ARCHIVOS) return;
  for (const ruta of rutas) {
    if (!ruta) continue;
    try {
      const f = archivoDe(ruta);
      if (f.exists) f.delete();
    } catch {
      // Se reintenta en limpiarHuerfanos.
    }
  }
}

/** Borra de la carpeta interna lo que ninguna fila referencia. Devuelve cuántos archivos quitó. */
export async function limpiarHuerfanos(db: SQLiteDatabase): Promise<number> {
  if (!HAY_ARCHIVOS) return 0;
  const vivas = await rutasReferenciadas(db);
  let borrados = 0;
  for (const nombre of CARPETAS) {
    for (const item of carpeta(nombre).list()) {
      if (item instanceof File && !vivas.has(`${nombre}/${item.name}`)) {
        try {
          item.delete();
          borrados++;
        } catch {
          // Se intenta de nuevo en el siguiente arranque.
        }
      }
    }
  }
  return borrados;
}
