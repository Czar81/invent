import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { listarObjetos } from '@/datos/objetosRepo';
import { listarUbicaciones } from '@/datos/ubicacionesRepo';
import { hoyLocal } from '@/dominio/fechas';
import { hijos } from '@/dominio/ubicaciones';
import { useConsulta } from '@/hooks/useConsulta';
import { Boton, BotonIcono, Cinta, FilaObjeto, Grupo, Pastilla, Titulo, Vacio } from '@/ui/componentes';
import { useGestorUbicaciones } from '@/ui/GestorUbicaciones';
import { useTema } from '@/ui/tema';
import { plural, TIPOS_UBICACION } from '@/ui/textos';

export default function VistaUbicacion() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTema();
  const router = useRouter();
  const hoy = hoyLocal();
  const [incluir, setIncluir] = useState(true);

  const { datos: ubicaciones } = useConsulta(listarUbicaciones, 'ubicaciones');
  const { datos: todos = [] } = useConsulta((db) => listarObjetos(db, {}, hoy), 'todos');
  const { datos: objetos = [] } = useConsulta((db) => listarObjetos(db, { ubicacionId: id, incluirSubniveles: incluir }, hoy), `${id}|${incluir}|${hoy}`);
  const gestor = useGestorUbicaciones(ubicaciones ?? [], todos, (eliminada) => eliminada === id && router.back());

  const ubicacion = ubicaciones?.find((u) => u.id === id);
  if (!ubicaciones) return <View style={{ flex: 1, backgroundColor: t.fondo }} />;
  if (!ubicacion) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.fondo, justifyContent: 'center' }}>
        <Vacio icono="map-pin" titulo="Esta ubicación ya no existe" texto="Puede que la hayas eliminado.">
          <Boton titulo="Volver" variante="contorno" onPress={() => router.back()} />
        </Vacio>
      </SafeAreaView>
    );
  }
  const dentro = hijos(ubicaciones, id);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: t.fondo }}>
      <View style={e.barra}>
        <BotonIcono icono="chevron-left" etiqueta="Volver" onPress={() => router.back()} />
        <BotonIcono icono="more-vertical" etiqueta={`Opciones de ${ubicacion.nombre}`} onPress={() => gestor.abrirMenu(id)} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 40 }}>
        <Titulo>{ubicacion.nombre}</Titulo>
        <Text style={{ color: t.tinta2, fontSize: 15, marginTop: 4, marginBottom: 12 }}>
          {TIPOS_UBICACION[ubicacion.tipo].nombre}, {plural(objetos.length, 'objeto', 'objetos')}
        </Text>
        <Cinta ubicaciones={ubicaciones} id={id} grande />

        {dentro.length ? (
          <>
            <View style={e.dentro}>
              {dentro.map((h) => (
                <Pastilla key={h.id} texto={h.nombre} onPress={() => router.push({ pathname: '/ubicacion/[id]', params: { id: h.id } })} />
              ))}
            </View>
            <View style={[e.interruptor, { backgroundColor: t.tarjeta }]}>
              <Text style={{ flex: 1, color: t.tinta, fontSize: 16 }}>Incluir lo que hay dentro de los sublugares</Text>
              <Switch value={incluir} onValueChange={setIncluir} trackColor={{ true: t.ok, false: t.linea }} accessibilityLabel="Incluir lo que hay dentro de los sublugares" />
            </View>
          </>
        ) : null}

        <View style={{ height: 16 }} />
        {objetos.length ? (
          <Grupo>
            {objetos.map((o) => (
              <FilaObjeto key={o.id} objeto={o} ubicaciones={ubicaciones} hoy={hoy} onPress={() => router.push({ pathname: '/objeto/[id]', params: { id: o.id } })} />
            ))}
          </Grupo>
        ) : (
          <Vacio icono="box" titulo="No hay objetos aquí" texto="Agrega uno y elige esta ubicación.">
            <Boton titulo="Nuevo objeto aquí" icono="plus" onPress={() => router.push({ pathname: '/objeto/editar', params: { ubicacion: id } })} />
          </Vacio>
        )}
      </ScrollView>
      {gestor.hojas}
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  barra: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 4 },
  dentro: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  interruptor: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, minHeight: 56 },
});
