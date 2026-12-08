import type { Ubicacion } from '../tipos';
import { construirArbol, descendientes, planBorrado, puedeMoverA, ruta } from '../ubicaciones';

const u = (id: string, padre_id: string | null = null, tipo: Ubicacion['tipo'] = 'otro'): Ubicacion => ({ id, nombre: id, tipo, padre_id });

// cocina > alacena > caja ; cocina > fregadero ; sala
const US = [u('cocina'), u('alacena', 'cocina'), u('caja', 'alacena'), u('fregadero', 'cocina'), u('sala')];
const OBJ = [
  { id: 'licuadora', ubicacion_id: 'caja' },
  { id: 'cafetera', ubicacion_id: 'alacena' },
  { id: 'jabon', ubicacion_id: 'cocina' },
  { id: 'tele', ubicacion_id: 'sala' },
  { id: 'suelto', ubicacion_id: null },
];

describe('ruta', () => {
  it('va de la raíz a la ubicación', () => {
    expect(ruta(US, 'caja').map((x) => x.id)).toEqual(['cocina', 'alacena', 'caja']);
  });
  it('es vacía sin ubicación o si no existe', () => {
    expect(ruta(US, null)).toEqual([]);
    expect(ruta(US, 'nada')).toEqual([]);
  });
  it('no se cuelga si los datos traen un ciclo', () => {
    const ciclo = [u('a', 'b'), u('b', 'a')];
    expect(ruta(ciclo, 'a').map((x) => x.id)).toEqual(['b', 'a']);
  });
});

describe('descendientes', () => {
  it('incluye todos los niveles y no la propia ubicación', () => {
    expect(descendientes(US, 'cocina').sort()).toEqual(['alacena', 'caja', 'fregadero']);
    expect(descendientes(US, 'caja')).toEqual([]);
  });
});

describe('puedeMoverA', () => {
  it('permite mover al nivel principal o a otra rama', () => {
    expect(puedeMoverA(US, 'alacena', null)).toBe(true);
    expect(puedeMoverA(US, 'alacena', 'sala')).toBe(true);
  });
  it('impide moverse dentro de sí misma', () => {
    expect(puedeMoverA(US, 'alacena', 'alacena')).toBe(false);
  });
  it('impide moverse dentro de un descendiente', () => {
    expect(puedeMoverA(US, 'cocina', 'caja')).toBe(false);
    expect(puedeMoverA(US, 'alacena', 'caja')).toBe(false);
  });
  it('rechaza un destino que no existe', () => {
    expect(puedeMoverA(US, 'alacena', 'nada')).toBe(false);
  });
});

describe('construirArbol', () => {
  it('anida los hijos y ordena por nombre', () => {
    const arbol = construirArbol(US);
    expect(arbol.map((n) => n.id)).toEqual(['cocina', 'sala']);
    expect(arbol[0].hijos.map((n) => n.id)).toEqual(['alacena', 'fregadero']);
    expect(arbol[0].hijos[0].hijos.map((n) => n.id)).toEqual(['caja']);
  });
});

describe('planBorrado', () => {
  it('eliminar todo borra la rama completa con sus objetos', () => {
    const plan = planBorrado(US, OBJ, 'cocina', { tipo: 'eliminar_todo' });
    expect(plan.ubicacionesAEliminar.sort()).toEqual(['alacena', 'caja', 'cocina', 'fregadero']);
    expect(plan.objetosAEliminar.sort()).toEqual(['cafetera', 'jabon', 'licuadora']);
    expect(plan.objetosAMover).toEqual([]);
  });
  it('mover al padre sube solo el contenido directo', () => {
    const plan = planBorrado(US, OBJ, 'alacena', { tipo: 'mover_al_padre' });
    expect(plan.ubicacionesAEliminar).toEqual(['alacena']);
    expect(plan.objetosAEliminar).toEqual([]);
    expect(plan.ubicacionesAMover).toEqual([{ id: 'caja', nuevoPadreId: 'cocina' }]);
    expect(plan.objetosAMover).toEqual([{ id: 'cafetera', nuevaUbicacionId: 'cocina' }]);
  });
  it('mover al padre desde la raíz deja el contenido en el nivel principal', () => {
    const plan = planBorrado(US, OBJ, 'cocina', { tipo: 'mover_al_padre' });
    expect(plan.ubicacionesAMover).toEqual([
      { id: 'alacena', nuevoPadreId: null },
      { id: 'fregadero', nuevoPadreId: null },
    ]);
    expect(plan.objetosAMover).toEqual([{ id: 'jabon', nuevaUbicacionId: null }]);
  });
  it('mover a otra ubicación usa el destino elegido', () => {
    const plan = planBorrado(US, OBJ, 'alacena', { tipo: 'mover_a', destinoId: 'sala' });
    expect(plan.ubicacionesAMover).toEqual([{ id: 'caja', nuevoPadreId: 'sala' }]);
    expect(plan.objetosAMover).toEqual([{ id: 'cafetera', nuevaUbicacionId: 'sala' }]);
  });
  it('rechaza un destino dentro de lo que se borra', () => {
    expect(() => planBorrado(US, OBJ, 'cocina', { tipo: 'mover_a', destinoId: 'caja' })).toThrow();
    expect(() => planBorrado(US, OBJ, 'cocina', { tipo: 'mover_a', destinoId: 'cocina' })).toThrow();
  });
  it('rechaza una ubicación o un destino que no existen', () => {
    expect(() => planBorrado(US, OBJ, 'nada', { tipo: 'eliminar_todo' })).toThrow();
    expect(() => planBorrado(US, OBJ, 'sala', { tipo: 'mover_a', destinoId: 'nada' })).toThrow();
  });
});
