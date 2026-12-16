import { calcularAnticipo } from './anticipo';
import { calcularDescuentos } from './descuentos';
import { impuestoTabla241 } from './tabla-241';

import type { ConstantesAnio } from '../constantes/tipos';
import type { ResultadoDividendos, ResultadoLiquidacion } from '../modelo/resultado';
import type { DescuentosInput, HistorialInput } from '../modelo/tipos';

/**
 * Liquidación privada: impuesto por tabla, descuentos tributarios (art. 257
 * con el tope del 258), impuesto de ganancias ocasionales, anticipo y saldo.
 * El anticipo (arts. 807-809) se calcula sobre el impuesto neto de RENTA,
 * sin incluir el de ganancias ocasionales.
 */
export function liquidar(
  rentaLiquidaGravable: number,
  retenciones: number,
  historial: HistorialInput,
  c: ConstantesAnio,
  descuentosInput?: DescuentosInput,
  impuestoGananciasOcasionales = 0,
  dividendos?: ResultadoDividendos,
): ResultadoLiquidacion {
  const impuestoSobreRentaLiquida = impuestoTabla241(rentaLiquidaGravable, c);
  const impuestoDividendosGravados = dividendos?.impuestoGravados35 ?? 0;
  const descuentos = calcularDescuentos(descuentosInput, impuestoSobreRentaLiquida, c, dividendos?.descuento ?? 0);
  const impuestoNetoRenta = Math.max(0, impuestoSobreRentaLiquida + impuestoDividendosGravados - descuentos.total);
  const totalImpuestoACargo = impuestoNetoRenta + impuestoGananciasOcasionales;
  const anticipoAnioSiguiente = calcularAnticipo(impuestoNetoRenta, retenciones, historial, c);
  const neto = calcularNeto(totalImpuestoACargo, anticipoAnioSiguiente, retenciones, historial);
  return conSaldos(
    { impuestoSobreRentaLiquida, impuestoDividendosGravados, descuentos, impuestoNetoRenta, impuestoGananciasOcasionales, totalImpuestoACargo, anticipoAnioSiguiente, retenciones },
    neto,
    historial,
  );
}

type Saldos = 'saldoFavorAnterior' | 'anticipoLiquidadoAnterior' | 'saldoAPagarPorImpuesto' | 'sanciones' | 'saldoAPagar' | 'totalSaldoAFavor';

function conSaldos(parcial: Omit<ResultadoLiquidacion, Saldos>, neto: number, historial: HistorialInput): ResultadoLiquidacion {
  return {
    ...parcial,
    saldoFavorAnterior: historial.saldoFavorAnioAnterior,
    anticipoLiquidadoAnterior: historial.anticipoLiquidadoAnioAnterior,
    saldoAPagarPorImpuesto: Math.max(0, neto),
    sanciones: 0,
    saldoAPagar: Math.max(0, neto),
    totalSaldoAFavor: Math.max(0, -neto),
  };
}

/** Casillas 135 a 137: la sanción suma al saldo a pagar o resta del saldo a favor. */
export function conSanciones(l: ResultadoLiquidacion, sanciones: number): ResultadoLiquidacion {
  const neto = l.saldoAPagarPorImpuesto - l.totalSaldoAFavor + sanciones;
  return { ...l, sanciones, saldoAPagar: Math.max(0, neto), totalSaldoAFavor: Math.max(0, -neto) };
}

function calcularNeto(
  totalImpuestoACargo: number,
  anticipoAnioSiguiente: number,
  retenciones: number,
  historial: HistorialInput,
): number {
  return (
    totalImpuestoACargo -
    historial.anticipoLiquidadoAnioAnterior -
    historial.saldoFavorAnioAnterior -
    retenciones +
    anticipoAnioSiguiente
  );
}
