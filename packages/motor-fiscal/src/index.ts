export { liquidarDeclaracion } from './motor';
export { obtenerConstantes } from './constantes/registro';
export { AG2025 } from './constantes/ag2025';
export { redondearMil, pisoMil } from './redondeo';
export { impuestoTabla241 } from './liquidacion/tabla-241';
export { calcularAnticipo, porcentajeAnticipo } from './liquidacion/anticipo';
export { porcentajeCesantiasExentas } from './depuracion/rentas-trabajo';
export { fechaVencimiento, requiereSeccional, ultimosDosDigitos } from './calendario/vencimientos';
export { mesesDeRetardo } from './liquidacion/sancion-extemporaneidad';
export { actividadEconomicaSugerida } from './formulario210/actividad-economica';
export type { ConstantesAnio, RangoTarifa, TramoCesantias } from './constantes/tipos';
export type {
  PerfilFiscal,
  CertificadoLaboral,
  AportesVoluntariosInput,
  DividendosInput,
  GananciasOcasionalesInput,
  HonorariosInput,
  VentaActivoInput,
  HerenciaDonacionInput,
  PremioInput,
  RentasCapitalInput,
  ArrendamientosInput,
  RentasNoLaboralesInput,
  RentasPensionesInput,
  DescuentosInput,
  ComparacionPatrimonialInput,
  DeduccionesInput,
  PatrimonioInput,
  ActivoPatrimonial,
  HistorialInput,
  PresentacionInput,
} from './modelo/tipos';
export type {
  ResultadoDeclaracion,
  ResultadoCedulaGeneral,
  ResultadoDividendos,
  ResultadoGananciasOcasionales,
  ResultadoHonorarios,
  ResultadoRentasTrabajo,
  ResultadoRentasCapital,
  ResultadoRentasNoLaborales,
  ResultadoRentasPensiones,
  ResultadoDescuentos,
  ResultadoComparacionPatrimonial,
  ResultadoLiquidacion,
} from './modelo/resultado';
