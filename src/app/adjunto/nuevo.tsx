import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { obtenerObjeto } from '@/datos/objetosRepo';
import type { CategoriaAdjunto, TipoAdjunto } from '@/dominio/tipos';
import { validarUrl } from '@/dominio/url';
import { useConsulta } from '@/hooks/useConsulta';
import { agregarArchivo, agregarEnlace } from '@/servicios/acciones';
import { HAY_ARCHIVOS } from '@/servicios/archivos';
import { Boton, BotonIcono, Campo, Entrada, Icono, Pastilla } from '@/ui/componentes';
import { mostrarAlerta } from '@/ui/dialogos';
import { useTema } from '@/ui/tema';
import { CATEGORIAS_ADJUNTO, tamano } from '@/ui/textos';

type Errores = Partial<Record<'archivo' | 'url' | 'titulo', string>>;

export default function NuevoAdjunto() {
  const { objetoId } = useLocalSearchParams<{ objetoId: string }>();
  const t = useTema();
  const db = useSQLiteContext();
  const router = useRouter();

  const [tipo, setTipo] = useState<TipoAdjunto>(HAY_ARCHIVOS ? 'archivo' : 'enlace');
  const [categoria, setCategoria] = useState<CategoriaAdjunto>(HAY_ARCHIVOS ? 'manual' : 'enlace');
  const [titulo, setTitulo] = useState('');
  const [url, setUrl] = useState('');
  const [archivo, setArchivo] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [guardando, setGuardando] = useState(false);
  const { datos: objeto } = useConsulta((d) => obtenerObjeto(d, objetoId), objetoId);

  const cambiarTipo = (nuevo: TipoAdjunto) => {
    setTipo(nuevo);
    setErrores({});
    if (nuevo === 'enlace' && categoria === 'manual') setCategoria('enlace');
  };

  async function elegirArchivo() {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true });
      if (r.canceled) return;
      setArchivo(r.assets[0]);
      setErrores((p) => ({ ...p, archivo: undefined }));
      if (!titulo.trim()) setTitulo(r.assets[0].name.replace(/\.[^.]+$/, ''));
    } catch {
      mostrarAlerta('No se pudo abrir el selector', 'Inténtalo de nuevo.');
    }
  }

  async function guardar() {
    const err: Errores = {};
    const direccion = tipo === 'enlace' ? validarUrl(url) : null;
    if (tipo === 'archivo' && !archivo) err.archivo = 'Elige un PDF o una imagen.';
    if (tipo === 'enlace' && !direccion) err.url = 'Escribe una dirección válida, por ejemplo https://marca.com/manual.';
    if (!titulo.trim()) err.titulo = 'Ponle un título para reconocerlo.';
    setErrores(err);
    if (Object.keys(err).length) return;

    setGuardando(true);
    try {
      if (tipo === 'archivo' && archivo) {
        await agregarArchivo(db, objetoId, { categoria, titulo: titulo.trim(), origen: { uri: archivo.uri, name: archivo.name, mimeType: archivo.mimeType } });
      } else if (direccion) {
        await agregarEnlace(db, objetoId, { categoria, titulo: titulo.trim(), url: direccion });
      }
      router.back();
    } catch (e) {
      mostrarAlerta('No se pudo agregar el adjunto', e instanceof Error ? e.message : 'Inténtalo de nuevo.');
      setGuardando(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.fondo }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={e.barra}>
          <BotonIcono icono="x" etiqueta="Cerrar sin guardar" onPress={() => router.back()} />
          <Text accessibilityRole="header" style={{ flex: 1, textAlign: 'center', marginRight: 44, color: t.tinta, fontSize: 20, fontWeight: '700' }}>Agregar adjunto</Text>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16 }}>
          {objeto ? <Text style={{ color: t.tinta2, fontSize: 14, marginBottom: 14 }}>Para {objeto.nombre}</Text> : null}
          {HAY_ARCHIVOS ? (
          <View style={[e.segmentos, { backgroundColor: t.tarjeta2 }]}>
            {(['archivo', 'enlace'] as const).map((op) => (
              <Pressable key={op} onPress={() => cambiarTipo(op)} accessibilityRole="button" accessibilityState={{ selected: tipo === op }}
                style={[e.segmento, tipo === op && { backgroundColor: t.tarjeta, elevation: 1 }]}>
                <Text style={{ color: t.tinta, fontWeight: '700', fontSize: 16 }}>{op === 'archivo' ? 'Archivo' : 'Enlace'}</Text>
              </Pressable>
            ))}
          </View>
          ) : (
            <Text style={{ color: t.tinta2, fontSize: 14, marginBottom: 16 }}>La vista previa web solo guarda enlaces. En el teléfono también se adjuntan PDF e imágenes.</Text>
          )}
          <Campo etiqueta="Categoría">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(Object.keys(CATEGORIAS_ADJUNTO) as CategoriaAdjunto[]).map((c) => (
                <Pastilla key={c} texto={CATEGORIAS_ADJUNTO[c]} activa={categoria === c} onPress={() => setCategoria(c)} />
              ))}
            </View>
          </Campo>
          {tipo === 'archivo' ? (
            <Campo etiqueta="Archivo (PDF o imagen)" error={errores.archivo}>
              <Pressable onPress={elegirArchivo} accessibilityRole="button" style={[e.soltar, { borderColor: errores.archivo ? t.mal : t.tinta2, backgroundColor: t.tarjeta }]}>
                <Icono nombre="file-text" tam={28} color={t.tinta2} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.tinta, fontWeight: '700', fontSize: 16 }}>{archivo ? archivo.name : 'Elegir archivo'}</Text>
                  <Text style={{ color: t.tinta2, fontSize: 14 }}>
                    {archivo ? (archivo.size != null ? tamano(archivo.size) : 'Listo para copiar') : 'Se copia dentro de la app para abrirlo sin conexión.'}
                  </Text>
                </View>
              </Pressable>
            </Campo>
          ) : (
            <Campo etiqueta="Dirección web" error={errores.url}>
              <Entrada value={url} onChangeText={(v) => { setUrl(v); setErrores((p) => ({ ...p, url: undefined })); }} invalido={!!errores.url}
                keyboardType="url" autoCapitalize="none" autoCorrect={false} placeholder="https://marca.com/manual" accessibilityLabel="Dirección web" />
            </Campo>
          )}
          <Campo etiqueta="Título" error={errores.titulo}>
            <Entrada value={titulo} onChangeText={(v) => { setTitulo(v); setErrores((p) => ({ ...p, titulo: undefined })); }} invalido={!!errores.titulo}
              placeholder={tipo === 'archivo' ? 'Por ejemplo: Manual de usuario' : 'Por ejemplo: Soporte técnico'} accessibilityLabel="Título" />
          </Campo>
        </ScrollView>
        <View style={[e.acciones, { borderTopColor: t.linea }]}>
          <Boton titulo="Cancelar" variante="contorno" style={{ flex: 1 }} onPress={() => router.back()} />
          <Boton titulo="Agregar adjunto" style={{ flex: 1.4 }} onPress={guardar} ocupado={guardando} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  barra: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 8 },
  segmentos: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 14, marginBottom: 18 },
  segmento: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  soltar: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 72, padding: 14, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed' },
  acciones: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
