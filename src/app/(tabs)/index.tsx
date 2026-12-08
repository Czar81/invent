import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { cargarEjemplo } from '@/datos/ejemplo';
import { listarObjetos, resumenInventario, type FiltrosObjetos } from '@/datos/objetosRepo';
import { listarUbicaciones } from '@/datos/ubicacionesRepo';
import { hoyLocal } from '@/dominio/fechas';
import type { EstadoGarantia } from '@/dominio/garantia';
import { notificarCambio, useConsulta } from '@/hooks/useConsulta';
import { Boton, BotonIcono, FilaObjeto, Hoja, Icono, OpcionHoja, Pastilla, Titulo, Vacio } from '@/ui/componentes';
import { useTema } from '@/ui/tema';
import { CATEGORIAS, ESTADOS_GARANTIA, plural, tamano } from '@/ui/textos';

type Filtro = 'cuarto' | 'categoria' | 'garantia';

export default function ListaObjetos() {
  const t = useTema();
  const router = useRouter();
  const hoy = hoyLocal();
  const db = useSQLiteContext();

  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const [cuarto, setCuarto] = useState<string | null>(null);
  const [categoria, setCategoria] = useState<string | null>(null);
  const [garantia, setGarantia] = useState<EstadoGarantia | null>(null);
  const [hoja, setHoja] = useState<Filtro | null>(null);

  useEffect(() => {
    const espera = setTimeout(() => setBuscado(texto), 150);
    return () => clearTimeout(espera);
  }, [texto]);

  const filtros: FiltrosObjetos = { texto: buscado, ubicacionId: cuarto ?? undefined, categoria: categoria ?? undefined, garantia: garantia ?? undefined };
  const { datos: ubicaciones = [] } = useConsulta(listarUbicaciones, 'ubicaciones');
  const { datos: objetos } = useConsulta((db) => listarObjetos(db, filtros, hoy), JSON.stringify(filtros) + hoy);
  const { datos: resumen } = useConsulta((db) => resumenInventario(db, hoy), hoy);

  const cuartos = ubicaciones.filter((u) => u.padre_id === null);
  const quitarFiltros = () => { setTexto(''); setBuscado(''); setCuarto(null); setCategoria(null); setGarantia(null); };
  const nuevo = () => router.push('/objeto/editar');

  const cabecera = (
    <View style={e.cabecera}>
      <Titulo>Mi casa</Titulo>
      <Text style={{ color: t.tinta2, fontSize: 15, marginTop: 4 }}>
        {resumen ? `${plural(resumen.objetos, 'objeto', 'objetos')} en ${plural(resumen.ubicaciones, 'lugar', 'lugares')}` : ' '}
      </Text>
      <View style={[e.buscador, { backgroundColor: t.tarjeta, borderColor: t.linea }]}>
        <Icono nombre="search" tam={20} color={t.tinta2} />
        <TextInput
          value={texto} onChangeText={setTexto} placeholder="Buscar por nombre" placeholderTextColor={t.tinta2} accessibilityLabel="Buscar objetos por nombre"
          autoCorrect={false} autoCapitalize="none" returnKeyType="search" style={{ flex: 1, fontSize: 16, color: t.tinta, minHeight: 46 }}
        />
        {texto ? <BotonIcono icono="x" etiqueta="Borrar búsqueda" onPress={() => setTexto('')} /> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 16 }} style={{ marginRight: -16 }}>
        <Pastilla icono="chevron-down" texto={cuarto ? (ubicaciones.find((u) => u.id === cuarto)?.nombre ?? 'Cuarto') : 'Todos los cuartos'} activa={!!cuarto} onPress={() => setHoja('cuarto')} />
        <Pastilla icono="chevron-down" texto={categoria ?? 'Toda categoría'} activa={!!categoria} onPress={() => setHoja('categoria')} />
        <Pastilla icono="chevron-down" texto={garantia ? ESTADOS_GARANTIA[garantia] : 'Toda garantía'} activa={!!garantia} onPress={() => setHoja('garantia')} />
      </ScrollView>
      {resumen && resumen.porVencer > 0 && garantia !== 'por_vencer' ? (
        <Pressable onPress={() => setGarantia('por_vencer')} accessibilityRole="button" style={[e.franja, { backgroundColor: t.acento }]}>
          <Icono nombre="clock" color={t.sobreAcento} />
          <Text style={{ flex: 1, color: t.sobreAcento, fontWeight: '600', fontSize: 16, lineHeight: 21 }}>
            {resumen.porVencer === 1 ? '1 garantía vence' : `${resumen.porVencer} garantías vencen`} en menos de 30 días
          </Text>
          <Icono nombre="chevron-right" color={t.sobreAcento} />
        </Pressable>
      ) : null}
    </View>
  );

  const vacio = !objetos ? undefined : resumen?.objetos === 0 ? (
    <Vacio icono="box" titulo="Todavía no hay objetos" texto="Agrega el primero y anota dónde lo guardaste.">
      <Boton titulo="Nuevo objeto" icono="plus" onPress={nuevo} />
      {__DEV__ || Platform.OS === 'web' ? (
        <Boton titulo="Cargar datos de ejemplo" variante="contorno" onPress={() => cargarEjemplo(db).then(notificarCambio)} />
      ) : null}
    </Vacio>
  ) : (
    <Vacio icono="search" titulo="Sin resultados" texto="Nada coincide con tu búsqueda y filtros. Prueba otra palabra o quita los filtros.">
      <Boton titulo="Quitar filtros" variante="contorno" onPress={quitarFiltros} />
    </Vacio>
  );

  const ultimo = (objetos?.length ?? 0) - 1;
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: t.fondo }}>
      <FlatList
        data={objetos ?? []}
        keyExtractor={(o) => o.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={cabecera}
        ListEmptyComponent={vacio}
        contentContainerStyle={{ paddingBottom: 110 }}
        renderItem={({ item, index }) => (
          <View style={[e.item, { backgroundColor: t.tarjeta, borderTopColor: t.linea }, index === 0 && e.primero, index === ultimo && e.ultimo]}>
            <FilaObjeto objeto={item} ubicaciones={ubicaciones} hoy={hoy} onPress={() => router.push({ pathname: '/objeto/[id]', params: { id: item.id } })} />
          </View>
        )}
        ListFooterComponent={
          resumen && resumen.objetos > 0 ? (
            <View style={e.espacio}>
              <Icono nombre="hard-drive" tam={17} color={t.tinta2} />
              <Text style={{ color: t.tinta2, fontSize: 14, flex: 1 }}>
                {Platform.OS === 'web' ? 'Vista previa web: sin fotos, archivos ni avisos.' : `Adjuntos y fotos: ${tamano(resumen.bytes)} en este dispositivo`}
              </Text>
            </View>
          ) : undefined
        }
      />
      {resumen && resumen.objetos > 0 ? (
        <Pressable onPress={nuevo} accessibilityRole="button" style={({ pressed }) => [e.fab, { backgroundColor: t.acento, opacity: pressed ? 0.85 : 1 }]}>
          <Icono nombre="plus" color={t.sobreAcento} />
          <Text style={{ color: t.sobreAcento, fontWeight: '700', fontSize: 16 }}>Nuevo objeto</Text>
        </Pressable>
      ) : null}

      <Hoja visible={hoja === 'cuarto'} onCerrar={() => setHoja(null)} titulo="Cuarto">
        <OpcionHoja texto="Todos los cuartos" marcada={!cuarto} onPress={() => { setCuarto(null); setHoja(null); }} />
        {cuartos.map((c) => <OpcionHoja key={c.id} texto={c.nombre} icono="home" marcada={cuarto === c.id} onPress={() => { setCuarto(c.id); setHoja(null); }} />)}
      </Hoja>
      <Hoja visible={hoja === 'categoria'} onCerrar={() => setHoja(null)} titulo="Categoría">
        <OpcionHoja texto="Toda categoría" marcada={!categoria} onPress={() => { setCategoria(null); setHoja(null); }} />
        {CATEGORIAS.map((c) => <OpcionHoja key={c.nombre} texto={c.nombre} icono={c.icono} marcada={categoria === c.nombre} onPress={() => { setCategoria(c.nombre); setHoja(null); }} />)}
      </Hoja>
      <Hoja visible={hoja === 'garantia'} onCerrar={() => setHoja(null)} titulo="Garantía">
        <OpcionHoja texto="Toda garantía" marcada={!garantia} onPress={() => { setGarantia(null); setHoja(null); }} />
        {(Object.keys(ESTADOS_GARANTIA) as EstadoGarantia[]).map((g) => <OpcionHoja key={g} texto={ESTADOS_GARANTIA[g]} marcada={garantia === g} onPress={() => { setGarantia(g); setHoja(null); }} />)}
      </Hoja>
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  cabecera: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 14, gap: 0 },
  buscador: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderRadius: 14, paddingLeft: 14, marginTop: 14, marginBottom: 10 },
  franja: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, marginTop: 14 },
  item: { marginHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  primero: { borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 0 },
  ultimo: { borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  espacio: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginTop: 18 },
  fab: { position: 'absolute', right: 16, bottom: 16, minHeight: 56, borderRadius: 28, paddingLeft: 18, paddingRight: 22, flexDirection: 'row', alignItems: 'center', gap: 8, shadowColor: '#000', shadowOpacity: 0.28, shadowRadius: 9, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
});
