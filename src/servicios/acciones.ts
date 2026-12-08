import { randomUUID } from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { borrarAdjunto, crearAdjunto } from '@/datos/adjuntosRepo';
import { borrarObjeto, guardarObjeto, obtenerObjeto, type DatosObjeto } from '@/datos/objetosRepo';
import { borrarUbicacion, crearUbicacion, editarUbicacion } from '@/datos/ubicacionesRepo';
import type { CategoriaAdjunto, TipoUbicacion } from '@/dominio/tipos';
import type { ModoBorrado } from '@/dominio/ubicaciones';
import { notificarCambio } from '@/hooks/useConsulta';

import { borrarArchivos, importarAdjunto, importarImagen } from './archivos';
import { sincronizarAvisos } from './avisos';

/** Casos de uso: combinan base de datos, archivos y avisos, en ese orden. */

const reprogramar = (db: SQLiteDatabase, pedirPermiso = false) => sincronizarAvisos(db, { pedirPermiso }).catch(() => false);

export interface FotoNueva {
  uri: string;
  width: number;
  height: number;
}

/** `foto`: undefined la conserva, null la quita, un objeto la reemplaza. */
export async function guardarObjetoCompleto(
  db: SQLiteDatabase,
  datos: Omit<DatosObjeto, 'id' | 'foto_ruta' | 'foto_bytes'> & { id?: string },
  foto: FotoNueva | null | undefined,
): Promise<string> {
  const previo = datos.id ? await obtenerObjeto(db, datos.id) : null;
  let foto_ruta = previo?.foto_ruta ?? null;
  let foto_bytes = previo?.foto_bytes ?? 0;
  let nueva: string | null = null;
  if (foto) {
    const guardada = await importarImagen(foto.uri, 'fotos', foto);
    nueva = foto_ruta = guardada.ruta;
    foto_bytes = guardada.bytes;
  } else if (foto === null) {
    foto_ruta = null;
    foto_bytes = 0;
  }
  const id = datos.id ?? randomUUID();
  try {
    await guardarObjeto(db, { ...datos, id, foto_ruta, foto_bytes });
  } catch (e) {
    borrarArchivos([nueva]);
    throw e;
  }
  if (previo?.foto_ruta && previo.foto_ruta !== foto_ruta) borrarArchivos([previo.foto_ruta]);
  notificarCambio();
  await reprogramar(db, !!datos.garantia_vence);
  return id;
}

export async function eliminarObjeto(db: SQLiteDatabase, id: string): Promise<void> {
  borrarArchivos(await borrarObjeto(db, id));
  notificarCambio();
  await reprogramar(db);
}

export async function agregarArchivo(
  db: SQLiteDatabase,
  objetoId: string,
  datos: { categoria: CategoriaAdjunto; titulo: string; origen: { uri: string; name?: string; mimeType?: string } },
): Promise<void> {
  const guardado = await importarAdjunto(datos.origen);
  try {
    await crearAdjunto(db, {
      id: randomUUID(), objeto_id: objetoId, tipo: 'archivo', categoria: datos.categoria, titulo: datos.titulo,
      ruta_archivo: guardado.ruta, url: null, mime: guardado.mime, tamano_bytes: guardado.bytes,
    });
  } catch (e) {
    borrarArchivos([guardado.ruta]);
    throw e;
  }
  notificarCambio();
}

export async function agregarEnlace(db: SQLiteDatabase, objetoId: string, datos: { categoria: CategoriaAdjunto; titulo: string; url: string }): Promise<void> {
  await crearAdjunto(db, {
    id: randomUUID(), objeto_id: objetoId, tipo: 'enlace', categoria: datos.categoria, titulo: datos.titulo,
    ruta_archivo: null, url: datos.url, mime: null, tamano_bytes: null,
  });
  notificarCambio();
}

export async function eliminarAdjunto(db: SQLiteDatabase, id: string): Promise<void> {
  borrarArchivos([await borrarAdjunto(db, id)]);
  notificarCambio();
}

export async function guardarUbicacion(
  db: SQLiteDatabase,
  datos: { id?: string; nombre: string; tipo: TipoUbicacion; padre_id: string | null },
): Promise<string> {
  const id = datos.id ?? randomUUID();
  if (datos.id) await editarUbicacion(db, id, datos);
  else await crearUbicacion(db, { id, nombre: datos.nombre, tipo: datos.tipo, padre_id: datos.padre_id });
  notificarCambio();
  return id;
}

export async function eliminarUbicacion(db: SQLiteDatabase, id: string, modo: ModoBorrado): Promise<void> {
  borrarArchivos(await borrarUbicacion(db, id, modo));
  notificarCambio();
  await reprogramar(db);
}
