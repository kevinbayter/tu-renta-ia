import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TransaccionPasarela } from '@turenta/core';

const sesion = { usuarioId: 'u1', email: 'prueba@turenta.test' };
const declaracion = { id: 'd1', anioGravable: 2025, titular: { identificacion: '1000000050' } };
const pagos = {
  crearPago: vi.fn(() => Promise.resolve()),
  registrarTransaccion: vi.fn((t: TransaccionPasarela) => Promise.resolve({ ...t, estado: t.estado })),
  pagoAprobado: vi.fn(() => Promise.resolve(false)),
  listarPagos: vi.fn(() => Promise.resolve([])),
};
const transaccion: TransaccionPasarela = { id: 't1', referencia: 'TR2025-x', estado: 'aprobado', montoCentavos: 7_990_000, medio: 'NEQUI' };
const pasarela = {
  urlDeCheckout: vi.fn(() => 'https://checkout.wompi.co/p/?firmada'),
  consultarTransaccion: vi.fn(() => Promise.resolve(transaccion)),
  leerEvento: vi.fn((_cuerpo: unknown, checksum: string | null) => (checksum === 'valida' ? transaccion : null)),
};
vi.mock('@/server/composicion', () => ({
  obtenerPagos: () => pagos,
  obtenerPasarela: () => pasarela,
  obtenerRepositorio: () => ({ listarDeclaraciones: () => Promise.resolve([declaracion]) }),
}));
vi.mock('@/server/sesion', () => ({ leerSesion: () => Promise.resolve(sesion) }));

const { POST: checkout } = await import('@/app/api/pagos/checkout/route');
const { POST: eventos } = await import('@/app/api/pagos/eventos/route');
const { faltaPago } = await import('@/server/pagos');

function pedido(cuerpo: object, cabeceras: Record<string, string> = {}) {
  return new Request('http://localhost/api', { method: 'POST', body: JSON.stringify(cuerpo), headers: cabeceras });
}

beforeEach(() => {
  vi.stubEnv('PRECIO_DECLARACION_COP', '79900');
  vi.stubEnv('URL_PUBLICA', 'https://turenta.test');
  vi.clearAllMocks();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('checkout', () => {
  it('crea la orden por el precio configurado y devuelve la URL firmada de Wompi', async () => {
    const respuesta = await checkout(pedido({ titular: '1.000.000.050', anioGravable: 2025 }));
    expect(await respuesta.json()).toEqual({ url: 'https://checkout.wompi.co/p/?firmada' });
    expect(pagos.crearPago).toHaveBeenCalledWith('u1', expect.objectContaining({ montoCentavos: 7_990_000, titularIdentificacion: '1000000050', anioGravable: 2025 }));
    expect(pasarela.urlDeCheckout).toHaveBeenCalledWith(expect.objectContaining({ urlRetorno: 'https://turenta.test/pagos/resultado', email: sesion.email }));
  });

  it('no cobra una declaración que el usuario no tiene guardada', async () => {
    expect((await checkout(pedido({ titular: '999', anioGravable: 2025 }))).status).toBe(404);
    expect(pagos.crearPago).not.toHaveBeenCalled();
  });

  it('sin precio configurado no hay cobro', async () => {
    vi.stubEnv('PRECIO_DECLARACION_COP', '');
    expect((await checkout(pedido({ titular: '1000000050', anioGravable: 2025 }))).status).toBe(409);
    expect(await faltaPago('u1', '1000000050', 2025)).toBeNull();
  });
});

describe('eventos de Wompi', () => {
  it('solo registra eventos con firma válida', async () => {
    expect((await eventos(pedido({}, { 'x-event-checksum': 'falsa' }))).status).toBe(401);
    expect(pagos.registrarTransaccion).not.toHaveBeenCalled();
    expect((await eventos(pedido({}, { 'x-event-checksum': 'valida' }))).status).toBe(200);
    expect(pagos.registrarTransaccion).toHaveBeenCalledWith(transaccion);
  });
});

describe('bloqueo sin pago', () => {
  it('con cobro activo exige el pago de ese titular y año', async () => {
    expect(await faltaPago('u1', '1000000050', 2025)).toContain('completa el pago');
    pagos.pagoAprobado.mockResolvedValueOnce(true);
    expect(await faltaPago('u1', '1000000050', 2025)).toBeNull();
  });
});
