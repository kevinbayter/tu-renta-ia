import { describe, expect, it } from 'vitest';

import type { Certificado220Extraido } from '@turenta/shared';

import { obligadoADeclarar, umbralesObligadoADeclarar } from '../src/exogena/interpretar';
import { revisarCertificados220 } from '../src/perfil/certificados-del-anio';
import { construirPerfilFiscal } from '../src/perfil/construir-perfil';

const cert: Certificado220Extraido = {
  tipoDocumento: 'certificado_220',
  nitRetenedor: '000000000',
  razonSocial: 'Pagador ficticio',
  anioGravable: 2025,
  periodoInicio: '2025-01-01',
  periodoFin: '2025-12-31',
  pagosSalarios: 80_000_000,
  pagosPrestaciones: 0,
  otrosPagos: 0,
  pagosPension: 0,
  cesantiasPagadas: 0,
  cesantiasConsignadas: 0,
  totalIngresosBrutos: 80_000_000,
  aportesSalud: 3_200_000,
  aportesPension: 3_200_000,
  ingresoPromedioSeisMeses: 6_666_667,
  retencionFuente: 500_000,
};

const ceros = { ingresos: 0, patrimonio: 0, consumoTarjetas: 0, movimientos: 0, compras: 0 };

function salarioDeclarado(certificados: Certificado220Extraido[]): number {
  const perfil = construirPerfilFiscal({
    anioGravable: 2025,
    certificados220: certificados,
    certificadosBancarios: [],
    exogena: { anioGravable: 2025, topes: ceros, filas: [] },
    respuestas: {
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
    },
  });
  return perfil.certificadosLaborales.reduce((acc, c) => acc + c.pagosLaborales, 0);
}

describe('certificados 220', () => {
  it('dos copias del mismo certificado cuentan una sola vez', () => {
    const revision = revisarCertificados220([cert, { ...cert }], 2025);
    expect(revision.validos).toHaveLength(1);
    expect(revision.duplicados).toHaveLength(1);
    expect(salarioDeclarado([cert, { ...cert }])).toBe(80_000_000);
  });

  it('un certificado de otro año no entra', () => {
    const previo = { ...cert, anioGravable: 2024, periodoInicio: '2024-01-01', periodoFin: '2024-12-31' };
    expect(revisarCertificados220([previo], 2025).deOtroAnio).toHaveLength(1);
    expect(salarioDeclarado([previo])).toBe(0);
  });

  it('dos empleadores distintos sí se suman', () => {
    const otro = { ...cert, nitRetenedor: '000000001' };
    expect(salarioDeclarado([cert, otro])).toBe(160_000_000);
  });
});

describe('topes para estar obligado a declarar', () => {
  const umbrales = umbralesObligadoADeclarar(49_799, 4500, 1400);
  const tope = 69_719_000;

  it('los ingresos obligan desde que igualan el tope', () => {
    expect(obligadoADeclarar({ ...ceros, ingresos: tope }, umbrales)).toBe(true);
  });

  it('compras, tarjetas, consignaciones y patrimonio solo cuando lo exceden', () => {
    expect(obligadoADeclarar({ ...ceros, compras: tope }, umbrales)).toBe(false);
    expect(obligadoADeclarar({ ...ceros, consumoTarjetas: tope }, umbrales)).toBe(false);
    expect(obligadoADeclarar({ ...ceros, movimientos: tope }, umbrales)).toBe(false);
    expect(obligadoADeclarar({ ...ceros, patrimonio: 224_096_000 }, umbrales)).toBe(false);
    expect(obligadoADeclarar({ ...ceros, compras: tope + 1 }, umbrales)).toBe(true);
  });
});
