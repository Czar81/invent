import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { listarAdjuntos } from '@/datos/adjuntosRepo';
import { obtenerObjeto } from '@/datos/objetosRepo';
import { listarUbicaciones } from '@/datos/ubicacionesRepo';
import { formatoPrecio } from '@/dominio/dinero';
import { aFecha, hoyLocal, sumarDias } from '@/dominio/fechas';
import { DIAS_POR_VENCER } from '@/dominio/garantia';
import type { Adjunto, Objeto } from '@/dominio/tipos';
import { useConsulta } from '@/hooks/useConsulta';
import { abrirAdjunto } from '@/servicios/abrirAdjunto';
import { eliminarAdjunto, eliminarObjeto } from '@/servicios/acciones';
import { uriDe } from '@/servicios/archivos';
import { Boton, BotonIcono, Cinta, colorGarantia, Grupo, Icono, Vacio } from '@/ui/componentes';
import { mostrarAlerta } from '@/ui/dialogos';
import { conAlfa, useTema, type Tema } from '@/ui/tema';
import { CATEGORIAS, CATEGORIAS_ADJUNTO, fechaCorta, fechaLarga, indiceCategoria, infoGarantia, plural, tamano, tiempoRestante } from '@/ui/textos';

function PanelGarantia({ objeto, hoy, t }: { objeto: Objeto; hoy: string; t: Tema }) {
  const info = infoGarantia(objeto.garantia_vence, hoy);
  if (!objeto.garantia_vence || info.dias === null) {
    return (
      <View style={[e.panel, { backgroundColor: t.tarjeta }]}>
        <View style={e.panelCabeza}>
          <Icono nombre="shield" tam={26} color={t.tinta2} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: t.tinta, fontSize: 19, fontWeight: '700' }}>Sin garantía registrada</Text>
            <Text style={{ color: t.tinta2, fontSize: 15 }}>Agrega la fecha de vencimiento para recibir un aviso.</Text>
          </View>
        </View>
      </View>
    );
  }
  const color = colorGarantia(t, info);
  const fondo = info.estado === 'vigente' ? t.okFondo : info.estado === 'por_vencer' ? t.avisoFondo : t.malFondo;
  const fin = aFecha(objeto.garantia_vence).getTime();
  const inicio = objeto.fecha_compra ? aFecha(objeto.fecha_compra).getTime() : fin - 365 * 86_400_000;
  const avance = fin > inicio ? Math.max(0, Math.min(1, (aFecha(hoy).getTime() - inicio) / (fin - inicio))) : 1;
  const aviso = info.estado === 'vigente' ? `Te avisaremos el ${fechaCorta(sumarDias(objeto.garantia_vence, -DIAS_POR_VENCER))} a las 9:00.`
    : info.estado === 'por_vencer' ? 'Ya está dentro del plazo de aviso de 30 días.' : null;
  return (
    <View style={[e.panel, { backgroundColor: fondo }]}>
      <View style={e.panelCabeza}>
        <Icono nombre={info.icono} tam={26} color={color} />
        <View style={{ flex: 1 }}>
          <Text style={{ color, fontSize: 20, fontWeight: '700' }}>{info.estado === 'vigente' ? tiempoRestante(info.dias) : info.texto}</Text>
          <Text style={{ color, fontSize: 15 }}>Garantía hasta el {fechaLarga(objeto.garantia_vence)}</Text>
        </View>
      </View>
      <View style={[e.barra, { backgroundColor: conAlfa(color, 0.2) }]} accessibilityLabel={`${Math.round(avance * 100)}% del tiempo de garantía transcurrido`}>
        <View style={{ width: `${avance * 100}%`, height: 8, borderRadius: 4, backgroundColor: color }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ color, fontSize: 14 }}>{objeto.fecha_compra ? `Compra ${fechaCorta(objeto.fecha_compra)}` : ''}</Text>
        <Text style={{ color, fontSize: 14 }}>Vence {fechaCorta(objeto.garantia_vence)}</Text>
      </View>
      {aviso ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Icono nombre="bell" tam={17} color={color} />
          <Text style={{ color, fontSize: 14, flex: 1 }}>{aviso}</Text>
        </View>
      ) : null}
    </View>
  );
}

export default function DetalleObjeto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTema();
  const db = useSQLiteContext();
  const router = useRouter();
  const margenes = useSafeAreaInsets();
  const hoy = hoyLocal();

  const { datos: objeto } = useConsulta((d) => obtenerObjeto(d, id), id);
  const { datos: adjuntos = [] } = useConsulta((d) => listarAdjuntos(d, id), id);
  const { datos: ubicaciones = [] } = useConsulta(listarUbicaciones, 'ubicaciones');

  if (objeto === undefined) return <View style={{ flex: 1, backgroundColor: t.fondo }} />;
  if (objeto === null) {
    return (
      <View style={{ flex: 1, backgroundColor: t.fondo, justifyContent: 'center' }}>
        <Vacio icono="box" titulo="Este objeto ya no existe" texto="Puede que lo hayas eliminado.">
          <Boton titulo="Volver" variante="contorno" onPress={() => router.back()} />
        </Vacio>
      </View>
    );
  }

  const i = indiceCategoria(objeto.categoria);
  const color = t.categorias[i];
  const bytes = adjuntos.reduce((s, a) => s + (a.tamano_bytes ?? 0), 0) + objeto.foto_bytes;

  const abrir = (a: Adjunto) => abrirAdjunto(a).catch((err: Error) => mostrarAlerta('No se pudo abrir', err.message));
  const quitarAdjunto = (a: Adjunto) =>
    mostrarAlerta(`Eliminar "${a.titulo}"`, a.tipo === 'archivo' ? 'Se borra también la copia guardada en la app.' : 'Se quita el enlace del objeto.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => eliminarAdjunto(db, a.id) },
    ]);
  const quitarObjeto = () =>
    mostrarAlerta(`Eliminar "${objeto.nombre}"`, `Se borran también ${plural(adjuntos.length, 'adjunto', 'adjuntos')} y sus archivos (${tamano(bytes)}). No se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => { await eliminarObjeto(db, objeto.id); router.back(); } },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: t.fondo }}>
      <ScrollView contentContainerStyle={{ paddingBottom: margenes.bottom + 32 }}>
        <View style={[e.heroe, { backgroundColor: conAlfa(color, 0.17) }]}>
          {objeto.foto_ruta ? (
            <Image source={{ uri: uriDe(objeto.foto_ruta) }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel={`Foto de ${objeto.nombre}`} />
          ) : (
            <Icono nombre={CATEGORIAS[i].icono} tam={84} color={color} />
          )}
        </View>
        <View style={[e.cuerpo, { backgroundColor: t.fondo }]}>
          <Text accessibilityRole="header" style={{ color: t.tinta, fontSize: 30, fontWeight: '800', letterSpacing: -0.5, lineHeight: 34 }}>{objeto.nombre}</Text>
          <Text style={{ color: t.tinta2, fontSize: 15, marginTop: 6, marginBottom: 14 }}>{objeto.categoria ?? 'Sin categoría'}</Text>
          <Cinta ubicaciones={ubicaciones} id={objeto.ubicacion_id} grande />
          <PanelGarantia objeto={objeto} hoy={hoy} t={t} />

          <View style={e.datos}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.tinta2, fontSize: 14 }}>Fecha de compra</Text>
              <Text style={{ color: t.tinta, fontSize: 16, fontWeight: '600' }}>{objeto.fecha_compra ? fechaCorta(objeto.fecha_compra) : 'Sin dato'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.tinta2, fontSize: 14 }}>Precio</Text>
              <Text style={{ color: t.tinta, fontSize: 16, fontWeight: '600' }}>{objeto.precio_centavos != null ? formatoPrecio(objeto.precio_centavos) : 'Sin dato'}</Text>
            </View>
          </View>
          {objeto.notas ? <Text style={[e.notas, { backgroundColor: t.tarjeta, color: t.tinta }]}>{objeto.notas}</Text> : null}

          <View style={e.seccion}>
            <Text accessibilityRole="header" style={{ color: t.tinta, fontSize: 20, fontWeight: '700' }}>Adjuntos</Text>
            <Boton titulo="Agregar adjunto" icono="plus" variante="contorno" onPress={() => router.push({ pathname: '/adjunto/nuevo', params: { objetoId: objeto.id } })} />
          </View>
          {adjuntos.length ? (
            <>
              <Grupo>
                {adjuntos.map((a) => (
                  <View key={a.id} style={e.adjunto}>
                    <Pressable onPress={() => abrir(a)} accessibilityRole="button" accessibilityLabel={`Abrir ${a.titulo}`} style={e.adjuntoPrincipal}>
                      <View style={[e.adjuntoIcono, { backgroundColor: t.tarjeta2 }]}><Icono nombre={a.tipo === 'enlace' ? 'link' : 'file-text'} /></View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: t.tinta, fontSize: 16, fontWeight: '700', lineHeight: 20 }}>{a.titulo}</Text>
                        <Text style={{ color: t.tinta2, fontSize: 14 }}>
                          {CATEGORIAS_ADJUNTO[a.categoria]}{a.tipo === 'enlace' ? ', enlace' : a.tamano_bytes != null ? `, ${tamano(a.tamano_bytes)}` : ''}
                        </Text>
                      </View>
                    </Pressable>
                    <BotonIcono icono="trash-2" etiqueta={`Eliminar ${a.titulo}`} onPress={() => quitarAdjunto(a)} />
                  </View>
                ))}
              </Grupo>
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 10, marginLeft: 4 }}>
                <Icono nombre="hard-drive" tam={17} color={t.tinta2} />
                <Text style={{ color: t.tinta2, fontSize: 14 }}>Este objeto usa {tamano(bytes)}</Text>
              </View>
            </>
          ) : (
            <Vacio icono="file-text" texto="Guarda aquí el manual, la factura o el enlace del fabricante. Los archivos se abren sin conexión." />
          )}

          <Boton titulo="Eliminar objeto" icono="trash-2" variante="texto" color={t.mal} onPress={quitarObjeto} style={{ marginTop: 30, alignSelf: 'center' }} />
        </View>
      </ScrollView>
      <View style={[e.flotantes, { top: margenes.top + 8 }]} pointerEvents="box-none">
        <BotonIcono icono="chevron-left" etiqueta="Volver" flotante onPress={() => router.back()} />
        <BotonIcono icono="edit-2" etiqueta={`Editar ${objeto.nombre}`} flotante onPress={() => router.push({ pathname: '/objeto/editar', params: { id: objeto.id } })} />
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  heroe: { height: 250, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cuerpo: { marginTop: -26, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16, paddingTop: 22 },
  panel: { marginTop: 20, borderRadius: 20, padding: 16, gap: 12 },
  panelCabeza: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  barra: { height: 8, borderRadius: 4, overflow: 'hidden' },
  datos: { flexDirection: 'row', gap: 12, marginTop: 22 },
  notas: { marginTop: 18, padding: 14, borderRadius: 14, fontSize: 16, lineHeight: 24, overflow: 'hidden' },
  seccion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 30, marginBottom: 10 },
  adjunto: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 6, paddingVertical: 8 },
  adjuntoPrincipal: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  adjuntoIcono: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flotantes: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', justifyContent: 'space-between' },
});
