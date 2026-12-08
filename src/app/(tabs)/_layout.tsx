import { Feather } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { useTema } from '@/ui/tema';

export default function TabsLayout() {
  const t = useTema();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.tinta,
        tabBarInactiveTintColor: t.tinta2,
        tabBarStyle: [{ backgroundColor: t.tarjeta, borderTopColor: t.linea }, Platform.OS === 'web' && { height: 64, paddingBottom: 8 }],
        tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
        sceneStyle: { backgroundColor: t.fondo },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Objetos', tabBarIcon: ({ color }) => <Feather name="box" size={22} color={color as string} /> }} />
      <Tabs.Screen name="ubicaciones" options={{ title: 'Ubicaciones', tabBarIcon: ({ color }) => <Feather name="git-branch" size={22} color={color as string} /> }} />
    </Tabs>
  );
}
