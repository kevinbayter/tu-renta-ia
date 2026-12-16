import type { ExogenaParseada, FilaExogena, TopesExogena } from './tipos';

/**
 * Interpretación semántica (pura) de la exógena. La exógena es un CHECKLIST
 * y fuente de topes/saldos históricos; la fuente de verdad de ingresos y
 * retenciones son los certificados que el usuario carga (mismo criterio de referencia).
 */

export function saldoAFavorAnterior(exogena: ExogenaParseada): number {
  return sumarPorDetalle(exogena.filas, 'total saldo a favor');
}

export function comprasFacturaElectronicaConBeneficio(exogena: ExogenaParseada): number {
  return sumarPorDetalle(exogena.filas, 'susceptible de beneficio');
}

export function retencionesReportadas(exogena: ExogenaParseada): FilaExogena[] {
  return exogena.filas.filter((f) => f.usoSugerido.toLowerCase().includes('r132'));
}

export function rendimientosReportados(exogena: ExogenaParseada): FilaExogena[] {
  return exogena.filas.filter((f) => f.usoSugerido.toLowerCase().includes('r58'));
}

export function saldosPatrimonialesReportados(exogena: ExogenaParseada): FilaExogena[] {
  return exogena.filas.filter((f) => esSaldoPatrimonial(f));
}

/** Art. 868: los valores en UVT se llevan a pesos redondeados al millar más cercano. */
function enPesos(uvts: number, uvt: number): number {
  return Math.round((uvts * uvt) / 1000) * 1000;
}

/** Umbrales de obligados a declarar en pesos, desde las constantes del año. */
export function umbralesObligadoADeclarar(uvt: number, patrimonioUvt: number, ingresosUvt: number): TopesExogena {
  const topeGeneral = enPesos(ingresosUvt, uvt);
  return {
    ingresos: topeGeneral,
    patrimonio: enPesos(patrimonioUvt, uvt),
    consumoTarjetas: topeGeneral,
    movimientos: topeGeneral,
    compras: topeGeneral,
  };
}

/**
 * Arts. 592-594-3 E.T. y decreto de plazos: los ingresos obligan desde que son
 * IGUALES o superiores al tope; patrimonio, tarjetas, compras y consignaciones
 * solo cuando lo EXCEDEN.
 */
export function obligadoADeclarar(topes: TopesExogena, umbrales: TopesExogena): boolean {
  return (
    topes.ingresos >= umbrales.ingresos ||
    topes.patrimonio > umbrales.patrimonio ||
    topes.consumoTarjetas > umbrales.consumoTarjetas ||
    topes.movimientos > umbrales.movimientos ||
    topes.compras > umbrales.compras
  );
}

function esSaldoPatrimonial(fila: FilaExogena): boolean {
  const detalle = fila.detalle.toLowerCase();
  return detalle.includes('saldo') && fila.usoSugerido.toLowerCase().includes('r29');
}

function sumarPorDetalle(filas: FilaExogena[], fragmento: string): number {
  return filas
    .filter((f) => f.detalle.toLowerCase().includes(fragmento))
    .reduce((acc, f) => acc + f.valor, 0);
}
