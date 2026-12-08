import type { Ubicacion } from './tipos';

type Mapa = Map<string, Ubicacion>;
const indexar = (us: readonly Ubicacion[]): Mapa => new Map(us.map((u) => [u.id, u]));

/** De la raíz a la ubicación, por ejemplo [Cocina, Alacena, Caja 2]. */
export function ruta(us: readonly Ubicacion[], id: string | null): Ubicacion[] {
  const mapa = indexar(us);
  const out: Ubicacion[] = [];
  const vistos = new Set<string>();
  let actual = id ? mapa.get(id) : undefined;
  while (actual && !vistos.has(actual.id)) {
    vistos.add(actual.id);
    out.unshift(actual);
    actual = actual.padre_id ? mapa.get(actual.padre_id) : undefined;
  }
  return out;
}

export function hijos(us: readonly Ubicacion[], padreId: string | null): Ubicacion[] {
  return us.filter((u) => u.padre_id === padreId);
}

/** Ids de todo lo que cuelga de `id`, sin incluirlo. */
export function descendientes(us: readonly Ubicacion[], id: string): string[] {
  const out: string[] = [];
  const pila = [id];
  while (pila.length) {
    const actual = pila.pop()!;
    for (const h of us) {
      if (h.padre_id === actual && !out.includes(h.id) && h.id !== id) {
        out.push(h.id);
        pila.push(h.id);
      }
    }
  }
  return out;
}

/** Impide ciclos: una ubicación no puede moverse dentro de sí misma ni de un descendiente. */
export function puedeMoverA(us: readonly Ubicacion[], id: string, nuevoPadreId: string | null): boolean {
  if (nuevoPadreId === null) return true;
  if (nuevoPadreId === id) return false;
  if (!us.some((u) => u.id === nuevoPadreId)) return false;
  return !descendientes(us, id).includes(nuevoPadreId);
}

export interface NodoArbol extends Ubicacion {
  hijos: NodoArbol[];
}

export function construirArbol(us: readonly Ubicacion[]): NodoArbol[] {
  const nodos = new Map<string, NodoArbol>(us.map((u) => [u.id, { ...u, hijos: [] }]));
  const raices: NodoArbol[] = [];
  for (const n of nodos.values()) {
    const padre = n.padre_id ? nodos.get(n.padre_id) : undefined;
    (padre ? padre.hijos : raices).push(n);
  }
  const ordenar = (ns: NodoArbol[]) => {
    ns.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    ns.forEach((n) => ordenar(n.hijos));
  };
  ordenar(raices);
  return raices;
}

export type ModoBorrado =
  | { tipo: 'mover_al_padre' }
  | { tipo: 'mover_a'; destinoId: string | null }
  | { tipo: 'eliminar_todo' };

export interface PlanBorrado {
  /** Ubicaciones que se eliminan. */
  ubicacionesAEliminar: string[];
  /** Objetos que se eliminan junto con sus adjuntos y archivos. */
  objetosAEliminar: string[];
  /** Sublugares directos que cambian de padre. */
  ubicacionesAMover: { id: string; nuevoPadreId: string | null }[];
  /** Objetos que cambian de ubicación. */
  objetosAMover: { id: string; nuevaUbicacionId: string | null }[];
}

/**
 * Decide qué se mueve y qué se borra al eliminar una ubicación.
 * Al mover, solo cambia de lugar el contenido directo: los sublugares conservan lo que tienen dentro.
 */
export function planBorrado(
  us: readonly Ubicacion[],
  objetos: readonly { id: string; ubicacion_id: string | null }[],
  id: string,
  modo: ModoBorrado,
): PlanBorrado {
  const u = us.find((x) => x.id === id);
  if (!u) throw new Error(`La ubicación ${id} no existe`);

  if (modo.tipo === 'eliminar_todo') {
    const ids = [id, ...descendientes(us, id)];
    return {
      ubicacionesAEliminar: ids,
      objetosAEliminar: objetos.filter((o) => o.ubicacion_id !== null && ids.includes(o.ubicacion_id)).map((o) => o.id),
      ubicacionesAMover: [],
      objetosAMover: [],
    };
  }

  const destino = modo.tipo === 'mover_al_padre' ? u.padre_id : modo.destinoId;
  if (destino !== null) {
    if (destino === id || descendientes(us, id).includes(destino)) {
      throw new Error('El destino no puede ser la misma ubicación ni algo dentro de ella');
    }
    if (!us.some((x) => x.id === destino)) throw new Error(`El destino ${destino} no existe`);
  }
  return {
    ubicacionesAEliminar: [id],
    objetosAEliminar: [],
    ubicacionesAMover: hijos(us, id).map((h) => ({ id: h.id, nuevoPadreId: destino })),
    objetosAMover: objetos.filter((o) => o.ubicacion_id === id).map((o) => ({ id: o.id, nuevaUbicacionId: destino })),
  };
}
