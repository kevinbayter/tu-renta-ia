import { describe, expect, it, vi } from 'vitest';

import { PasarelaWompi, crearPasarelaDesdeEnv, sha256, urlApiWompi } from '../../src/pagos/pasarela-wompi';

const CONFIG = {
  llavePublica: 'pub_test_ficticia',
  llavePrivada: 'prv_test_ficticia',
  secretoIntegridad: 'test_integrity_ficticio',
  secretoEventos: 'test_events_ficticio',
};

function evento(transaccion: Record<string, unknown>, secreto = CONFIG.secretoEventos) {
  const timestamp = 1_781_055_385_651;
  const properties = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'];
  const checksum = sha256(`${String(transaccion['id'])}${String(transaccion['status'])}${String(transaccion['amount_in_cents'])}${String(timestamp)}${secreto}`);
  return { event: 'transaction.updated', data: { transaction: transaccion }, signature: { properties, checksum }, timestamp };
}

const APROBADA = { id: '1234-1610641025-49201', reference: 'TR2025-abc', status: 'APPROVED', amount_in_cents: 7_990_000, payment_method_type: 'NEQUI' };

describe('checkout de Wompi', () => {
  it('firma referencia + monto + moneda + secreto de integridad', () => {
    const url = new URL(
      new PasarelaWompi(CONFIG).urlDeCheckout({ referencia: 'TR2025-abc', montoCentavos: 7_990_000, email: 'a@b.test', urlRetorno: 'https://app.test/pagos/resultado' }),
    );
    expect(url.origin + url.pathname).toBe('https://checkout.wompi.co/p/');
    expect(url.searchParams.get('signature:integrity')).toBe(sha256('TR2025-abc7990000COPtest_integrity_ficticio'));
    expect(url.searchParams.get('amount-in-cents')).toBe('7990000');
    expect(url.searchParams.get('redirect-url')).toBe('https://app.test/pagos/resultado');
  });

  it('las llaves de pruebas van al sandbox y las de producción a producción', () => {
    expect(urlApiWompi('pub_test_x')).toBe('https://sandbox.wompi.co/v1');
    expect(urlApiWompi('pub_prod_x')).toBe('https://production.wompi.co/v1');
  });
});

describe('eventos de Wompi', () => {
  it('acepta el evento de ejemplo de la documentación firmado con nuestro secreto (checksum en mayúsculas)', () => {
    const ejemplo = {
      event: 'transaction.updated',
      data: { transaction: { id: '1234-1610641025-49201', amount_in_cents: 4_490_000, reference: 'MZQ3X2DE2SMX', currency: 'COP', payment_method_type: 'NEQUI', status: 'APPROVED' } },
      environment: 'prod',
      signature: {
        properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
        checksum: sha256(`1234-1610641025-49201APPROVED44900001530291411${CONFIG.secretoEventos}`).toUpperCase(),
      },
      timestamp: 1_530_291_411,
    };
    expect(new PasarelaWompi(CONFIG).leerEvento(ejemplo, null)?.estado).toBe('aprobado');
  });

  it('acepta un evento bien firmado', () => {
    expect(new PasarelaWompi(CONFIG).leerEvento(evento(APROBADA), null)).toEqual({
      id: APROBADA.id,
      referencia: 'TR2025-abc',
      estado: 'aprobado',
      montoCentavos: 7_990_000,
      medio: 'NEQUI',
    });
  });

  it('rechaza un evento firmado con otro secreto o alterado después de firmar', () => {
    const pasarela = new PasarelaWompi(CONFIG);
    expect(pasarela.leerEvento(evento(APROBADA, 'otro'), null)).toBeNull();
    const alterado = evento({ ...APROBADA, status: 'DECLINED' });
    alterado.data.transaction = { ...APROBADA, status: 'APPROVED' };
    expect(pasarela.leerEvento(alterado, null)).toBeNull();
  });

  it('usa la firma de la cabecera si viene', () => {
    const e = evento(APROBADA);
    expect(new PasarelaWompi(CONFIG).leerEvento(e, 'f'.repeat(64))).toBeNull();
    expect(new PasarelaWompi(CONFIG).leerEvento(e, e.signature.checksum.toUpperCase())).not.toBeNull();
  });
});

describe('consulta de la transacción', () => {
  it('consulta con la llave privada y traduce el estado', async () => {
    const pedir = vi.fn(() => Promise.resolve(new Response(JSON.stringify({ data: APROBADA }), { status: 200 })));
    const t = await new PasarelaWompi(CONFIG, pedir).consultarTransaccion(APROBADA.id);
    expect(t?.estado).toBe('aprobado');
    expect(pedir).toHaveBeenCalledWith(`https://sandbox.wompi.co/v1/transactions/${APROBADA.id}`, {
      headers: { Accept: 'application/json', Authorization: 'Bearer prv_test_ficticia' },
    });
  });

  it('sin las cuatro llaves no hay pasarela', () => {
    expect(crearPasarelaDesdeEnv({ WOMPI_LLAVE_PUBLICA: 'pub_test_x' })).toBeNull();
  });
});
