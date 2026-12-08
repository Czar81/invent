import { sumarDias } from '../fechas';
import { estadoGarantia, planAvisos, rangoPorVencer } from '../garantia';

const HOY = '2026-11-12';
const en = (dias: number) => sumarDias(HOY, dias);

describe('estadoGarantia', () => {
  it('sin fecha no hay garantía', () => {
    expect(estadoGarantia(null, HOY)).toBe('sin_garantia');
  });
  it('a 30 días o más está vigente', () => {
    expect(estadoGarantia(en(30), HOY)).toBe('vigente');
    expect(estadoGarantia(en(400), HOY)).toBe('vigente');
  });
  it('a menos de 30 días está por vencer', () => {
    expect(estadoGarantia(en(29), HOY)).toBe('por_vencer');
    expect(estadoGarantia(en(1), HOY)).toBe('por_vencer');
  });
  it('si vence hoy todavía está por vencer, no vencida', () => {
    expect(estadoGarantia(HOY, HOY)).toBe('por_vencer');
  });
  it('desde ayer está vencida', () => {
    expect(estadoGarantia(en(-1), HOY)).toBe('vencida');
    expect(estadoGarantia(en(-365), HOY)).toBe('vencida');
  });
  it('no se desfasa al cruzar un cambio de horario ni de año', () => {
    expect(estadoGarantia('2027-01-10', '2026-12-12')).toBe('por_vencer'); // 29 días
    expect(estadoGarantia('2027-01-11', '2026-12-12')).toBe('vigente'); // 30 días
    expect(estadoGarantia('2026-04-05', '2026-03-07')).toBe('por_vencer'); // 29 días
  });
});

describe('rangoPorVencer', () => {
  it('coincide con estadoGarantia en los bordes', () => {
    const { desde, hasta } = rangoPorVencer(HOY);
    expect(desde).toBe(HOY);
    expect(hasta).toBe(en(29));
    expect(estadoGarantia(hasta, HOY)).toBe('por_vencer');
    expect(estadoGarantia(sumarDias(hasta, 1), HOY)).toBe('vigente');
  });
});

describe('planAvisos', () => {
  const o = (id: string, dias: number | null) => ({ id, nombre: id, garantia_vence: dias === null ? null : en(dias) });

  it('avisa 30 días antes, o hoy si ya falta menos', () => {
    const plan = planAvisos([o('lejos', 100), o('cerca', 12)], HOY);
    expect(plan).toEqual([
      { objetoId: 'cerca', nombre: 'cerca', vence: en(12), fechaAviso: HOY },
      { objetoId: 'lejos', nombre: 'lejos', vence: en(100), fechaAviso: en(70) },
    ]);
  });
  it('ignora vencidas y objetos sin garantía', () => {
    expect(planAvisos([o('vencida', -1), o('sin', null), o('hoy', 0)], HOY).map((a) => a.objetoId)).toEqual(['hoy']);
  });
  it('respeta el tope y se queda con las más próximas', () => {
    const muchos = Array.from({ length: 80 }, (_, i) => o(`o${i}`, 80 - i));
    const plan = planAvisos(muchos, HOY, 50);
    expect(plan).toHaveLength(50);
    expect(plan[0].objetoId).toBe('o79');
    expect(plan[49].vence).toBe(en(50));
  });
});
