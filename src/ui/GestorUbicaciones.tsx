import { useSQLiteContext } from 'expo-sqlite';
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import type { TipoUbicacion, Ubicacion } from '@/dominio/tipos';
import { descendientes, ruta, type ModoBorrado } from '@/dominio/ubicaciones';
import { eliminarUbicacion, guardarUbicacion } from '@/servicios/acciones';

import { Boton, Campo, Entrada, EntradaSelector, Hoja, OpcionHoja, Pastilla } from './componentes';
import { SelectorUbicacion } from './SelectorUbicacion';
import { mostrarAlerta } from './dialogos';
import { useTema } from './tema';
import { plural, TIPOS_UBICACION } from './textos';

type Borrador = { id?: string; nombre: string; tipo: TipoUbicacion; padre_id: string | null };
type Estado =
  | { hoja: 'ninguna' }
  | { hoja: 'menu'; id: string }
  | { hoja: 'form'; borrador: Borrador; error?: string; eligiendoPadre?: boolean }
  | { hoja: 'borrar'; id: string; modo: 'mover_al_padre' | 'mover_a' | 'eliminar_todo'; destino: string | null; eligiendo?: boolean };

function tipoSugerido(ubicaciones: readonly Ubicacion[], padreId: string | null): TipoUbicacion {
  const padre = ubicaciones.find((u) => u.id === padreId);
  if (!padre) return 'cuarto';
  return padre.tipo === 'cuarto' ? 'mueble' : padre.tipo === 'mueble' ? 'caja' : 'otro';
}

/**
 * Menú, formulario y borrado de ubicaciones. Lo comparten el árbol y la vista de una ubicación.
 * `onEliminada` se llama después de borrar, por si la pantalla actual ya no tiene sentido.
 */
export function useGestorUbicaciones(
  ubicaciones: readonly Ubicacion[],
  objetos: readonly { id: string; ubicacion_id: string | null }[],
  onEliminada?: (id: string) => void,
): { abrirMenu: (id: string) => void; nueva: (padreId: string | null) => void; hojas: ReactNode } {
  const db = useSQLiteContext();
  const t = useTema();
  const [estado, setEstado] = useState<Estado>({ hoja: 'ninguna' });
  const [ocupado, setOcupado] = useState(false);
  const cerrar = () => setEstado({ hoja: 'ninguna' });
  const nombreRuta = (id: string | null, vacio: string) => (id ? ruta(ubicaciones, id).map((u) => u.nombre).join(' / ') : vacio);

  const nueva = (padreId: string | null) =>
    setEstado({ hoja: 'form', borrador: { nombre: '', tipo: tipoSugerido(ubicaciones, padreId), padre_id: padreId } });

  async function ejecutar(tarea: () => Promise<unknown>, despues?: () => void) {
    setOcupado(true);
    try {
      await tarea();
      cerrar();
      despues?.();
    } catch (err) {
      mostrarAlerta('No se pudo guardar', err instanceof Error ? err.message : 'Inténtalo de nuevo.');
    } finally {
      setOcupado(false);
    }
  }

  let hojas: ReactNode = null;

  if (estado.hoja === 'menu') {
    const u = ubicaciones.find((x) => x.id === estado.id);
    hojas = u ? (
      <Hoja visible onCerrar={cerrar} titulo={u.nombre}>
        <OpcionHoja texto="Agregar lugar dentro" icono="plus" onPress={() => nueva(u.id)} />
        <OpcionHoja texto="Editar" icono="edit-2" onPress={() => setEstado({ hoja: 'form', borrador: { id: u.id, nombre: u.nombre, tipo: u.tipo, padre_id: u.padre_id } })} />
        <OpcionHoja texto="Eliminar" icono="trash-2" peligro onPress={() => setEstado({ hoja: 'borrar', id: u.id, modo: 'mover_al_padre', destino: null })} />
      </Hoja>
    ) : null;
  }

  if (estado.hoja === 'form') {
    const { borrador } = estado;
    const cambiar = (c: Partial<Borrador>) => setEstado({ hoja: 'form', borrador: { ...borrador, ...c } });
    const guardar = () => {
      if (!borrador.nombre.trim()) return setEstado({ ...estado, error: 'Escribe un nombre para la ubicación.' });
      ejecutar(() => guardarUbicacion(db, { ...borrador, nombre: borrador.nombre.trim() }));
    };
    hojas = (
      <Hoja visible onCerrar={cerrar} titulo={borrador.id ? 'Editar ubicación' : 'Nueva ubicación'}>
        <Campo etiqueta="Nombre" error={estado.error}>
          <Entrada value={borrador.nombre} onChangeText={(nombre) => cambiar({ nombre })} invalido={!!estado.error} autoFocus returnKeyType="done" onSubmitEditing={guardar} accessibilityLabel="Nombre" />
        </Campo>
        <Campo etiqueta="Tipo">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {(Object.keys(TIPOS_UBICACION) as TipoUbicacion[]).map((tipo) => (
              <Pastilla key={tipo} texto={TIPOS_UBICACION[tipo].nombre} activa={borrador.tipo === tipo} onPress={() => cambiar({ tipo })} />
            ))}
          </View>
        </Campo>
        <Campo etiqueta="Dentro de">
          <EntradaSelector etiqueta="Dentro de" texto={nombreRuta(borrador.padre_id, 'Nivel principal')} onPress={() => setEstado({ ...estado, eligiendoPadre: true })} />
        </Campo>
        <Boton titulo="Guardar" onPress={guardar} ocupado={ocupado} />
        <Boton titulo="Cancelar" variante="contorno" onPress={cerrar} />
        <SelectorUbicacion
          visible={!!estado.eligiendoPadre} titulo="Dentro de" ninguna="Nivel principal" ubicaciones={ubicaciones} actual={borrador.padre_id}
          excluir={borrador.id ? [borrador.id, ...descendientes(ubicaciones, borrador.id)] : []}
          onCerrar={() => setEstado({ ...estado, eligiendoPadre: false })}
          onElegir={(padre_id) => setEstado({ hoja: 'form', borrador: { ...borrador, padre_id } })}
        />
      </Hoja>
    );
  }

  if (estado.hoja === 'borrar') {
    const u = ubicaciones.find((x) => x.id === estado.id);
    if (u) {
      const dentro = descendientes(ubicaciones, u.id);
      const rama = [u.id, ...dentro];
      const nObjetos = objetos.filter((o) => o.ubicacion_id !== null && rama.includes(o.ubicacion_id)).length;
      const vacia = dentro.length === 0 && nObjetos === 0;
      const modo: ModoBorrado = vacia || estado.modo === 'eliminar_todo' ? { tipo: 'eliminar_todo' }
        : estado.modo === 'mover_a' ? { tipo: 'mover_a', destinoId: estado.destino } : { tipo: 'mover_al_padre' };
      const confirmar = () => ejecutar(() => eliminarUbicacion(db, u.id, modo), () => onEliminada?.(u.id));
      const padre = ubicaciones.find((x) => x.id === u.padre_id);
      hojas = (
        <Hoja visible onCerrar={cerrar} titulo={`Eliminar "${u.nombre}"`}>
          {vacia ? (
            <Text style={{ color: t.tinta2, fontSize: 16 }}>Está vacía. No se puede deshacer.</Text>
          ) : (
            <>
              <Text style={{ color: t.tinta2, fontSize: 16, marginBottom: 4 }}>
                Contiene {plural(dentro.length, 'sublugar', 'sublugares')} y {plural(nObjetos, 'objeto', 'objetos')}. Decide qué pasa con ellos.
              </Text>
              <OpcionHoja texto="Mover el contenido un nivel arriba" detalle={`Se queda en ${padre ? padre.nombre : 'el nivel principal'}.`} marcada={estado.modo === 'mover_al_padre'} onPress={() => setEstado({ ...estado, modo: 'mover_al_padre' })} />
              <OpcionHoja texto="Mover a otra ubicación" detalle={estado.modo === 'mover_a' ? `Destino: ${nombreRuta(estado.destino, 'Nivel principal')}` : 'Tú eliges el destino.'} marcada={estado.modo === 'mover_a'} onPress={() => setEstado({ ...estado, modo: 'mover_a', eligiendo: true })} />
              <OpcionHoja texto="Eliminar todo" detalle={`Se borran ${plural(dentro.length, 'sublugar', 'sublugares')} y ${plural(nObjetos, 'objeto', 'objetos')} con sus adjuntos y archivos.`} marcada={estado.modo === 'eliminar_todo'} peligro onPress={() => setEstado({ ...estado, modo: 'eliminar_todo' })} />
            </>
          )}
          <Boton titulo={vacia ? 'Eliminar' : estado.modo === 'eliminar_todo' ? 'Eliminar todo' : 'Mover y eliminar'} variante={vacia || estado.modo === 'eliminar_todo' ? 'peligro' : 'primario'} onPress={confirmar} ocupado={ocupado} style={{ marginTop: 6 }} />
          <Boton titulo="Cancelar" variante="contorno" onPress={cerrar} />
          <SelectorUbicacion
            visible={!!estado.eligiendo} titulo="Mover a" ninguna="Nivel principal" ubicaciones={ubicaciones} actual={estado.destino} excluir={rama}
            onCerrar={() => setEstado({ ...estado, eligiendo: false })}
            onElegir={(destino) => setEstado({ ...estado, destino, eligiendo: false })}
          />
        </Hoja>
      );
    }
  }

  return { abrirMenu: (id) => setEstado({ hoja: 'menu', id }), nueva, hojas };
}
