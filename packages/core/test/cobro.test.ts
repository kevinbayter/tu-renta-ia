import { describe, expect, it } from 'vitest';

import { pesosACentavos, referenciaDePago, siguienteEstado } from '../src/pagos/cobro';

describe('estado del pago', () => {
  it('un pendiente tardío no deshace un pago aprobado', () => {
    expect(siguienteEstado('aprobado', 'pendiente')).toBe('aprobado');
    expect(siguienteEstado('aprobado', 'rechazado')).toBe('aprobado');
  });

  it('un pago aprobado solo cambia si se anula', () => {
    expect(siguienteEstado('aprobado', 'anulado')).toBe('anulado');
  });

  it('un rechazo no vuelve a pendiente, pero un reintento aprobado sí cuenta', () => {
    expect(siguienteEstado('rechazado', 'pendiente')).toBe('rechazado');
    expect(siguienteEstado('pendiente', 'aprobado')).toBe('aprobado');
  });
});

describe('referencia y monto', () => {
  it('la referencia lleva el año y solo caracteres seguros', () => {
    expect(referenciaDePago(2025, 'a1b2-c3d4_e5')).toBe('TR2025-a1b2c3d4e5');
  });

  it('pesos a centavos como los pide la pasarela', () => {
    expect(pesosACentavos(79_900)).toBe(7_990_000);
  });
});
