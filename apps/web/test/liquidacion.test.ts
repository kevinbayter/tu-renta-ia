import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { insumosDelEstado } from '@/lib/insumos';
import { RESPUESTAS_INICIALES } from '@/lib/tipos';
import { liquidarEnServidor } from '@/server/liquidacion';

import type { InsumosPerfil } from '@turenta/core';

const titular = '00000001';
const declarante = { nombres: 'Prueba', apellidos: 'Ficticia', identificacion: titular };
const repositorio = {
  listarDeclaraciones: async () => [{ titular: declarante, anioGravable: 2025, id: 'local' }],
  cargarDeclaracion: vi.fn(),
};
vi.mock('@/server/composicion', () => ({ obtenerRepositorio: () => repositorio }));
vi.mock('@/server/sesion', () => ({ leerSesion: async () => null }));
const { POST: calcular } = await import('@/app/api/liquidar/route');
const { POST: descargar } = await import('@/app/api/borrador/route');
const { casillasGuardadas } = await import('@/server/dian/diligenciar');

function insumos(): InsumosPerfil {
  return structuredClone(
    insumosDelEstado({
      respuestas: {
        ...RESPUESTAS_INICIALES,
        responsableIva: 0,
        seccionalDian: '05',
        actuacionDian: 'ninguna',
        extemporaneaUltimosDosAnios: 1,
        extemporaneaUltimoAnio: 1,
      },
    }),
  );
}

function solicitud(datos: object) {
  return new Request('http://localhost/', { method: 'POST', body: JSON.stringify(datos) });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-15T17:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

// Coherencia entre revisión, descarga y presentación.
it('rechaza una exógena ajena en las tres rutas, incluso si se confirmó imputar su saldo', async () => {
  const d = insumos();
  d.exogena.identificacionConsultante = '00000099';
  d.respuestas.imputarSaldoAnterior = 1;
  const calculo = await calcular(solicitud({ ...d, identificacion: titular }));
  expect(calculo.status).toBe(422);
  expect(await calculo.text()).toContain('otro titular');
  const pdf = await descargar(solicitud({ declarante, insumos: d, casillasRevisadas: {} }));
  expect(pdf.status).toBe(422);
  expect(await pdf.text()).toContain('otro titular');
  repositorio.cargarDeclaracion.mockResolvedValueOnce({
    documentos: [{ tipo: 'exogena', exogena: d.exogena }],
    respuestas: d.respuestas,
    resultado: { casillas: {} },
  });
  expect(await casillasGuardadas('local', titular, 2025)).toEqual({
    error: expect.stringContaining('otro titular'),
  });
});

it('bloquea documentos de otra vigencia y mantiene el certificado bancario correcto', () => {
  const d = insumos();
  const certificado = {
    tipoDocumento: 'certificado_bancario' as const,
    anioGravable: 2024,
    entidad: 'Ejemplo',
    saldoCuentas: 20_000_000,
    rendimientos: 5_000_000,
    retencionFuente: 350_000,
    gmf: 0,
    componenteInflacionarioInformado: 0,
  };
  d.certificadosBancarios.push(certificado);
  expect(() => liquidarEnServidor(d, titular)).toThrow(/bancario de otro año/);
  certificado.anioGravable = 2025;
  expect(liquidarEnServidor(d, titular).resultado.casillas).toMatchObject({
    '58': 5_000_000,
    '132': 350_000,
  });
  d.exogena.anioGravable = 2024;
  expect(() => liquidarEnServidor(d, titular)).toThrow(/exógena es de otro año/);
});

it('no imputa un saldo anterior solicitado en devolución o compensación', () => {
  const d = insumos();
  d.exogena.filas.push({
    nitInformante: '0',
    nombreInformante: 'Prueba',
    detalle: 'Total saldo a favor',
    valor: 2_000_000,
    usoSugerido: 'R131',
    infoAdicional: '',
  });
  expect(() => liquidarEnServidor(d, titular)).toThrow(/saldo a favor/);
  d.respuestas.imputarSaldoAnterior = 0;
  expect(liquidarEnServidor(d, titular).resultado.casillas['131']).toBe(0);
  d.respuestas.imputarSaldoAnterior = 1;
  expect(liquidarEnServidor(d, titular).resultado.casillas['131']).toBe(2_000_000);
});

it('exige la identificación y pide la seccional solo para las terminaciones afectadas', () => {
  const d = insumos();
  delete d.respuestas.seccionalDian;
  expect(() => liquidarEnServidor(d, null)).toThrow(/identificación/);
  expect(() => liquidarEnServidor(d, titular)).toThrow(/seccional/);
  expect(liquidarEnServidor(d, '00000050').vencimiento).toBe('2026-09-16');
});

it('considera el IVA aunque los topes de ingresos y patrimonio no se superen', () => {
  const d = insumos();
  d.respuestas.ingresosNoLaborales = 10_000_000;
  expect(liquidarEnServidor(d, titular).resultado.casillas['135']).toBe(0);
  d.respuestas.responsableIva = 1;
  expect(liquidarEnServidor(d, titular).resultado.casillas['135']).toBe(524_000);
});

it('verifica las condiciones de reducción y deriva el emplazamiento', () => {
  const d = insumos();
  Object.assign(d.respuestas, { ingresosNoLaborales: 80_000_000, costosNoLaborales: 80_000_000 });
  const sancion = () => liquidarEnServidor(d, titular).resultado.casillas['135'];
  expect(sancion()).toBe(800_000);
  d.respuestas.extemporaneaUltimoAnio = 0;
  expect(sancion()).toBe(600_000);
  d.respuestas.extemporaneaUltimosDosAnios = 0;
  expect(sancion()).toBe(524_000);
  d.respuestas.actuacionDian = 'pliego_o_requerimiento';
  expect(sancion()).toBe(800_000);
  d.respuestas.actuacionDian = 'emplazamiento';
  expect(sancion).toThrow(/emplazamiento/);
  delete d.respuestas.actuacionDian;
  expect(sancion).toThrow(/actuaciones/);
});

it('recalcula el PDF y exige nueva revisión si cambió la sanción', async () => {
  const d = insumos();
  Object.assign(d.respuestas, { ingresosNoLaborales: 80_000_000, costosNoLaborales: 80_000_000 });
  const { resultado, vencimiento } = liquidarEnServidor(d, titular);
  expect(vencimiento).toBe('2026-10-27');
  const cuerpo = { declarante, insumos: d, casillasRevisadas: resultado.casillas };
  expect((await descargar(solicitud({ declarante, resultado }))).status).toBe(422);
  const pdf = await descargar(solicitud(cuerpo));
  expect(pdf.status).toBe(200);
  expect(pdf.headers.get('Content-Type')).toBe('application/pdf');
  vi.setSystemTime(new Date('2026-12-28T17:00:00Z'));
  expect((await descargar(solicitud(cuerpo))).status).toBe(409);
});
