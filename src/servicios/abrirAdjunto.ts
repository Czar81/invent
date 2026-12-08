import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';

import type { Adjunto } from '@/dominio/tipos';

import { archivoDe } from './archivos';

/**
 * Enlaces: navegador dentro de la app. Archivos: visor del sistema (Quick Look en iOS,
 * la app de PDF o imágenes en Android) sobre la copia local, así que funciona sin conexión.
 */
export async function abrirAdjunto(a: Adjunto): Promise<void> {
  if (a.tipo === 'enlace') {
    if (!a.url) throw new Error('El enlace no tiene dirección.');
    await WebBrowser.openBrowserAsync(a.url);
    return;
  }
  if (!a.ruta_archivo) throw new Error('El adjunto no tiene archivo.');
  const archivo = archivoDe(a.ruta_archivo);
  if (!archivo.exists) throw new Error('El archivo ya no está en el dispositivo.');
  const mimeType = a.mime ?? undefined;
  if (await archivo.canPreview({ mimeType })) {
    await archivo.preview({ title: a.titulo, mimeType });
  } else if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(archivo.uri, { mimeType, dialogTitle: a.titulo });
  } else {
    throw new Error('No hay una app instalada que abra este tipo de archivo.');
  }
}
