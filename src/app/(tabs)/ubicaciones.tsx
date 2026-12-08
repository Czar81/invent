import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { listarObjetos } from '@/datos/objetosRepo';
import { listarUbicaciones } from '@/datos/ubicacionesRepo';
import { hoyLocal } from '@/dominio/fechas';
import { construirArbol, descendientes, type NodoArbol } from '@/dominio/ubicaciones';
import { useConsulta } from '@/hooks/useConsulta';
import { Boton, BotonIcono, Icono, Titulo, Vacio } from '@/ui/componentes';
import { useGestorUbicaciones } from '@/ui/GestorUbicaciones';
import { useTema } from '@/ui/tema';
import { plural, TIPOS_UBICACION } from '@/ui/textos';

export default function ArbolUbicaciones() {
  const t = useTema();
  const router = useRouter();
  const { datos: ubicaciones = [] } = useConsulta(listarUbicaciones, 'ubicaciones');
  const { datos: objetos = [] } = useConsulta((db) => listarObjetos(db, {}, hoyLocal()), 'todos');
  const [abiertos, setAbiertos] = useState<ReadonlySet<string>>(new Set());
  const gestor = useGestorUbicaciones(ubicaciones, objetos);

  const alternar = (id: string) =>
    setAbiertos((previo) => {
      const sig = new Set(previo);
      if (!sig.delete(id)) sig.add(id);
      return sig;
    });
  const contar = (id: string) => {
    const rama = [id, ...descendientes(ubicaciones, id)];
    return objetos.filter((o) => o.ubicacion_id !== null && rama.includes(o.ubicacion_id)).length;
  };

  const nodo = (n: NodoArbol) => {
    const abierto = abiertos.has(n.id);
    return (
      <View key={n.id}>
        <View style={e.fila}>
          {n.hijos.length ? (
            <BotonIcono icono={abierto ? 'chevron-down' : 'chevron-right'} etiqueta={`${abierto ? 'Contraer' : 'Expandir'} ${n.nombre}`} onPress={() => alternar(n.id)} />
          ) : (
            <View style={{ width: 44 }} />
          )}
          <Pressable onPress={() => router.push({ pathname: '/ubicacion/[id]', params: { id: n.id } })} accessibilityRole="button" style={({ pressed }) => [e.principal, pressed && { backgroundColor: t.tarjeta2 }]}>
            <Icono nombre={TIPOS_UBICACION[n.tipo].icono} tam={20} color={t.tinta2} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ color: t.tinta, fontSize: 16, fontWeight: '700' }}>{n.nombre}</Text>
              <Text style={{ color: t.tinta2, fontSize: 14 }}>{plural(contar(n.id), 'objeto', 'objetos')}</Text>
            </View>
          </Pressable>
          <BotonIcono icono="more-vertical" etiqueta={`Opciones de ${n.nombre}`} onPress={() => gestor.abrirMenu(n.id)} />
        </View>
        {abierto && n.hijos.length ? <View style={[e.hijos, { borderLeftColor: t.linea }]}>{n.hijos.map(nodo)}</View> : null}
      </View>
    );
  };

  const arbol = construirArbol(ubicaciones);
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: t.fondo }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 18, paddingBottom: 40 }}>
        <Titulo>Ubicaciones</Titulo>
        <Text style={{ color: t.tinta2, fontSize: 15, marginTop: 4 }}>Cuarto, mueble y espacio donde guardas cada cosa.</Text>
        <Boton titulo="Nueva ubicación" icono="plus" onPress={() => gestor.nueva(null)} style={{ alignSelf: 'flex-start', marginTop: 14, marginBottom: 14 }} />
        {arbol.length ? (
          <View style={{ gap: 12 }}>
            {arbol.map((raiz) => (
              <View key={raiz.id} style={[e.tarjeta, { backgroundColor: t.tarjeta }]}>{nodo(raiz)}</View>
            ))}
          </View>
        ) : (
          <Vacio icono="map-pin" titulo="Sin ubicaciones" texto="Crea un cuarto para empezar, por ejemplo Cocina." />
        )}
      </ScrollView>
      {gestor.hojas}
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  tarjeta: { borderRadius: 20, paddingVertical: 6, paddingLeft: 4, paddingRight: 6 },
  fila: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  principal: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 4, paddingVertical: 6, borderRadius: 12 },
  hijos: { marginLeft: 22, paddingLeft: 4, borderLeftWidth: 2 },
});
