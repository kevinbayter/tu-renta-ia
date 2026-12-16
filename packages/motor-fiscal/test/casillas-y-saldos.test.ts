import { describe, expect, it } from 'vitest';

import { mesesDeRetardo } from '../src/liquidacion/sancion-extemporaneidad';
import { liquidarDeclaracion } from '../src/motor';

import type { PerfilFiscal, PresentacionInput } from '../src/modelo/tipos';

/**
 * Reparto en casillas según el instructivo del 210 (Res. 000120/2024) y saldos
 * con sanción. Cifras con UVT 2025 = $49.799; contribuyentes ficticios.
 */

function perfil(cambios: Partial<PerfilFiscal> = {}): PerfilFiscal {
  return {
    anioGravable: 2025,
    certificadosLaborales: [],
    rentasCapital: { rendimientosConComponente: 0, rendimientosSinComponente: 0, gmfPagado: 0, retencionFuente: 0 },
    deducciones: {
      mesesConRelacionLaboral: 12,
      tieneDependiente387: false,
      dependientesAdicionales336: 0,
      pagosMedicinaPrepagada: 0,
      interesesVivienda: 0,
      interesesIcetex: 0,
    },
    comprasFacturaElectronica: 0,
    patrimonio: { activos: [], deudas: 0 },
    historial: { declaracionesPrevias: 0, impuestoNetoAnioAnterior: 0, saldoFavorAnioAnterior: 0, anticipoLiquidadoAnioAnterior: 0 },
    ...cambios,
  };
}

const empleado = perfil({
  certificadosLaborales: [
    {
      nitEmpleador: '000000000',
      pagosLaborales: 100_000_000,
      cesantiasConsignadas: 0,
      cesantiasPagadas: 0,
      aportesSalud: 4_000_000,
      aportesPension: 4_000_000,
      ingresoPromedioSeisMeses: 8_333_333,
      retencionFuente: 0,
    },
  ],
  aportesVoluntarios: { afcYPensionVoluntaria: 5_000_000, voluntarioPensionObligatoria: 0 },
});

describe('rentas de trabajo: AFC e intereses de vivienda en su casilla', () => {
  const conVivienda = { ...empleado, deducciones: { ...empleado.deducciones, interesesVivienda: 3_000_000, interesesIcetex: 1_000_000 } };
  const c = liquidarDeclaracion(conVivienda).casillas;

  it('35 lleva los aportes AFC y 36 las demás exentas; 37 es la suma', () => {
    expect(c['35']).toBe(5_000_000);
    expect((c['35'] ?? 0) + (c['36'] ?? 0)).toBe(c['37']);
  });

  it('38 lleva solo intereses de vivienda; ICETEX queda en 39', () => {
    expect(c['38']).toBe(3_000_000);
    expect(c['39']).toBe(1_000_000);
    expect(c['40']).toBe(4_000_000);
  });
});

describe('honorarios con costos', () => {
  const c = liquidarDeclaracion(
    perfil({ honorarios: { ingresos: 100_000_000, costos: 70_000_000, aportesObligatorios: 0, retencionFuente: 0 } }),
  ).casillas;

  it('54 es la renta líquida ordinaria del ejercicio y 57 la repite sin compensaciones', () => {
    expect(c['54']).toBe(30_000_000);
    expect(c['57']).toBe(30_000_000);
  });

  it('marca la 140 si los costos superan el 60% de los ingresos', () => {
    expect(c['140']).toBe(1);
  });

  it('no marca la 140 con costos del 60% o menos', () => {
    const bajos = liquidarDeclaracion(
      perfil({ honorarios: { ingresos: 100_000_000, costos: 60_000_000, aportesObligatorios: 0, retencionFuente: 0 } }),
    ).casillas;
    expect(bajos['140']).toBe(0);
  });
});

describe('GMF sin rentas de capital', () => {
  const r = liquidarDeclaracion({
    ...empleado,
    rentasCapital: { ...empleado.rentasCapital, gmfPagado: 100_000 },
  });

  it('la renta ordinaria de capital no queda negativa', () => {
    expect(r.casillas['70']).toBe(0);
    expect(r.casillas['67']).toBe(0);
  });

  it('el 50% del GMF se imputa a rentas de trabajo', () => {
    expect(r.cedulaGeneral.trabajo.deduccionGmf).toBe(50_000);
    expect(r.casillas['39']).toBe(50_000);
  });
});

describe('ventas con menos de dos años', () => {
  it('su retención llega a la casilla 132', () => {
    const r = liquidarDeclaracion(
      perfil({
        gananciasOcasionales: {
          ventas: [
            {
              descripcion: 'Activo fijo',
              fechaAdquisicion: '2024-03-01',
              fechaVenta: '2025-03-01',
              precioVenta: 100_000_000,
              costoFiscal: 80_000_000,
              retencionFuente: 1_000_000,
              esViviendaHabitacion: false,
              destinoAfcOHipoteca: false,
            },
          ],
          herencias: [],
          premios: [],
        },
      }),
    );
    expect(r.casillas['74']).toBe(100_000_000);
    expect(r.casillas['132']).toBe(1_000_000);
  });
});

describe('herencia y donación en la misma declaración (art. 307)', () => {
  it('las 3.250 UVT del legitimario no cubren la donación de un tercero', () => {
    const r = liquidarDeclaracion(
      perfil({
        gananciasOcasionales: {
          ventas: [],
          premios: [],
          herencias: [
            { descripcion: 'Herencia', tipo: 'otros_bienes', esLegitimarioOConyuge: true, valor: 10_000_000 },
            { descripcion: 'Donación', tipo: 'otros_bienes', esLegitimarioOConyuge: false, valor: 100_000_000 },
          ],
        },
      }),
    );
    // 10M de la herencia + 20% de la donación (20M, bajo el tope de 1.625 UVT).
    expect(r.casillas['114']).toBe(30_000_000);
    expect(r.casillas['127']).toBe(12_000_000);
  });
});

describe('sanción por extemporaneidad (casillas 134 a 137)', () => {
  const tarde: PresentacionInput = {
    fechaPresentacion: '2026-12-15',
    fechaVencimiento: '2026-08-20',
    obligadoADeclarar: true,
    uvtVigente: 52_374,
    patrimonioLiquidoAnterior: 0,
    reduccion640: 'ninguna',
  };
  const conImpuesto = perfil({ dividendos: { noGravados: 0, gravados: 10_000_000, retencionFuente: 0 } });

  it('cuenta meses o fracción desde el día siguiente al vencimiento', () => {
    expect(mesesDeRetardo('2026-08-20', '2026-08-20')).toBe(0);
    expect(mesesDeRetardo('2026-08-20', '2026-08-21')).toBe(1);
    expect(mesesDeRetardo('2026-08-20', '2026-09-20')).toBe(1);
    expect(mesesDeRetardo('2026-08-20', '2026-09-21')).toBe(2);
    expect(mesesDeRetardo('2026-08-20', '2026-12-15')).toBe(4);
    expect(mesesDeRetardo('2026-01-31', '2026-02-28')).toBe(1);
  });

  it('a tiempo no hay sanción y 136 es igual a 134', () => {
    const r = liquidarDeclaracion(conImpuesto);
    expect(r.casillas['135']).toBe(0);
    expect(r.casillas['136']).toBe(r.casillas['134']);
  });

  it('5% del impuesto a cargo por mes, y 136 = 134 + 135', () => {
    const r = liquidarDeclaracion({ ...conImpuesto, presentacion: tarde });
    const aCargo = r.casillas['129'] ?? 0;
    expect(aCargo).toBeGreaterThan(0);
    // 4 meses × 5% = 20% del impuesto a cargo.
    expect(r.casillas['135']).toBe(Math.round((aCargo * 0.2) / 1000) * 1000);
    expect(r.casillas['136']).toBe((r.casillas['134'] ?? 0) + (r.casillas['135'] ?? 0));
  });

  it('nunca baja de la sanción mínima de 10 UVT, aun con reducción', () => {
    const r = liquidarDeclaracion({ ...conImpuesto, presentacion: { ...tarde, reduccion640: 'cincuenta' } });
    // 10 UVT de 2026 = 523.740 → 524.000.
    expect(r.casillas['135']).toBe(524_000);
  });

  it('sin impuesto a cargo: 0,5% de los ingresos por mes, que resta del saldo a favor', () => {
    const bajo = perfil({
      honorarios: { ingresos: 30_000_000, costos: 0, aportesObligatorios: 0, retencionFuente: 1_000_000 },
    });
    const r = liquidarDeclaracion({ ...bajo, presentacion: tarde });
    // 30M × 0,5% × 4 = 600.000, bajo el 5% de los ingresos y el doble del saldo a favor.
    expect(r.casillas['129']).toBe(0);
    expect(r.casillas['135']).toBe(600_000);
    expect(r.casillas['137']).toBe(400_000);
  });

  it('con saldo a favor pequeño el tope es el doble de ese saldo, sin bajar de la mínima', () => {
    const conSaldo = perfil({
      honorarios: { ingresos: 60_000_000, costos: 0, aportesObligatorios: 0, retencionFuente: 300_000 },
    });
    const r = liquidarDeclaracion({ ...conSaldo, presentacion: { ...tarde, fechaPresentacion: '2027-06-01' } });
    // 10 meses × 0,5% × 60M = 3M; tope = min(5% de 60M, 2 × 300.000) = 600.000.
    expect(r.casillas['135']).toBe(600_000);
  });

  it('una declaración voluntaria presentada tarde no tiene sanción', () => {
    const r = liquidarDeclaracion({ ...conImpuesto, presentacion: { ...tarde, obligadoADeclarar: false } });
    expect(r.casillas['135']).toBe(0);
  });
});
