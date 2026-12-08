import { Feather } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Objeto, Ubicacion } from '@/dominio/tipos';
import { ruta } from '@/dominio/ubicaciones';
import { uriDe } from '@/servicios/archivos';

import { conAlfa, useTema } from './tema';
import { CATEGORIAS, indiceCategoria, infoGarantia, type InfoGarantia, type NombreIcono } from './textos';

export function Icono({ nombre, tam = 22, color }: { nombre: NombreIcono; tam?: number; color?: string }) {
  const t = useTema();
  return <Feather name={nombre} size={tam} color={color ?? t.tinta} />;
}

/** La ruta de una ubicación como cinta de rotuladora, con la punta cortada. */
export function Cinta({ ubicaciones, id, grande }: { ubicaciones: readonly Ubicacion[]; id: string | null; grande?: boolean }) {
  const t = useTema();
  const nombres = ruta(ubicaciones, id).map((u) => u.nombre);
  if (!nombres.length) {
    return (
      <View style={[e.cintaVacia, { borderColor: t.linea }]}>
        <Text style={{ color: t.tinta2, fontSize: 13 }}>Sin ubicación</Text>
      </View>
    );
  }
  const alto = grande ? 34 : 24;
  const visibles = !grande && nombres.length > 2 ? ['…', ...nombres.slice(-2)] : nombres;
  return (
    <View style={e.cintaFila} accessible accessibilityLabel={`Ubicación: ${nombres.join(', ')}`}>
      <View style={[e.cinta, { backgroundColor: t.cinta, height: alto, paddingLeft: grande ? 12 : 9, paddingRight: grande ? 8 : 5 }]}>
        <Text numberOfLines={1} ellipsizeMode="head" style={{ color: t.sobreCinta, fontWeight: '600', fontSize: grande ? 15 : 12.5, letterSpacing: 0.3 }}>
          {visibles.join('  ›  ')}
        </Text>
      </View>
      <View style={{ width: 0, height: alto, borderTopWidth: alto / 2, borderBottomWidth: alto / 2, borderRightWidth: 7, borderTopColor: t.cinta, borderBottomColor: t.cinta, borderRightColor: 'transparent' }} />
    </View>
  );
}

export function Mosaico({ objeto, tam = 56 }: { objeto: Pick<Objeto, 'categoria' | 'foto_ruta'>; tam?: number }) {
  const t = useTema();
  const i = indiceCategoria(objeto.categoria);
  const color = t.categorias[i];
  return (
    <View style={{ width: tam, height: tam, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: conAlfa(color, 0.17) }}>
      {objeto.foto_ruta ? <Image source={{ uri: uriDe(objeto.foto_ruta) }} style={{ width: tam, height: tam }} /> : <Icono nombre={CATEGORIAS[i].icono} tam={tam * 0.46} color={color} />}
    </View>
  );
}

export function colorGarantia(t: ReturnType<typeof useTema>, info: InfoGarantia): string {
  return info.estado === 'vigente' ? t.ok : info.estado === 'por_vencer' ? t.aviso : info.estado === 'vencida' ? t.mal : t.tinta2;
}

export function LineaGarantia({ info }: { info: InfoGarantia }) {
  const t = useTema();
  if (info.estado === 'sin_garantia') return null;
  const color = colorGarantia(t, info);
  return (
    <View style={e.lineaGar}>
      <Icono nombre={info.icono} tam={15} color={color} />
      <Text style={{ color, fontSize: 14, fontWeight: '600' }}>{info.texto}</Text>
    </View>
  );
}

export function FilaObjeto({ objeto, ubicaciones, hoy, onPress }: { objeto: Objeto; ubicaciones: readonly Ubicacion[]; hoy: string; onPress: () => void }) {
  const t = useTema();
  const info = infoGarantia(objeto.garantia_vence, hoy);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [e.fila, { backgroundColor: pressed ? t.tarjeta2 : t.tarjeta }]}>
      <Mosaico objeto={objeto} />
      <View style={e.filaCuerpo}>
        <Text style={{ color: t.tinta, fontSize: 16.5, fontWeight: '700', lineHeight: 21 }}>{objeto.nombre}</Text>
        <Cinta ubicaciones={ubicaciones} id={objeto.ubicacion_id} />
        <LineaGarantia info={info} />
      </View>
    </Pressable>
  );
}

/** Grupo de filas con esquinas redondeadas y separadores. */
export function Grupo({ children, style }: { children: ReactNode[] | ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTema();
  const hijos = (Array.isArray(children) ? children : [children]).filter(Boolean);
  return (
    <View style={[e.grupo, { backgroundColor: t.tarjeta }, style]}>
      {hijos.map((h, i) => (
        <View key={i} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.linea }}>{h}</View>
      ))}
    </View>
  );
}

type Variante = 'primario' | 'contorno' | 'peligro' | 'texto';
export function Boton({ titulo, onPress, variante = 'primario', icono, ocupado, style, color }: {
  titulo: string; onPress: () => void; variante?: Variante; icono?: NombreIcono; ocupado?: boolean; style?: StyleProp<ViewStyle>; color?: string;
}) {
  const t = useTema();
  const fondo = variante === 'primario' ? t.acento : variante === 'peligro' ? t.peligro : variante === 'contorno' ? t.tarjeta : 'transparent';
  const tinta = color ?? (variante === 'primario' ? t.sobreAcento : variante === 'peligro' ? '#FFFFFF' : t.tinta);
  return (
    <Pressable
      onPress={onPress} disabled={ocupado} accessibilityRole="button" accessibilityState={{ busy: !!ocupado, disabled: !!ocupado }}
      style={({ pressed }) => [e.boton, { backgroundColor: fondo, borderColor: variante === 'contorno' ? t.linea : 'transparent', opacity: pressed || ocupado ? 0.7 : 1 }, variante === 'texto' && e.botonTexto, style]}>
      {ocupado ? <ActivityIndicator color={tinta} /> : icono ? <Icono nombre={icono} tam={20} color={tinta} /> : null}
      <Text style={{ color: tinta, fontWeight: '700', fontSize: 16 }}>{titulo}</Text>
    </Pressable>
  );
}

export function BotonIcono({ icono, etiqueta, onPress, flotante, color }: { icono: NombreIcono; etiqueta: string; onPress: () => void; flotante?: boolean; color?: string }) {
  const t = useTema();
  return (
    <Pressable
      onPress={onPress} accessibilityRole="button" accessibilityLabel={etiqueta} hitSlop={4}
      style={({ pressed }) => [e.botonIcono, flotante && [e.flotante, { backgroundColor: t.tarjeta }], pressed && { opacity: 0.6 }]}>
      <Icono nombre={icono} color={color} />
    </Pressable>
  );
}

export function Campo({ etiqueta, error, children }: { etiqueta: string; error?: string | null; children: ReactNode }) {
  const t = useTema();
  return (
    <View style={e.campo}>
      <Text style={{ color: t.tinta, fontSize: 14, fontWeight: '600' }}>{etiqueta}</Text>
      {children}
      {error ? (
        <View style={e.error} accessibilityLiveRegion="polite">
          <Icono nombre="alert-triangle" tam={15} color={t.mal} />
          <Text style={{ color: t.mal, fontSize: 14, flex: 1 }}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

export function Entrada({ invalido, style, ...props }: TextInputProps & { invalido?: boolean }) {
  const t = useTema();
  return (
    <TextInput
      placeholderTextColor={t.tinta2} {...props}
      style={[e.entrada, { borderColor: invalido ? t.mal : t.linea, backgroundColor: t.tarjeta, color: t.tinta }, props.multiline && e.multilinea, style]}
    />
  );
}

/** Botón con aspecto de campo, para abrir un selector. */
export function EntradaSelector({ texto, onPress, etiqueta, vacio }: { texto: string; onPress: () => void; etiqueta: string; vacio?: boolean }) {
  const t = useTema();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${etiqueta}: ${texto}`} style={[e.entrada, e.selector, { borderColor: t.linea, backgroundColor: t.tarjeta }]}>
      <Text numberOfLines={1} style={{ color: vacio ? t.tinta2 : t.tinta, fontSize: 16, flex: 1 }}>{texto}</Text>
      <Icono nombre="chevron-right" tam={20} color={t.tinta2} />
    </Pressable>
  );
}

export function Pastilla({ texto, activa, onPress, icono }: { texto: string; activa?: boolean; onPress: () => void; icono?: NombreIcono }) {
  const t = useTema();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!activa }}
      style={[e.pastilla, { backgroundColor: activa ? t.tinta : t.tarjeta, borderColor: activa ? t.tinta : t.linea }]}>
      <Text style={{ color: activa ? t.fondo : t.tinta, fontWeight: '600', fontSize: 15 }}>{texto}</Text>
      {icono ? <Icono nombre={icono} tam={16} color={activa ? t.fondo : t.tinta} /> : null}
    </Pressable>
  );
}

/** Hoja inferior modal. */
export function Hoja({ visible, onCerrar, titulo, children }: { visible: boolean; onCerrar: () => void; titulo: string; children: ReactNode }) {
  const t = useTema();
  const margenes = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={e.hojaFondo}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: t.velo }]} onPress={onCerrar} accessibilityLabel="Cerrar" accessibilityRole="button" />
        <View style={[e.hoja, { backgroundColor: t.tarjeta, paddingBottom: margenes.bottom + 18 }]} accessibilityViewIsModal>
          <View style={[e.asa, { backgroundColor: t.linea }]} />
          <Text accessibilityRole="header" style={{ color: t.tinta, fontSize: 20, fontWeight: '700', marginBottom: 10 }}>{titulo}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function OpcionHoja({ texto, detalle, icono, marcada, onPress, sangria = 0, peligro }: {
  texto: string; detalle?: string; icono?: NombreIcono; marcada?: boolean; onPress: () => void; sangria?: number; peligro?: boolean;
}) {
  const t = useTema();
  const color = peligro ? t.mal : t.tinta;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!marcada }}
      style={({ pressed }) => [e.opcion, { paddingLeft: 8 + sangria * 22, backgroundColor: pressed || marcada ? t.tarjeta2 : 'transparent' }]}>
      {icono ? <Icono nombre={icono} tam={20} color={peligro ? t.mal : t.tinta2} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color, fontSize: 16, fontWeight: marcada ? '700' : '500' }}>{texto}</Text>
        {detalle ? <Text style={{ color: t.tinta2, fontSize: 14 }}>{detalle}</Text> : null}
      </View>
      {marcada ? <Icono nombre="check" tam={20} color={t.ok} /> : null}
    </Pressable>
  );
}

export function Vacio({ icono, titulo, texto, children }: { icono: NombreIcono; titulo?: string; texto: string; children?: ReactNode }) {
  const t = useTema();
  return (
    <View style={e.vacio}>
      <Icono nombre={icono} tam={38} color={t.tinta2} />
      {titulo ? <Text style={{ color: t.tinta, fontSize: 20, fontWeight: '700', textAlign: 'center' }}>{titulo}</Text> : null}
      <Text style={{ color: t.tinta2, fontSize: 16, textAlign: 'center', lineHeight: 23 }}>{texto}</Text>
      {children}
    </View>
  );
}

export function Titulo({ children }: { children: string }) {
  const t = useTema();
  return <Text accessibilityRole="header" style={{ color: t.tinta, fontSize: 32, fontWeight: '800', letterSpacing: -0.6, lineHeight: 36 }}>{children}</Text>;
}

const e = StyleSheet.create({
  cintaFila: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%' },
  cinta: { justifyContent: 'center', borderTopLeftRadius: 2, borderBottomLeftRadius: 2, flexShrink: 1 },
  cintaVacia: { borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 4, paddingHorizontal: 9, paddingVertical: 2, alignSelf: 'flex-start' },
  lineaGar: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 16 },
  filaCuerpo: { flex: 1, gap: 5, alignItems: 'flex-start' },
  grupo: { borderRadius: 20, overflow: 'hidden' },
  boton: { minHeight: 48, paddingHorizontal: 20, borderRadius: 14, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  botonTexto: { minHeight: 44, paddingHorizontal: 12 },
  botonIcono: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  flotante: { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  campo: { gap: 6, marginBottom: 16 },
  error: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  entrada: { minHeight: 48, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, fontSize: 16 },
  multilinea: { minHeight: 96, paddingVertical: 12, textAlignVertical: 'top' },
  selector: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pastilla: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', gap: 6 },
  hojaFondo: { flex: 1, justifyContent: 'flex-end' },
  hoja: { maxHeight: '88%', borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 8 },
  asa: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: 4, marginBottom: 14 },
  opcion: { minHeight: 48, borderRadius: 12, paddingRight: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 12 },
  vacio: { alignItems: 'center', gap: 10, paddingHorizontal: 32, paddingVertical: 28 },
});
