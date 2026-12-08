import type { Ubicacion } from '@/dominio/tipos';
import { construirArbol, type NodoArbol } from '@/dominio/ubicaciones';

import { Boton, Hoja, OpcionHoja } from './componentes';
import { TIPOS_UBICACION } from './textos';

/** Árbol de ubicaciones en una hoja, para elegir una. `excluir` oculta ramas completas. */
export function SelectorUbicacion({ visible, onCerrar, onElegir, ubicaciones, actual, excluir = [], titulo = 'Elegir ubicación', ninguna = 'Sin ubicación' }: {
  visible: boolean; onCerrar: () => void; onElegir: (id: string | null) => void; ubicaciones: readonly Ubicacion[];
  actual: string | null; excluir?: readonly string[]; titulo?: string; ninguna?: string;
}) {
  const filas: { nodo: NodoArbol; nivel: number }[] = [];
  const recorrer = (nodos: NodoArbol[], nivel: number) => {
    for (const nodo of nodos) {
      if (excluir.includes(nodo.id)) continue;
      filas.push({ nodo, nivel });
      recorrer(nodo.hijos, nivel + 1);
    }
  };
  recorrer(construirArbol(ubicaciones), 0);
  return (
    <Hoja visible={visible} onCerrar={onCerrar} titulo={titulo}>
      <OpcionHoja texto={ninguna} icono="map-pin" marcada={actual === null} onPress={() => onElegir(null)} />
      {filas.map(({ nodo, nivel }) => (
        <OpcionHoja key={nodo.id} texto={nodo.nombre} icono={TIPOS_UBICACION[nodo.tipo].icono} sangria={nivel} marcada={actual === nodo.id} onPress={() => onElegir(nodo.id)} />
      ))}
      <Boton titulo="Cancelar" variante="contorno" onPress={onCerrar} style={{ marginTop: 6 }} />
    </Hoja>
  );
}
