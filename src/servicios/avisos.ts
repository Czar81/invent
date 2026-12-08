import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { listarGarantiasPendientes } from '@/datos/objetosRepo';
import { aFecha, hoyLocal } from '@/dominio/fechas';
import { diasRestantes, HORA_AVISO, planAvisos } from '@/dominio/garantia';

const CANAL = 'garantias';

/** La vista previa web no tiene avisos locales. */
export const HAY_AVISOS = Platform.OS !== 'web';

if (HAY_AVISOS) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

function texto(nombre: string, dias: number): string {
  if (dias <= 0) return `${nombre}: la garantía vence hoy.`;
  if (dias === 1) return `${nombre}: la garantía vence mañana.`;
  return `${nombre}: la garantía vence en ${dias} días.`;
}

/**
 * Reconciliación idempotente: cancela lo programado y vuelve a programar según la base.
 * Los avisos cuya hora ya pasó se muestran una sola vez (tabla avisos_enviados).
 * Devuelve false si no hay permiso de notificaciones.
 */
export async function sincronizarAvisos(db: SQLiteDatabase, opciones: { pedirPermiso?: boolean } = {}): Promise<boolean> {
  if (!HAY_AVISOS) return false;
  let permiso = await Notifications.getPermissionsAsync();
  if (!permiso.granted && opciones.pedirPermiso && permiso.canAskAgain) {
    permiso = await Notifications.requestPermissionsAsync();
  }
  if (!permiso.granted) return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL, { name: 'Garantías', importance: AndroidImportance.DEFAULT });
  }
  await Notifications.cancelAllScheduledNotificationsAsync();

  const hoy = hoyLocal();
  const plan = planAvisos(await listarGarantiasPendientes(db, hoy), hoy);
  const enviados = new Map(
    (await db.getAllAsync<{ objeto_id: string; garantia_vence: string }>('SELECT objeto_id, garantia_vence FROM avisos_enviados')).map((f) => [f.objeto_id, f.garantia_vence]),
  );
  const ahora = Date.now();

  for (const aviso of plan) {
    const cuando = aFecha(aviso.fechaAviso);
    cuando.setHours(HORA_AVISO, 0, 0, 0);
    const content = { title: 'Garantía por vencer', data: { objetoId: aviso.objetoId } };

    if (cuando.getTime() > ahora) {
      // El texto describe la situación del día en que se entrega.
      await Notifications.scheduleNotificationAsync({
        content: { ...content, body: texto(aviso.nombre, diasRestantes(aviso.vence, aviso.fechaAviso)) },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: cuando, channelId: CANAL },
      });
    } else if (enviados.get(aviso.objetoId) !== aviso.vence) {
      await Notifications.scheduleNotificationAsync({
        content: { ...content, body: texto(aviso.nombre, diasRestantes(aviso.vence, hoy)) },
        trigger: Platform.OS === 'android' ? { channelId: CANAL } : null,
      });
      await db.runAsync(
        'INSERT INTO avisos_enviados (objeto_id, garantia_vence) VALUES (?, ?) ON CONFLICT(objeto_id) DO UPDATE SET garantia_vence = excluded.garantia_vence',
        [aviso.objetoId, aviso.vence],
      );
    }
  }
  return true;
}

/** Id del objeto de una notificación tocada, si lo trae. */
export function objetoDeRespuesta(respuesta: Notifications.NotificationResponse | null): string | null {
  const id = respuesta?.notification.request.content.data?.objetoId;
  return typeof id === 'string' ? id : null;
}
