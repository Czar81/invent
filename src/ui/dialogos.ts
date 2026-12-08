import { Alert, Platform, type AlertButton } from 'react-native';

/**
 * Igual que Alert.alert. En la vista previa web, donde Alert no hace nada,
 * usa los diálogos del navegador: confirmar ejecuta el primer botón que no sea "cancelar".
 */
export function mostrarAlerta(titulo: string, mensaje?: string, botones?: AlertButton[]): void {
  if (Platform.OS !== 'web') {
    Alert.alert(titulo, mensaje, botones);
    return;
  }
  const texto = mensaje ? `${titulo}\n\n${mensaje}` : titulo;
  const accion = botones?.find((b) => b.style !== 'cancel');
  if (accion && botones && botones.length > 1) {
    if (window.confirm(texto)) accion.onPress?.();
  } else {
    window.alert(texto);
    accion?.onPress?.();
  }
}
