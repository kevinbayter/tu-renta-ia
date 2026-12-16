import { describe, expect, it } from 'vitest';

import type { Certificado220Extraido } from '@turenta/shared';

import { desgloseDeclaracion } from '../src/declaracion/desglose';
import { construirPerfilFiscal } from '../src/perfil/construir-perfil';
import { liquidarConPresentacion } from '../src/perfil/presentacion';

import type { RespuestasEntrevista } from '../src/perfil/respuestas';

const salario = {
  tipoDocumento: 'certificado_220',
  nitRetenedor: '000000000',
  razonSocial: 'Pagador ficticio',
  anioGravable: 2025,
  periodoInicio: '2025-01-01',
  periodoFin: '2025-12-31',
  pagosSalarios: 150_000_000,
  pagosPrestaciones: 0,
  otrosPagos: 0,
  pagosPension: 0,
  cesantiasPagadas: 0,
  cesantiasConsignadas: 0,
  totalIngresosBrutos: 150_000_000,
  aportesSalud: 6_000_000,
  aportesPension: 6_000_000,
  ingresoPromedioSeisMeses: 12_500_000,
  retencionFuente: 0,
} as Certificado220Extraido;

const exogena = {
  anioGravable: 2025,
  topes: { ingresos: 0, patrimonio: 0, consumoTarjetas: 0, movimientos: 0, compras: 0 },
  filas: [],
};

const base = {
  mesesConRelacionLaboral: 12,
  tieneDependiente387: false,
  dependientesAdicionales336: 0,
  pagosMedicinaPrepagadaConfirmados: 0,
  interesesVivienda: 0,
  interesesIcetex: 0,
  gmfTotalPagado: 0,
  rendimientosAdicionalesConComponente: 0,
  rendimientosSinComponente: 0,
  activosManuales: [],
  deudas: 0,
  declaracionesPrevias: 0,
  impuestoNetoAnioAnterior: 0,
  anticipoLiquidadoAnioAnterior: 0,
} as RespuestasEntrevista;

/** Cédula terminada en 50: vence el 16-sep-2026 en el calendario ordinario. */
function liquidar(fechaPresentacion: string, extra: Partial<RespuestasEntrevista> = {}, seccionalDian?: string) {
  const respuestas = { ...base, ...extra };
  const perfil = construirPerfilFiscal({
    anioGravable: 2025,
    certificados220: [salario],
    certificadosBancarios: [],
    exogena,
    respuestas,
  });
  return liquidarConPresentacion(perfil, exogena, respuestas, {
    identificacion: '1000000050',
    fechaPresentacion,
    ...(seccionalDian ? { seccionalDian } : {}),
  });
}

describe('presentación tardía', () => {
  it('a tiempo no hay sanción', () => {
    expect(liquidar('2026-09-16').casillas['135']).toBe(0);
  });

  it('tarde y obligado por sus propios ingresos: 5% por mes del impuesto', () => {
    const r = liquidar('2026-09-17');
    const impuesto = r.casillas['129'] ?? 0;
    expect(impuesto).toBeGreaterThan(0);
    expect(r.casillas['135']).toBe(Math.max(Math.round((impuesto * 0.05) / 1000) * 1000, 524_000));
    expect(r.casillas['136']).toBe(impuesto + (r.casillas['133'] ?? 0) + (r.casillas['135'] ?? 0));
  });

  it('sin extemporaneidad en los dos años previos se reduce al 50%', () => {
    const plena = liquidar('2026-12-15').casillas['135'] ?? 0;
    const reducida = liquidar('2026-12-15', { actuacionDian: 'ninguna', extemporaneaUltimosDosAnios: 0 }).casillas['135'] ?? 0;
    expect(reducida).toBe(Math.max(Math.round(plena / 2 / 1000) * 1000, 524_000));
  });

  it('la seccional no cambia el plazo de terminaciones fuera del decreto 1226', () => {
    expect(liquidar('2026-09-17', {}, '05').casillas['135']).toBeGreaterThan(0);
  });
});

it('incluye los dividendos en la base del resumen y presenta los dos anticipos con signos opuestos', () => {
  const resultado = liquidar('2026-12-15', {
    dividendosGravados: 100_000_000,
    anticipoLiquidadoAnioAnterior: 1_000_000,
  });
  const filas = desgloseDeclaracion(resultado);
  const valores = Object.fromEntries(filas.map(([texto, valor]) => [texto, valor]));
  expect(valores['Dividendos que entran a la base']).toBe(65_000_000);
  expect(valores['Renta líquida gravable (111)']).toBe(resultado.casillas['111']);
  expect(valores['Anticipo liquidado el año anterior']).toBe(-1_000_000);
  expect(valores['Anticipo para el año siguiente']).toBe(resultado.casillas['133']);
  expect(valores['Sanción por extemporaneidad (135)']).toBe(resultado.casillas['135']);
});
