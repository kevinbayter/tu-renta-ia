import { describe, expect, it, vi } from 'vitest';

import { PagosPrisma } from '../../src/persistencia/pagos-prisma';

import type { PrismaClient } from '../../src/persistencia/generado/client';

const FILA = {
  referencia: 'TR2025-abc',
  titularIdentificacion: '1000000050',
  anioGravable: 2025,
  montoCentavos: 7_990_000,
  estado: 'pendiente',
  medio: '',
  creadoEn: new Date('2026-12-18T10:00:00Z'),
  actualizadoEn: new Date('2026-12-18T10:00:00Z'),
};

function conFila(fila: typeof FILA | null) {
  const update = vi.fn(({ data }: { data: Record<string, unknown> }) => Promise.resolve({ ...FILA, ...data }));
  const prisma = { pago: { findUnique: vi.fn(() => Promise.resolve(fila)), update } } as unknown as PrismaClient;
  return { pagos: new PagosPrisma(prisma), update };
}

const TRANSACCION = { id: 't1', referencia: 'TR2025-abc', estado: 'aprobado' as const, montoCentavos: 7_990_000, medio: 'CARD' };

describe('registro de pagos', () => {
  it('aprueba el pago cuando el monto coincide', async () => {
    const { pagos } = conFila(FILA);
    expect((await pagos.registrarTransaccion(TRANSACCION))?.estado).toBe('aprobado');
  });

  it('ignora una transacción por otro monto: nadie paga menos editando la URL', async () => {
    const { pagos, update } = conFila(FILA);
    expect(await pagos.registrarTransaccion({ ...TRANSACCION, montoCentavos: 100 })).toBeNull();
    expect(update).not.toHaveBeenCalled();
  });

  it('ignora referencias que no son nuestras', async () => {
    expect(await conFila(null).pagos.registrarTransaccion(TRANSACCION)).toBeNull();
  });

  it('un evento pendiente tardío no deshace la aprobación', async () => {
    const { pagos } = conFila({ ...FILA, estado: 'aprobado' });
    expect((await pagos.registrarTransaccion({ ...TRANSACCION, estado: 'pendiente' }))?.estado).toBe('aprobado');
  });
});
