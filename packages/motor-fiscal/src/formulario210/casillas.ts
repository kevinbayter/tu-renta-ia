import type {
  ResultadoCedulaGeneral,
  ResultadoDividendos,
  ResultadoGananciasOcasionales,
  ResultadoLiquidacion,
  ResultadoRentasPensiones,
} from '../modelo/resultado';

interface DatosCasillas {
  facturaElectronica: number;
  /** Casilla 297 (anexo): compras con factura electrónica; el portal calcula la 28 desde aquí. */
  comprasFacturaElectronica: number;
  patrimonioBruto: number;
  deudas: number;
  patrimonioLiquido: number;
  cedula: ResultadoCedulaGeneral;
  pensiones: ResultadoRentasPensiones;
  dividendos: ResultadoDividendos;
  gananciasOcasionales: ResultadoGananciasOcasionales;
  liquidacion: ResultadoLiquidacion;
  cantidadDependientes: number;
}

const TOPE_INDICATIVO_COSTOS = 0.6;

/** Mapea el resultado a casillas del formulario 210 (Res. DIAN 000044/2024). */
export function mapearCasillas(d: DatosCasillas): Record<string, number> {
  return {
    ...casillasPatrimonio(d),
    ...casillasTrabajo(d.cedula),
    ...casillasHonorarios(d.cedula),
    ...casillasCapital(d.cedula),
    ...casillasNoLaborales(d.cedula),
    ...casillasConsolidacion(d.cedula),
    ...casillasPensiones(d.pensiones),
    ...casillasDividendos(d.dividendos),
    ...casillaRentaGravableTotal(d),
    ...casillasGananciasOcasionales(d.gananciasOcasionales),
    ...casillasLiquidacion(d.liquidacion),
    ...casillasDependientes(d),
  };
}

/** 111: la base a la que se aplica la tabla del art. 241 (art. 331: general + pensiones + dividendos). */
function casillaRentaGravableTotal(d: DatosCasillas): Record<string, number> {
  return { '111': d.cedula.rentaLiquidaGravable + d.pensiones.rentaLiquidaGravable + d.dividendos.baseParaTabla };
}

/** 107/108: subcédulas de dividendos 2017+ (num. 3 y par. 2 del art. 49). */
function casillasDividendos(div: ResultadoDividendos): Record<string, number> {
  return {
    '107': div.noGravados,
    '108': div.gravados,
    '118': div.impuestoGravados35,
  };
}

function casillasGananciasOcasionales(go: ResultadoGananciasOcasionales): Record<string, number> {
  return {
    '112': go.ingresos,
    '113': go.costos,
    '114': go.exentas,
    '115': go.gravables,
  };
}

function casillasPensiones(p: ResultadoRentasPensiones): Record<string, number> {
  return {
    '99': p.ingresosBrutos,
    '100': p.incrngo,
    '101': p.rentaLiquida,
    '102': p.rentaExenta,
    '103': p.rentaLiquidaGravable,
  };
}

function casillasPatrimonio(d: DatosCasillas): Record<string, number> {
  return {
    '28': d.facturaElectronica,
    '297': d.comprasFacturaElectronica,
    '29': d.patrimonioBruto,
    '30': d.deudas,
    '31': d.patrimonioLiquido,
  };
}

/** Subcédula de honorarios con costos (43-57), por simetría de fila con la columna de trabajo. */
function casillasHonorarios(cedula: ResultadoCedulaGeneral): Record<string, number> {
  const h = cedula.honorarios;
  if (h.ingresosBrutos === 0) {
    return {};
  }
  const ordinaria = Math.max(0, h.rentaLiquidaOrdinaria);
  return {
    '43': h.ingresosBrutos,
    '44': h.incrngo,
    '45': h.costos,
    '46': Math.max(0, h.rentaLiquida),
    '48': h.exenta25,
    '49': h.exenta25,
    '53': h.asignadoLimitado,
    '54': ordinaria,
    '55': Math.max(0, -h.rentaLiquida),
    '57': ordinaria,
    '140': superaTopeIndicativo(h) ? 1 : 0,
  };
}

/** Art. 336-1: casilla 140, marca informativa cuando los costos superan el 60% de los ingresos. */
function superaTopeIndicativo(h: ResultadoCedulaGeneral['honorarios']): boolean {
  return h.costos > h.ingresosBrutos * TOPE_INDICATIVO_COSTOS;
}

function casillasTrabajo(cedula: ResultadoCedulaGeneral): Record<string, number> {
  const t = cedula.trabajo;
  return {
    '32': t.ingresosBrutos,
    '33': t.incrngo,
    '34': t.rentaLiquida,
    '35': t.afcExenta,
    '36': t.totalRentasExentas - t.afcExenta,
    '37': t.totalRentasExentas,
    '38': t.deduccionInteresesVivienda,
    '39': t.totalDeduccionesImputables - t.deduccionInteresesVivienda,
    '40': t.totalDeduccionesImputables,
    '41': t.asignadoLimitado,
    '42': t.rentaLiquidaOrdinaria,
  };
}

function casillasCapital(cedula: ResultadoCedulaGeneral): Record<string, number> {
  const k = cedula.capital;
  return {
    '58': k.ingresosBrutos,
    '59': k.incrngoComponenteInflacionario,
    '60': k.costosYGastos,
    '61': k.rentaLiquida,
    '67': k.deduccionGmf,
    '68': k.deduccionGmf,
    '69': k.asignadoLimitado,
    '70': k.rentaLiquidaOrdinaria,
    '73': k.rentaLiquidaOrdinaria,
  };
}

function casillasNoLaborales(cedula: ResultadoCedulaGeneral): Record<string, number> {
  const nl = cedula.noLaborales;
  return {
    '74': nl.ingresosBrutos,
    '76': 0,
    '77': nl.costosYGastos,
    '78': nl.rentaLiquida,
    '86': nl.asignadoLimitado,
    '87': nl.rentaLiquidaOrdinaria,
    '90': nl.rentaLiquidaOrdinaria,
  };
}

function casillasConsolidacion(cedula: ResultadoCedulaGeneral): Record<string, number> {
  return {
    '91': cedula.rentaLiquidaCedula,
    '92': cedula.totalExentasYDeduccionesConFueraDeLimite,
    '93': cedula.rentaLiquidaGravable,
    '97': cedula.rentaLiquidaGravable,
  };
}

function casillasLiquidacion(l: ResultadoLiquidacion): Record<string, number> {
  return {
    '116': l.impuestoSobreRentaLiquida,
    '121': l.impuestoSobreRentaLiquida + l.impuestoDividendosGravados,
    '123': l.descuentos.porDonaciones,
    '124': l.descuentos.porDividendos,
    '125': l.descuentos.total,
    '126': l.impuestoNetoRenta,
    '127': l.impuestoGananciasOcasionales,
    '129': l.totalImpuestoACargo,
    '130': l.anticipoLiquidadoAnterior,
    '131': l.saldoFavorAnterior,
    '132': l.retenciones,
    '133': l.anticipoAnioSiguiente,
    '134': l.saldoAPagarPorImpuesto,
    '135': l.sanciones,
    '136': l.saldoAPagar,
    '137': l.totalSaldoAFavor,
  };
}

function casillasDependientes(d: DatosCasillas): Record<string, number> {
  return {
    '138': d.cantidadDependientes,
    '139': d.cedula.deduccionDependientesAdicionales,
  };
}
