import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { obtenerObjeto } from '@/datos/objetosRepo';
import { listarUbicaciones } from '@/datos/ubicacionesRepo';
import { aCentavos } from '@/dominio/dinero';
import { hoyLocal, sumarAnios, type FechaISO } from '@/dominio/fechas';
import { ruta } from '@/dominio/ubicaciones';
import { useConsulta } from '@/hooks/useConsulta';
import { guardarObjetoCompleto, type FotoNueva } from '@/servicios/acciones';
import { HAY_ARCHIVOS, uriDe } from '@/servicios/archivos';
import { CampoFecha } from '@/ui/CampoFecha';
import { Boton, BotonIcono, Campo, Entrada, EntradaSelector, Hoja, Icono, OpcionHoja, Pastilla } from '@/ui/componentes';
import { SelectorUbicacion } from '@/ui/SelectorUbicacion';
import { mostrarAlerta } from '@/ui/dialogos';
import { useTema } from '@/ui/tema';
import { CATEGORIAS } from '@/ui/textos';

interface Formulario {
  nombre: string;
  categoria: string | null;
  ubicacion_id: string | null;
  fecha_compra: FechaISO | null;
  precio: string;
  garantia_vence: FechaISO | null;
  notas: string;
}
type Errores = Partial<Record<'nombre' | 'precio' | 'garantia_vence', string>>;

export default function EditarObjeto() {
  const { id, ubicacion } = useLocalSearchParams<{ id?: string; ubicacion?: string }>();
  const t = useTema();
  const db = useSQLiteContext();
  const router = useRouter();

  const [f, setF] = useState<Formulario>({ nombre: '', categoria: null, ubicacion_id: ubicacion ?? null, fecha_compra: null, precio: '', garantia_vence: null, notas: '' });
  const [errores, setErrores] = useState<Errores>({});
  const [fotoActual, setFotoActual] = useState<string | null>(null);
  /** undefined: sin cambios. null: quitarla. Objeto: foto nueva. */
  const [foto, setFoto] = useState<FotoNueva | null | undefined>(undefined);
  const [hoja, setHoja] = useState<'categoria' | 'ubicacion' | null>(null);
  const [guardando, setGuardando] = useState(false);
  const { datos: ubicaciones = [] } = useConsulta(listarUbicaciones, 'ubicaciones');

  useEffect(() => {
    if (!id) return;
    obtenerObjeto(db, id).then((o) => {
      if (!o) return;
      setF({
        nombre: o.nombre, categoria: o.categoria, ubicacion_id: o.ubicacion_id, fecha_compra: o.fecha_compra,
        precio: o.precio_centavos != null ? (o.precio_centavos / 100).toFixed(2).replace(/\.00$/, '') : '',
        garantia_vence: o.garantia_vence, notas: o.notas ?? '',
      });
      setFotoActual(o.foto_ruta);
    });
  }, [db, id]);

  const cambiar = (c: Partial<Formulario>) => {
    setF((previo) => ({ ...previo, ...c }));
    setErrores((previo) => {
      const sig = { ...previo };
      (Object.keys(c) as (keyof Formulario)[]).forEach((k) => delete sig[k as keyof Errores]);
      return sig;
    });
  };

  async function elegirFoto(desde: 'camara' | 'galeria') {
    try {
      if (desde === 'camara') {
        const permiso = await ImagePicker.requestCameraPermissionsAsync();
        if (!permiso.granted) return mostrarAlerta('Sin acceso a la cámara', 'Actívalo en los ajustes del sistema para tomar fotos.');
      }
      const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
      const r = desde === 'camara' ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
      if (!r.canceled && r.assets[0]) setFoto({ uri: r.assets[0].uri, width: r.assets[0].width, height: r.assets[0].height });
    } catch {
      mostrarAlerta('No se pudo abrir la foto', 'Inténtalo de nuevo.');
    }
  }

  async function guardar() {
    const err: Errores = {};
    const nombre = f.nombre.trim();
    if (!nombre) err.nombre = 'Escribe un nombre para encontrarlo después.';
    const centavos = f.precio.trim() ? aCentavos(f.precio) : null;
    if (f.precio.trim() && centavos === null) err.precio = 'Escribe solo números, por ejemplo 1299.50.';
    if (f.garantia_vence && f.fecha_compra && f.garantia_vence < f.fecha_compra) err.garantia_vence = 'La garantía no puede vencer antes de la compra.';
    setErrores(err);
    if (Object.keys(err).length) return;

    setGuardando(true);
    try {
      const nuevoId = await guardarObjetoCompleto(
        db,
        { id, nombre, categoria: f.categoria, ubicacion_id: f.ubicacion_id, fecha_compra: f.fecha_compra, precio_centavos: centavos, garantia_vence: f.garantia_vence, notas: f.notas.trim() || null },
        foto,
      );
      if (id) router.back();
      else router.replace({ pathname: '/objeto/[id]', params: { id: nuevoId } });
    } catch (e) {
      mostrarAlerta('No se pudo guardar', e instanceof Error ? e.message : 'Inténtalo de nuevo.');
      setGuardando(false);
    }
  }

  const vista = foto ? foto.uri : foto === null ? null : fotoActual ? uriDe(fotoActual) : null;
  const nombreUbicacion = ruta(ubicaciones, f.ubicacion_id).map((u) => u.nombre).join(' / ');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.fondo }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={e.barra}>
          <BotonIcono icono="x" etiqueta="Cerrar sin guardar" onPress={() => router.back()} />
          <Text accessibilityRole="header" style={{ flex: 1, textAlign: 'center', marginRight: 44, color: t.tinta, fontSize: 20, fontWeight: '700' }}>{id ? 'Editar objeto' : 'Nuevo objeto'}</Text>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16 }}>
          {HAY_ARCHIVOS ? (
          <View style={e.foto}>
            <View style={[e.fotoVista, { borderColor: t.tinta2, backgroundColor: t.tarjeta }, !!vista && { borderWidth: 0 }]}>
              {vista ? <Image source={{ uri: vista }} style={{ width: 104, height: 104 }} accessibilityLabel="Vista previa de la foto" /> : <Icono nombre="camera" tam={30} color={t.tinta2} />}
            </View>
            <View style={{ flex: 1, alignItems: 'flex-start' }}>
              <Boton titulo="Tomar foto" variante="texto" icono="camera" onPress={() => elegirFoto('camara')} />
              <Boton titulo="Elegir de la galería" variante="texto" icono="image" onPress={() => elegirFoto('galeria')} />
              {vista ? <Boton titulo="Quitar foto" variante="texto" icono="x" onPress={() => setFoto(null)} /> : <Text style={{ color: t.tinta2, fontSize: 14, marginLeft: 12 }}>Se comprime antes de guardarse.</Text>}
            </View>
          </View>
          ) : (
            <Text style={{ color: t.tinta2, fontSize: 14, marginBottom: 16 }}>La vista previa web no guarda fotos. En el teléfono aquí se toma o elige la foto.</Text>
          )}

          <Campo etiqueta="Nombre" error={errores.nombre}>
            <Entrada value={f.nombre} onChangeText={(nombre) => cambiar({ nombre })} invalido={!!errores.nombre} accessibilityLabel="Nombre" autoCorrect={false} />
          </Campo>
          <Campo etiqueta="Categoría">
            <EntradaSelector etiqueta="Categoría" texto={f.categoria ?? 'Sin categoría'} vacio={!f.categoria} onPress={() => setHoja('categoria')} />
          </Campo>
          <Campo etiqueta="Ubicación">
            <EntradaSelector etiqueta="Ubicación" texto={nombreUbicacion || 'Elegir ubicación'} vacio={!nombreUbicacion} onPress={() => setHoja('ubicacion')} />
          </Campo>
          <CampoFecha etiqueta="Fecha de compra" valor={f.fecha_compra} onCambiar={(fecha_compra) => cambiar({ fecha_compra })} />
          <Campo etiqueta="Precio" error={errores.precio}>
            <Entrada value={f.precio} onChangeText={(precio) => cambiar({ precio })} invalido={!!errores.precio} keyboardType="decimal-pad" placeholder="0.00" accessibilityLabel="Precio" />
          </Campo>
          <CampoFecha etiqueta="Vencimiento de la garantía" valor={f.garantia_vence} onCambiar={(garantia_vence) => cambiar({ garantia_vence })} error={errores.garantia_vence} />
          <View style={e.rapidos} accessibilityLabel="Calcular vencimiento desde la compra">
            {[1, 2, 3].map((n) => (
              <Pastilla key={n} texto={`${n === 1 ? '1 año' : `${n} años`} desde la compra`} onPress={() => cambiar({ garantia_vence: sumarAnios(f.fecha_compra ?? hoyLocal(), n) })} />
            ))}
          </View>
          <Campo etiqueta="Notas">
            <Entrada value={f.notas} onChangeText={(notas) => cambiar({ notas })} multiline accessibilityLabel="Notas" />
          </Campo>
        </ScrollView>
        <View style={[e.acciones, { borderTopColor: t.linea }]}>
          <Boton titulo="Cancelar" variante="contorno" style={{ flex: 1 }} onPress={() => router.back()} />
          <Boton titulo="Guardar" style={{ flex: 1 }} onPress={guardar} ocupado={guardando} />
        </View>
      </KeyboardAvoidingView>

      <Hoja visible={hoja === 'categoria'} onCerrar={() => setHoja(null)} titulo="Categoría">
        <OpcionHoja texto="Sin categoría" marcada={!f.categoria} onPress={() => { cambiar({ categoria: null }); setHoja(null); }} />
        {CATEGORIAS.map((c) => <OpcionHoja key={c.nombre} texto={c.nombre} icono={c.icono} marcada={f.categoria === c.nombre} onPress={() => { cambiar({ categoria: c.nombre }); setHoja(null); }} />)}
      </Hoja>
      <SelectorUbicacion visible={hoja === 'ubicacion'} ubicaciones={ubicaciones} actual={f.ubicacion_id} onCerrar={() => setHoja(null)} onElegir={(ubicacion_id) => { cambiar({ ubicacion_id }); setHoja(null); }} />
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  barra: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 8 },
  foto: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 20 },
  fotoVista: { width: 104, height: 104, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  rapidos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -6, marginBottom: 16 },
  acciones: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
