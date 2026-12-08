import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { NOMBRE_BD, prepararBD } from '@/datos/db';
import { limpiarHuerfanos } from '@/servicios/archivos';
import { HAY_AVISOS, objetoDeRespuesta, sincronizarAvisos } from '@/servicios/avisos';
import { useTema } from '@/ui/tema';

/** Tareas de arranque: limpiar archivos huérfanos, reprogramar avisos y abrir el objeto de un aviso tocado. */
function Arranque() {
  const db = useSQLiteContext();
  const router = useRouter();

  useEffect(() => {
    limpiarHuerfanos(db).catch(() => undefined);
    const sincronizar = () => sincronizarAvisos(db).catch(() => false);
    sincronizar();
    const estado = AppState.addEventListener('change', (s) => s === 'active' && sincronizar());

    const abrir = (respuesta: Notifications.NotificationResponse | null) => {
      const id = objetoDeRespuesta(respuesta);
      if (id) router.push({ pathname: '/objeto/[id]', params: { id } });
    };
    if (!HAY_AVISOS) return () => estado.remove();
    abrir(Notifications.getLastNotificationResponse());
    const toques = Notifications.addNotificationResponseReceivedListener(abrir);
    return () => {
      estado.remove();
      toques.remove();
    };
  }, [db, router]);

  return null;
}

export default function RootLayout() {
  const t = useTema();
  return (
    <SQLiteProvider databaseName={NOMBRE_BD} onInit={prepararBD}>
      <StatusBar style="auto" />
      <Arranque />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.fondo } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="objeto/[id]" />
        <Stack.Screen name="objeto/editar" options={{ presentation: 'modal' }} />
        <Stack.Screen name="adjunto/nuevo" options={{ presentation: 'modal' }} />
        <Stack.Screen name="ubicacion/[id]" />
      </Stack>
    </SQLiteProvider>
  );
}
